"""Lop MQTT Bus: ket noi Mosquitto, subscribe/publish, quan ly trang thai."""

from __future__ import annotations

import json
import logging
import threading
from datetime import datetime, timezone
from typing import Any, Callable

import paho.mqtt.client as mqtt

from .config import Settings
from . import topics as T

log = logging.getLogger("campus.mqtt")

MessageHandler = Callable[[str, dict], None]


def _now() -> datetime:
    return datetime.now(timezone.utc).astimezone()


class MQTTBus:
    """
    Wrapper paho-mqtt ho tro:
      - connect / reconnect tu dong
      - dang ky handler theo topic
      - publish JSON
      - theo doi trang thai ket noi + so lieuong ban tin
    """

    def __init__(self, settings: Settings) -> None:
        self._s = settings
        self._client: mqtt.Client | None = None
        self._handlers: dict[str, MessageHandler] = {}
        self._lock = threading.Lock()
        self._connected = threading.Event()
        self._last_error: str | None = None
        self._started = False
        self._counters = {"published": 0, "received": 0, "errors": 0}
        self._connect_count = 0
        self.on_state_change: Callable[[bool, str | None], None] | None = None

    # ------------------------------------------------------------------ state
    @property
    def is_connected(self) -> bool:
        return self._connected.is_set()

    @property
    def last_error(self) -> str | None:
        return self._last_error

    def stats(self) -> dict[str, Any]:
        return {
            "connected": self.is_connected,
            "broker": f"{self._s.mqtt_host}:{self._s.mqtt_port}",
            "client_id": self._s.mqtt_client_id,
            "qos": self._s.mqtt_qos,
            "published": self._counters["published"],
            "received": self._counters["received"],
            "errors": self._counters["errors"],
            "reconnects": self._connect_count,
            "last_error": self._last_error,
        }

    def _set_state(self, connected: bool, error: str | None = None) -> None:
        if connected:
            self._connected.set()
        else:
            self._connected.clear()
        self._last_error = error
        if self.on_state_change:
            try:
                self.on_state_change(connected, error)
            except Exception:  # pragma: no cover
                log.exception("on_state_change that bai")

    # ---------------------------------------------------------------- client
    def _build_client(self) -> mqtt.Client:
        try:
            client = mqtt.Client(
                mqtt.CallbackAPIVersion.VERSION2,
                client_id=self._s.mqtt_client_id,
                clean_session=True,
                protocol=mqtt.MQTTv311,
            )
        except AttributeError:  # paho-mqtt 1.x
            client = mqtt.Client(client_id=self._s.mqtt_client_id, clean_session=True)

        if self._s.mqtt_username:
            client.username_pw_set(self._s.mqtt_username, self._s.mqtt_password)
        if self._s.mqtt_tls_enabled:
            client.tls_set()

        client.will_set(
            "campus/system/status",
            json.dumps(
                {
                    "node_id": "master",
                    "role": "master",
                    "status": "offline",
                    "source": "backend",
                    "timestamp": _now().isoformat(timespec="seconds"),
                },
                ensure_ascii=False,
            ),
            qos=1,
            retain=True,
        )

        client.on_connect = self._on_connect
        client.on_disconnect = self._on_disconnect
        client.on_message = self._on_message
        client.reconnect_delay_set(min_delay=1, max_delay=30)
        return client

    # -------------------------------------------------------------- handlers
    def register(self, topic: str, handler: MessageHandler) -> None:
        self._handlers[topic] = handler
        log.debug("Da dang ky handler cho topic %s", topic)

    # --------------------------------------------------------------- connect
    def start(self) -> None:
        if self._started:
            return
        self._client = self._build_client()
        self._started = True
        try:
            self._client.connect_async(self._s.mqtt_host, self._s.mqtt_port, self._s.mqtt_keepalive)
            self._client.loop_start()
            log.info(
                "Dang ket noi MQTT broker %s:%s ...",
                self._s.mqtt_host,
                self._s.mqtt_port,
            )
        except Exception as exc:
            self._counters["errors"] += 1
            self._set_state(False, str(exc))
            log.error("Khong ket noi duoc MQTT broker: %s", exc)

    def stop(self) -> None:
        if not self._started or self._client is None:
            return
        log.info("Dang dong MQTT...")
        try:
            self.publish(
                "campus/system/status",
                {
                    "node_id": "master",
                    "role": "master",
                    "status": "offline",
                    "source": "backend",
                    "timestamp": _now().isoformat(timespec="seconds"),
                },
                retain=True,
            )
        except Exception:  # pragma: no cover
            pass
        try:
            self._client.loop_stop()
            self._client.disconnect()
        except Exception:  # pragma: no cover
            pass
        self._set_state(False)
        self._started = False

    # -------------------------------------------------------------- callbacks
    def _on_connect(self, client, userdata, flags, reason_code, properties=None) -> None:
        reason_value = getattr(reason_code, "value", reason_code)
        if getattr(reason_code, "is_failure", False) or reason_value != 0:
            self._counters["errors"] += 1
            self._set_state(False, f"reason_code={reason_code}")
            log.error("MQTT connect bi tu choi: %s", reason_code)
            return
        self._connect_count += 1
        self._set_state(True, None)
        log.info("MQTT da ket noi. reason=%s", reason_code)
        self.subscribe(T.SUBSCRIBE_ALL)
        self.publish(
            "campus/system/status",
            {
                "node_id": "master",
                "role": "master",
                "status": "online",
                "source": "backend",   # backend tu heartbeat - khong phai gateway ESP
                "timestamp": _now().isoformat(timespec="seconds"),
            },
            retain=True,
        )

    def _on_disconnect(self, client, userdata, disconnect_flags=None, reason_code=None, properties=None) -> None:
        # paho v2 co the goi (client, userdata, flags, rc, props)
        if reason_code is None and disconnect_flags is not None and hasattr(disconnect_flags, "reason_code"):
            reason_code = disconnect_flags.reason_code
        log.warning("MQTT mat ket noi (%s). Tu dong reconnect...", reason_code)
        self._set_state(False, str(reason_code) if reason_code else "disconnected")

    def _on_message(self, client, userdata, msg) -> None:
        self._counters["received"] += 1
        topic = msg.topic
        try:
            payload = msg.payload.decode("utf-8", errors="replace")
            data = json.loads(payload) if payload.strip() else {}
        except json.JSONDecodeError:
            log.warning("JSON khong hop le tren topic %s: %r", topic, payload[:120])
            self._counters["errors"] += 1
            return

        # MQTT: msg.retain=True khi broker phat lai ban retained cho subscriber MOI
        # (vd. backend vua restart ) - KHONG phai ban tin song. Danh dau de cac handler
        # trang thai online/offline bo qua, tranh "online -> offline -> online" nhay loan.
        if isinstance(data, dict) and msg.retain and (
            topic == "campus/system/status" or topic.startswith("campus/nodes/")
        ):
            data["_retained"] = True

        handler = self._handlers.get(topic)
        if handler is None:
            for pattern, candidate in self._handlers.items():
                if mqtt.topic_matches_sub(pattern, topic):
                    handler = candidate
                    break
        if handler is None:
            log.debug("Bo qua topic chua co handler: %s", topic)
            return
        try:
            handler(topic, data)
        except Exception:
            self._counters["errors"] += 1
            log.exception("Loi khi xu ly topic %s", topic)

    # ------------------------------------------------------------- subscribe
    def subscribe(self, topic: str, qos: int | None = None) -> None:
        if self._client is None:
            return
        self._client.subscribe(topic, qos if qos is not None else self._s.mqtt_qos)

    # --------------------------------------------------------------- publish
    def publish(
        self,
        topic: str,
        payload: dict | list | str,
        qos: int | None = None,
        retain: bool = False,
    ) -> bool:
        if self._client is None or not self.is_connected:
            log.warning("Bo qua publish topic %s: MQTT chua ket noi", topic)
            return False
        if isinstance(payload, (dict, list)):
            body = json.dumps(payload, ensure_ascii=False, default=str)
        else:
            body = payload
        with self._lock:
            info = self._client.publish(
                topic, body, qos=qos if qos is not None else self._s.mqtt_qos, retain=retain
            )
            self._counters["published"] += 1
        if getattr(info, "rc", 0) != mqtt.MQTT_ERR_SUCCESS:
            log.error("Publish that bai topic %s (rc=%s)", topic, info.rc)
            self._counters["errors"] += 1
            return False
        log.debug("Publish %s -> %s", topic, body[:160])
        return True
