#!/usr/bin/env python3
"""=====================================================================
 SMART CAMPUS AIoT - VOICE ASSISTANT (PC client cho Smart Classroom)
=====================================================================
 Vong lam viec (voice loop):
   1. Mic -> Vosk STT (hoac nhap text khi --text)
   2. Phan tich y dinh tieng Viet: bat/tat den, quat, hoi cam bien, scene
   3. Publish lenh -> campus/control/classroom_a101 (MQTT)
   4. Cho ACK tu node tren campus/classroom/a101/ack (toi da 8s)
   5. Neu thanh cong -> phan hoi giong noi (pyttsx3 / Windows SAPI5)

 Chay thu nhanh (khong can mic / model):
   python tools/voice_assistant.py --text
   > bat den
   > nhiet do phong bao nhieu

  Chay voi mic (can: pip install -r requirements-voice.txt):
    python tools/voice_assistant.py --model ./vosk-model-small-vi-0.22

  Chay voi EMQX cloud (doc TLS/auth tu .env.cloud):
    python tools/voice_assistant.py --env-file .env.cloud --text

  Model STT: tai https://alphacephei.com/vosk/models

   (vosk-model-small-vi-0.22, ~44MB, goi vao thu muc goc hoac dung --model)
====================================================================="""

from __future__ import annotations

import argparse
import json
import os
import random
import sys
import threading
import time
import unicodedata
from pathlib import Path

try:
    import paho.mqtt.client as mqtt
except ImportError:
    print("Can: pip install paho-mqtt")
    sys.exit(1)

ACK_TIMEOUT_S = 8.0

DEVICE_LABEL = {"light": "den", "fan": "quat"}
SCENE_LABEL = {
    "IN_CLASS": "dang hoc",
    "BREAK": "nghi giai lao",
    "EMPTY": "trong",
    "WAITING": "cho",
    "MAINTENANCE": "bao tri",
}
SENSOR_LABEL = {
    "temperature": ("nhiet do", "do C"),
    "humidity": ("do am", "phan tram"),
    "air": ("chi so khong khi", "tren 100"),
    "light": ("anh sang", "lux"),
    "distance": ("khoang cach", "cm"),
}


# ---------------------------------------------------------------------------
# Tien ich
# ---------------------------------------------------------------------------
def no_accents(text: str) -> str:
    """Bo dau tieng Viet, viet thuong - de so khop khi STT thieu dau.

    Chu y: chu 'đ' (U+0111) khong tach duoc qua NFD nen phai thay bang tay.
    """
    normalized = unicodedata.normalize("NFD", text)
    stripped = "".join(c for c in normalized if not unicodedata.combining(c))
    return stripped.replace("đ", "d").replace("Đ", "d").lower().strip()


def load_mqtt_settings(env_file: str):
    path = Path(env_file)
    if not path.exists():
        raise SystemExit(f"Khong tim thay file env: {path}")
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
    from backend.config import Settings

    return Settings(_env_file=path)


def speakable_number(value: float) -> str:
    """28.5 -> '28 phay 5' de TTS doc dung."""
    text = f"{value:g}"
    return text.replace(".", " phay ").replace(",", " phay ")


def iso_now() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%S")


# ---------------------------------------------------------------------------
# Phan tich y dinh
# ---------------------------------------------------------------------------
def parse_intent(raw: str) -> dict | None:
    text = no_accents(raw)

    set_on = any(w in text for w in ("bat", "mo", "len"))
    set_off = any(w in text for w in ("tat", "dong", "giam", "ngung"))

    wants_light = "den" in text and "dien" not in text
    wants_fan = "quat" in text
    wants_door = "cua" in text

    if wants_door and (set_on or set_off):
        return {
            "intent": "SET_DEVICE",
            "cmd": "door",
            "state": "open" if set_on else "closed",
        }

    # 1) SET_DEVICE: bat/tat den hoac quat
    if (wants_light or wants_fan) and (set_on or set_off):
        device = "light" if wants_light else "fan"
        if wants_light and wants_fan:
            return None
        return {
            "intent": "SET_DEVICE",
            "cmd": device,
            "state": "on" if set_on else "off",
        }

    # 2) SET_SCENE
    if any(w in text for w in ("bat dau lop", "vao lop", "dang hoc", "bat dau giang")):
        return {"intent": "SET_SCENE", "cmd": "scene", "scene": "IN_CLASS"}
    if any(w in text for w in ("nghi giai lao", "nghi giua gio", "tam nghi")):
        return {"intent": "SET_SCENE", "cmd": "scene", "scene": "BREAK"}
    if any(w in text for w in ("ket thuc lop", "tan hoc", "ra ve", "phong trong")):
        return {"intent": "SET_SCENE", "cmd": "scene", "scene": "EMPTY"}
    if "bao tri" in text:
        return {"intent": "SET_SCENE", "cmd": "scene", "scene": "MAINTENANCE"}

    # 3) GET_SENSOR: hoi gia tri cam bien
    if "nhiet do" in text:
        return {"intent": "GET_SENSOR", "cmd": "report", "device": "temperature"}
    if "do am" in text:
        return {"intent": "GET_SENSOR", "cmd": "report", "device": "humidity"}
    if "khong khi" in text or "khoi" in text:
        return {"intent": "GET_SENSOR", "cmd": "report", "device": "air"}
    if "anh sang" in text or "sang" in text:
        return {"intent": "GET_SENSOR", "cmd": "report", "device": "light"}
    if "khoang cach" in text:
        return {"intent": "GET_SENSOR", "cmd": "report", "device": "distance"}

    return None


# ---------------------------------------------------------------------------
# Trợ ly giong noi
# ---------------------------------------------------------------------------
class VoiceAssistant:
    def __init__(self, args: argparse.Namespace) -> None:
        self.args = args
        self.room = args.room.upper()
        self.node = args.node
        self.ack_event = threading.Event()
        self.last_ack: dict | None = None
        self.mqtt_username: str | None = None
        self.mqtt_password: str | None = None
        self.mqtt_tls = False
        if args.env_file:
            settings = load_mqtt_settings(args.env_file)
            args.broker = settings.mqtt_host
            args.port = settings.mqtt_port
            self.mqtt_username = settings.mqtt_username
            self.mqtt_password = settings.mqtt_password
            self.mqtt_tls = settings.mqtt_tls_enabled

        self.tts = None
        if not args.no_tts:
            try:
                import pyttsx3

                self.tts = pyttsx3.init()
                self.tts.setProperty("rate", 170)
            except Exception as exc:  # pragma: no cover - tuy may cai dat
                print(f"[WARN] Khong khoi tao duoc TTS ({exc}) - chi in ra man hinh")

        self._connect_mqtt()

        self.model = None
        if not args.text:
            self._init_vosk()

    # ------------------------- MQTT -------------------------
    def _connect_mqtt(self) -> None:
        self.client = mqtt.Client(
            mqtt.CallbackAPIVersion.VERSION1,
            client_id=f"voice-assistant-{random.randint(100, 999)}",
        )
        if self.mqtt_username:
            self.client.username_pw_set(self.mqtt_username, self.mqtt_password)
        if self.mqtt_tls:
            self.client.tls_set()
        self.client.on_connect = self._on_connect
        self.client.on_message = self._on_message
        self.client.connect(self.args.broker, self.args.port, 60)
        self.client.loop_start()

    def _on_connect(self, client, userdata, flags, rc) -> None:
        if rc == 0:
            ack_topic = f"campus/classroom/{self.room.lower()}/ack"
            client.subscribe(ack_topic)
            print(f"[MQTT] Da ket noi {self.args.broker}:{self.args.port}, doi ACK tren {ack_topic}")
        else:
            print(f"[MQTT] Ket noi that bai, rc={rc}")

    def _on_message(self, client, userdata, msg) -> None:
        try:
            data = json.loads(msg.payload.decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            return
        if data.get("request_id") == getattr(self, "_pending_request_id", None):
            self.last_ack = data
            self.ack_event.set()

    # ------------------------- STT -------------------------
    def _init_vosk(self) -> None:
        try:
            from vosk import Model
        except ImportError:
            print("[WARN] Chua cai vosk - chuyen che do --text")
            print("       Cai dat: pip install -r requirements-voice.txt")
            self.args.text = True
            return
        try:
            self.model = Model(self.args.model)
        except Exception as exc:
            print(f"[WARN] Khong mo duoc model Vosk ({exc}) - chuyen che do --text")
            self.args.text = True

    def listen_voice(self) -> str | None:
        """Nghe 1 cau tu mic bang Vosk + sounddevice (16kHz mono)."""
        if self.model is None:
            return None
        import queue

        import sounddevice as sd
        from vosk import KaldiRecognizer

        audio_q: "queue.Queue[bytes]" = queue.Queue()

        def callback(indata, frames, time_info, status):
            audio_q.put(bytes(indata))

        rec = KaldiRecognizer(self.model, 16000)
        rec.SetWords(False)
        print("\n[LISTEN] Noi mot cau roi dung lai (Ctrl+C de thoat)...")

        with sd.RawInputStream(
            samplerate=16000, blocksize=4000, dtype="int16",
            channels=1, callback=callback,
        ):
            while True:
                data = audio_q.get()
                if rec.AcceptWaveform(data):
                    result = json.loads(rec.Result()).get("text", "")
                    if result.strip():
                        return result.strip()

    def listen_text(self) -> str | None:
        try:
            return input("\n[TEXT] Nhap lenh (q de thoat): ").strip()
        except EOFError:
            return "q"

    # ------------------------- Phan hoi -------------------------
    def speak(self, text: str) -> None:
        print(f"[SPEAK] {text}")
        if self.tts is not None:
            try:
                self.tts.say(text)
                self.tts.runAndWait()
            except Exception as exc:
                print(f"[WARN] TTS loi ({exc})")

    def feedback_success(self, intent: dict, ack: dict) -> None:
        data = ack.get("data") or {}
        room_name = f"phong hoc {self.room}"

        if intent["intent"] == "SET_DEVICE":
            device = DEVICE_LABEL.get(intent["cmd"], intent["cmd"])
            if intent["cmd"] == "door":
                action = "Da mo" if intent.get("state") == "open" else "Da dong"
            else:
                action = "Da bat" if intent.get("state") == "on" else "Da tat"
            self.speak(f"{action} {device} {room_name}.")
        elif intent["intent"] == "GET_SENSOR":
            device = intent.get("device", "")
            label, unit = SENSOR_LABEL.get(device, (device, ""))
            value = data.get(device)
            if value is None:
                self.speak("Khong doc duoc gia tri cam bien.")
            elif device == "temperature":
                self.speak(f"{label.capitalize()} hien tai cua {room_name} la {speakable_number(float(value))} do C.")
            elif device == "humidity":
                self.speak(f"{label.capitalize()} hien tai la {speakable_number(float(value))} phan tram.")
            elif device == "air":
                self.speak(f"{label.capitalize()} hien tai la {int(value)} tren 100.")
            else:
                self.speak(f"{label.capitalize()} hien tai la {int(value)} {unit}.")
        elif intent["intent"] == "SET_SCENE":
            label = SCENE_LABEL.get(intent.get("scene", ""), "moi")
            self.speak(f"Da chuyen {room_name} sang che do {label}.")
        else:
            self.speak("Da thuc hien lenh.")

    # ------------------------- Vong xu ly -------------------------
    def execute(self, intent: dict) -> None:
        request_id = f"vc-{int(time.time() * 1000)}-{random.randint(100, 999)}"
        payload: dict = {
            "node_id": self.node,
            "cmd": intent["cmd"],
            "request_id": request_id,
            "source": "voice_assistant",
            "intent": intent["intent"],
            "timestamp": iso_now(),
        }
        for key in ("state", "scene", "device"):
            if key in intent:
                payload[key] = intent[key]

        control_topic = f"campus/control/{self.node}"
        self._pending_request_id = request_id
        self.ack_event.clear()
        self.last_ack = None
        self.client.publish(control_topic, json.dumps(payload, ensure_ascii=False), qos=1)
        print(f"[SENT] {payload}")

        if not self.ack_event.wait(ACK_TIMEOUT_S):
            self.speak("Chua nhan duoc phan hoi tu phong hoc.")
            return

        ack = self.last_ack or {}
        result = str(ack.get("result", "")).upper()
        if result == "SUCCESS":
            self.feedback_success(intent, ack)
        elif result == "REJECTED":
            self.speak("Xin loi, lenh nay khong hop le.")
        else:
            self.speak(f"Khong thuc hien duoc lenh. {ack.get('message', '')}")

    def handle_utterance(self, raw: str) -> None:
        if not raw:
            return
        print(f"[HEARD] {raw}")
        intent = parse_intent(raw)
        if intent is None:
            self.speak("Toi chua ro y ban, vui long noi lai.")
            return
        self.execute(intent)

    def run(self) -> None:
        print("=" * 62)
        print(f" VOICE ASSISTANT - {self.room} ({self.node})")
        print(f" Che do: {'nhap text' if self.args.text else 'mic + Vosk'}"
              f" | TTS: {'tat' if self.args.no_tts else 'bat'}")
        print(f" MQTT: {self.args.broker}:{self.args.port} | TLS: {'bat' if self.mqtt_tls else 'tat'}")
        print(" Vi du: bat den / tat quat / mo cua / dong cua /"
              " nhiet do bao nhieu / khoang cach / bat dau lop hoc / nghi giai lao")
        print("=" * 62)
        try:
            while True:
                if self.args.text:
                    raw = self.listen_text()
                    if raw is None or raw.lower() in ("q", "quit", "exit"):
                        break
                else:
                    raw = self.listen_voice()
                self.handle_utterance(raw or "")
        except KeyboardInterrupt:
            pass
        finally:
            print("\n[EXIT] Dang vo ket noi...")
            self.client.loop_stop()
            self.client.disconnect()


# ---------------------------------------------------------------------------
def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Voice Assistant cho Smart Classroom")
    parser.add_argument("--env-file", default=None,
                        help="file env chua MQTT_HOST/PORT/USER/PASS/TLS (VD .env.cloud)")
    parser.add_argument("--broker", default="127.0.0.1", help="MQTT broker (mac dinh 127.0.0.1)")
    parser.add_argument("--port", type=int, default=1883, help="MQTT port")
    parser.add_argument("--room", default="A101", help="Ma phong (VD A101)")
    parser.add_argument("--node", default="classroom_a101", help="node_id phong hoc")
    parser.add_argument("--model", default="vosk-model-small-vi-0.22",
                        help="duong dan model Vosk tieng Viet")
    parser.add_argument("--text", action="store_true",
                        help="che do nhap text, khong dung mic/model")
    parser.add_argument("--no-tts", action="store_true", help="tat giong noi phan hoi")
    return parser.parse_args()


def main() -> int:
    assistant = VoiceAssistant(parse_args())
    assistant.run()
    return 0


if __name__ == "__main__":
    sys.exit(main())
