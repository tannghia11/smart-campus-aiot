"""Bo mo phong ESP32 Node - dung de demo/test Master khi chua co phan cung.

Khong can thiet bi that. Script nay dang ky vai "node ao" vao MQTT Broker,
phong nhan du lieu theo dung dinh dang topic cua firmware that, dong thoi
SUBSCRIBE cac lenh `campus/control/...` de Master dieu khien nguoc lai.

Chay:
    python tools/simulate_nodes.py                 # chay tat ca node
    python tools/simulate_nodes.py --only garden   # chi garden
    python tools/simulate_nodes.py --only pool     # chi ho boi
    python tools/simulate_nodes.py --only classroom # chi classroom A101
    python tools/simulate_nodes.py --speed 3       # nhanh gap 3 lan
    python tools/simulate_nodes.py --once          # gui 1 vong roi dung

Demo vong giong noi (can 2 terminal):
    # Terminal 1: node mo phong phong hoc
    python tools/simulate_nodes.py --only classroom
    # Terminal 2: tro ly giong noi (nhap lenh text)
    python tools/voice_assistant.py --text
    > bat den            -> simulator thuc hien + ACK + TTS phan hoi
"""

from __future__ import annotations

import argparse
import json
import random
import signal
import sys
import threading
import time
from datetime import datetime, timezone
from pathlib import Path

import paho.mqtt.client as mqtt

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))

from backend.config import get_settings  # noqa: E402
from backend.topics import (  # noqa: E402
    GARDEN_DATA,
    PARKING_ENTRY,
    PARKING_EXIT,
    PARKING_REGISTER,
    POOL_ENTRY,
    POOL_REGISTER,
    POOL_SHOWER,
    SYSTEM_ALERT,
    classroom_ack_topic,
    classroom_data_topic,
    classroom_display_topic,
    control_topic,
    node_status_topic,
)

STOP = threading.Event()


def now_iso() -> str:
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


def log(node: str, msg: str) -> None:
    print(f"[{time.strftime('%H:%M:%S')}] {node:<12} {msg}", flush=True)


# =====================================================================
#  SMART PARKING
# =====================================================================
class ParkingNode:
    node_id = "parking-01"
    ip = "192.168.1.11"

    # RFID / bien so / MSSV / khoa lay tu seed.sql
    KNOWN = [
        ("A1B2C3D4", "51A-12345", "Nguyen Van An", "student", "SV2001001", "Cong nghe thong tin"),
        ("B2C3D4E5", "51A-12346", "Tran Thi Binh", "student", "SV2001002", "Ky thuat phan mem"),
        ("C3D4E5F6", "51B-22345", "Le Van Cuong", "student", "SV2001003", "Dien tu vien thong"),
        ("D4E5F6A7", "51B-22346", "Pham Thi Dung", "student", "SV2001004", "Cong nghe thong tin"),
        ("E5F6A7B8", "51B-22347", "Hoang Van Em", "student", "SV2001005", "Tu dong hoa"),
        ("A7B8C9D0", "30H-11223", "Bui Thi Lan", "teacher", "GV1002001", "Khoa hoc may tinh"),
        ("C9D0E1F2", "51D-42345", "Nguyen Van Nam", "staff", "NV1003001", "Van phong khoa"),
    ]
    UNKNOWN = [
        ("DEADBEEF", "51Z-00001", None, None, None, None),
        ("FEEDFACE", None, None, None, None, None),
    ]

    def __init__(self, client: mqtt.Client) -> None:
        self.client = client
        self.inside: dict[str, dict] = {}

    def register(self) -> None:
        self.client.publish(
            PARKING_REGISTER,
            json.dumps({
                "node_id": self.node_id, "name": "Smart Parking Node", "role": "parking",
                "firmware": "1.0.0-sim", "ip": self.ip, "mac": "AA:BB:CC:00:00:11",
            }),
            qos=1, retain=True,
        )

    def heartbeat(self) -> None:
        self.client.publish(
            node_status_topic(self.node_id),
            json.dumps({
                "node_id": self.node_id, "name": "Smart Parking Node", "role": "parking",
                "status": "online", "ip": self.ip, "firmware": "1.0.0-sim",
                "uptime": random.randint(3600, 99999), "free_heap": random.randint(120000, 260000),
                "rssi": random.randint(-72, -45), "timestamp": now_iso(),
            }),
            qos=1, retain=True,
        )

    def step(self) -> None:
        # 20% xac suat xe khong hop le de sinh canh bao
        if random.random() < 0.2:
            uid, plate, _, _, _, _ = random.choice(self.UNKNOWN)
            self.client.publish(
                PARKING_ENTRY,
                json.dumps({
                    "node_id": self.node_id, "rfid_uid": uid, "plate_number": plate,
                    "event_time": now_iso(), "barrier": "denied", "auth_result": "denied",
                    "match_type": "unknown", "face_recognized": False,
                    "note": "RFID chua dang ky",
                }),
                qos=1,
            )
            log(self.node_id, f"XE TU CHOI  uid={uid} plate={plate}")
            return

        if self.inside and random.random() < 0.35:
            plate, info = self.inside.popitem()
            self.client.publish(
                PARKING_EXIT,
                json.dumps({
                    "node_id": self.node_id, "rfid_uid": info["uid"], "plate_number": plate,
                    "user_code": info["user_code"], "department": info["department"],
                    "event_time": now_iso(), "barrier": "open", "auth_result": "granted",
                    "match_type": info["match_type"], "face_recognized": info["face_recognized"],
                }),
                qos=1,
            )
            log(self.node_id, f"XE RA       plate={plate} ({info['name']})")
            return

        uid, plate, name, utype, user_code, department = random.choice(self.KNOWN)
        match_type = "rfid_and_plate" if random.random() < 0.8 else "rfid_only"
        face_recognized = random.random() < 0.85
        if plate and plate not in self.inside:
            self.inside[plate] = {
                "uid": uid, "name": name, "match_type": match_type,
                "user_code": user_code, "department": department,
                "face_recognized": face_recognized,
            }
        self.client.publish(
            PARKING_ENTRY,
            json.dumps({
                "node_id": self.node_id, "rfid_uid": uid, "plate_number": plate,
                "user_code": user_code, "department": department, "user_type": utype,
                "event_time": now_iso(), "barrier": "open",
                "auth_result": "granted", "match_type": match_type,
                "face_recognized": face_recognized,
                "image_path": f"/img/{plate}.jpg",
            }),
            qos=1,
        )
        log(self.node_id, f"XE VAO      plate={plate} ({name}/{department})")

    def on_command(self, payload: dict) -> None:
        cmd = str(payload.get("cmd") or "")
        if cmd not in ("gate", "barrier"):
            return
        state = str(payload.get("state") or "open")
        status = "denied" if state == "deny" else ("closed" if state == "closed" else "open")
        log(self.node_id, f"MASTER -> BARIE {status}")


# =====================================================================
#  SMART SWIMMING POOL
# =====================================================================
class SwimmingPoolNode:
    node_id = "pool-01"
    ip = "192.168.1.12"

    KNOWN = [
        ("A1B2C3D4", "Nguyen Van An", "SV2001001", "Cong nghe thong tin"),
        ("B2C3D4E5", "Tran Thi Binh", "SV2001002", "Ky thuat phan mem"),
        ("C3D4E5F6", "Le Van Cuong", "SV2001003", "Dien tu vien thong"),
        ("D4E5F6A7", "Pham Thi Dung", "SV2001004", "Cong nghe thong tin"),
        ("E5F6A7B8", "Hoang Van Em", "SV2001005", "Tu dong hoa"),
        ("A7B8C9D0", "Bui Thi Lan", "GV1002001", "Khoa hoc may tinh"),
        ("B8C9D0E1", "Vu Van Mai", "GV1002002", "Toan - Tin hoc"),
        ("C9D0E1F2", "Nguyen Van Nam", "NV1003001", "Van phong khoa"),
    ]

    def __init__(self, client: mqtt.Client, min_small: float, min_large: float) -> None:
        self.client = client
        self.min_small = min_small
        self.min_large = min_large
        self.gate = "closed"
        self.sprayer = "off"
        self.tick = 0

    def register(self) -> None:
        self.client.publish(
            POOL_REGISTER,
            json.dumps({
                "node_id": self.node_id, "name": "Smart Swimming Pool Node", "role": "pool",
                "firmware": "1.0.0-sim", "ip": self.ip, "mac": "AA:BB:CC:00:00:12",
                "location": "Ho boi",
            }),
            qos=1, retain=True,
        )

    def heartbeat(self) -> None:
        self.client.publish(
            node_status_topic(self.node_id),
            json.dumps({
                "node_id": self.node_id, "name": "Smart Swimming Pool Node", "role": "pool",
                "status": "online", "ip": self.ip, "firmware": "1.0.0-sim",
                "uptime": random.randint(3600, 99999), "free_heap": random.randint(90000, 220000),
                "rssi": random.randint(-70, -42), "timestamp": now_iso(),
            }),
            qos=1, retain=True,
        )

    def step(self) -> None:
        self.tick += 1
        uid, name, user_code, department = random.choice(self.KNOWN)
        height = round(random.uniform(105, 185), 1)
        pool_type = random.choice(["small", "large"])
        required = self.min_small if pool_type == "small" else self.min_large
        granted = height >= required
        self.gate = "open" if granted else "closed"

        self.client.publish(
            POOL_ENTRY,
            json.dumps({
                "node_id": self.node_id, "rfid_uid": uid, "user_code": user_code,
                "department": department, "height_cm": height, "pool_type": pool_type,
                "min_required_cm": required,
                "access_result": "granted" if granted else "denied_height",
                "gate_status": self.gate, "face_recognized": random.random() < 0.8,
                "timestamp": now_iso(),
            }),
            qos=1,
        )
        log(
            self.node_id,
            f"DO CAO   {height:5.1f} cm / {pool_type:<5} nguong {required:g} -> "
            f"{'DU' if granted else 'TU CHOI'} ({name})",
        )

        person_detected = self.tick % 2 == 1
        self.sprayer = "on" if person_detected else "off"
        self.client.publish(
            POOL_SHOWER,
            json.dumps({
                "node_id": self.node_id, "person_detected": person_detected,
                "sprayer_state": self.sprayer,
                "trigger_mode": "manual" if self.tick % 5 == 0 else "auto",
                "timestamp": now_iso(),
            }),
            qos=1,
        )

    def on_command(self, payload: dict) -> None:
        cmd = str(payload.get("cmd") or "")
        state = str(payload.get("state") or "")
        if cmd == "gate" and state in ("open", "closed"):
            self.gate = state
            log(self.node_id, f"MASTER -> CUA HO {state}")
        elif cmd == "sprayer" and state in ("on", "off"):
            self.sprayer = state
            log(self.node_id, f"MASTER -> VOI PHUN {state}")


# =====================================================================
#  SMART GARDEN
# =====================================================================
class GardenNode:
    def __init__(self, client: mqtt.Client, node_id: str, zone: str, ip: str,
                 soil: float, water: float) -> None:
        self.client = client
        self.node_id = node_id
        self.zone = zone
        self.ip = ip
        self.soil = soil
        self.water = water
        self.temp = 29.0
        self.hum = 70.0
        self.lux = 18000.0
        self.pump = "off"
        self.pump_until = 0.0

    def register(self) -> None:
        self.client.publish(
            "campus/garden/register",
            json.dumps({
                "node_id": self.node_id, "name": f"Smart Garden Node ({self.zone})",
                "role": "garden", "zone": self.zone, "firmware": "1.0.0-sim",
                "ip": self.ip, "mac": "AA:BB:CC:00:00:13",
            }),
            qos=1, retain=True,
        )

    def heartbeat(self) -> None:
        self.client.publish(
            node_status_topic(self.node_id),
            json.dumps({
                "node_id": self.node_id, "name": f"Smart Garden Node ({self.zone})",
                "role": "garden", "status": "online", "ip": self.ip, "firmware": "1.0.0-sim",
                "uptime": random.randint(3600, 99999), "free_heap": random.randint(100000, 240000),
                "rssi": random.randint(-80, -50), "timestamp": now_iso(),
            }),
            qos=1, retain=True,
        )

    def step(self) -> None:
        now = time.time()
        # --- Mo phong bom tuoi ---
        if self.pump == "on" and now >= self.pump_until:
            self.pump = "off"
            log(self.node_id, "Bom da tat theo lenh/thoi han")

        if self.pump == "on":
            self.soil = min(100.0, self.soil + random.uniform(1.2, 2.6))
            self.water = max(0.0, self.water - random.uniform(0.5, 1.1))
        else:
            self.soil = max(5.0, self.soil - random.uniform(0.15, 0.5))
            self.water = max(0.0, self.water - random.uniform(0.15, 0.35))

        self.temp = max(18, min(42, self.temp + random.uniform(-0.25, 0.25)))
        self.hum  = max(30, min(95, self.hum + random.uniform(-1.0, 1.0)))
        self.lux  = max(0, self.lux + random.uniform(-1400, 1400))

        self.client.publish(
            GARDEN_DATA,
            json.dumps({
                "node_id": self.node_id, "zone": self.zone,
                "soil_moisture": round(self.soil, 2),
                "temperature": round(self.temp, 2),
                "humidity": round(self.hum, 2),
                "light_intensity": round(self.lux, 1),
                "water_level": round(self.water, 2),
                "pump_state": self.pump,
                "pump_mode": "auto",
                "firmware": "1.0.0-sim", "ip": self.ip,
                "uptime": random.randint(3600, 99999),
                "free_heap": random.randint(100000, 240000),
                "rssi": random.randint(-80, -50),
                "timestamp": now_iso(),
            }),
            qos=1,
        )
        log(self.node_id, f"dat={self.soil:5.1f}%  nuoc={self.water:5.1f}%  "
                          f"T={self.temp:.1f}C  LH={self.lux:.0f}lx  bom={self.pump}")

    def on_command(self, payload: dict) -> None:
        """Nhan lenh dieu khien tu Master (campus/control/<node_id>)."""
        cmd = str(payload.get("cmd") or "")
        if cmd == "pump":
            state = str(payload.get("state") or "off")
            if state == "on":
                duration = int(payload.get("duration") or 30)
                self.pump = "on"
                self.pump_until = time.time() + duration
                log(self.node_id, f"MASTER -> BAT BOM trong {duration}s")
            else:
                self.pump = "off"
                log(self.node_id, "MASTER -> TAT BOM")
            # Xac nhan nguoi lai cho Master
            self.client.publish(
                "campus/garden/ack",
                json.dumps({
                    "node_id": self.node_id, "pump_state": self.pump,
                    "message": f"Da thuc hien lenh {cmd}={state}",
                    "timestamp": now_iso(),
                }),
                qos=1,
            )
        elif cmd == "config":
            log(self.node_id, f"MASTER -> CONFIG mode={payload.get('mode')}")
        elif cmd == "reboot":
            log(self.node_id, "MASTER -> REBOOT (mo phong)")


# =====================================================================
#  SMART CLASSROOM (mo phong node v2: cam bien + relay + voice)
# =====================================================================
class ClassroomNode:
    """Mo phong Classroom A101 theo firmware 2.1.0:
    - Telemetry moi chu ky (temp/hum/lux/air/light/fan/mode/presence)
    - Tu dong bat/tat den-quat theo nguong (che do AUTO)
    - Xu ly lenh voice/dashboard tren campus/control/classroom_a101
      va phan hoi ACK dung hop dong campus/classroom/a101/ack
    - Nhan noi dung OLED tu Master (status/mon/GV/si so)
    """

    node_id = "classroom_a101"
    room = "A101"
    ip = "192.168.1.15"

    SCENES = [
        ("WAITING", "--", "--", "0/40"),
        ("IN_CLASS", "IoT Campus", "Bui Thi Lan", "35/40"),
        ("IN_CLASS", "Tri tue nhan tao", "Bui Thi Lan", "32/40"),
        ("BREAK", "Giai lao", "--", "0/40"),
        ("EMPTY", "--", "--", "0/40"),
    ]

    def __init__(self, client: mqtt.Client, rotate_scenes: bool = False) -> None:
        self.client = client
        self.rotate_scenes = rotate_scenes
        self.scene = "WAITING"
        self.subject = "--"
        self.teacher = "--"
        self.students = "0/40"
        self.temp = 28.0
        self.hum = 65.0
        self.lux = 120.0
        self.air = 35
        self.light = "off"
        self.fan = "off"
        self.mode = "auto"
        self.presence = False
        self.tick_count = 0
        self.last_command_tick = -1000
        self.last_alert_tick = -1000

    # ---------------- MQTT ----------------
    def register(self) -> None:
        self.client.publish(
            "campus/expansion/register",
            json.dumps({
                "node_id": self.node_id, "name": "Classroom A101 Control Node",
                "role": "expansion", "location": "Phong hoc A101",
                "firmware": "2.1.0-sim", "ip": self.ip, "mac": "AA:BB:CC:00:00:15",
                "sensors": "dht22,bh1750,mq135,pir,flame,vibration",
                "devices": "light,fan",
            }),
            qos=1, retain=True,
        )

    def heartbeat(self) -> None:
        self.client.publish(
            node_status_topic(self.node_id),
            json.dumps({
                "node_id": self.node_id, "name": "Classroom A101 Control Node",
                "role": "expansion", "status": "online", "ip": self.ip,
                "firmware": "2.1.0-sim", "uptime": random.randint(3600, 99999),
                "free_heap": random.randint(100000, 240000),
                "rssi": random.randint(-75, -48), "scene": self.scene,
                "timestamp": now_iso(),
            }),
            qos=1, retain=True,
        )

    # ---------------- Telemetry ----------------
    def _publish_data(self) -> None:
        self.client.publish(
            classroom_data_topic(self.room),
            json.dumps({
                "node_id": self.node_id, "room": self.room,
                "temp": round(self.temp, 1), "humidity": round(self.hum, 1),
                "light": self.light, "fan": self.fan, "mode": self.mode,
                "air": self.air, "lux": round(self.lux, 0),
                "presence": self.presence, "firmware": "2.1.0-sim",
                "ip": self.ip, "uptime": random.randint(3600, 99999),
                "free_heap": random.randint(100000, 240000),
                "rssi": random.randint(-75, -48), "timestamp": now_iso(),
            }),
            qos=1,
        )

    def _publish_ack(self, request_id: str, cmd: str, result: str, intent: str,
                     message: str, state: str = "", data: dict | None = None) -> None:
        payload = {
            "node_id": self.node_id, "room": self.room, "request_id": request_id,
            "result": result, "cmd": cmd, "intent": intent, "message": message,
            "timestamp": now_iso(),
        }
        if state:
            payload["state"] = state
        if data:
            payload["data"] = data
        self.client.publish(classroom_ack_topic(self.room), json.dumps(payload), qos=1)

    def _publish_alert(self, code: str, level: str, message: str) -> None:
        self.client.publish(
            SYSTEM_ALERT,
            json.dumps({
                "node_id": self.node_id,
                "subsystem": "classroom",
                "level": level,
                "code": code,
                "message": message,
                "room": self.room,
                "timestamp": now_iso(),
            }),
            qos=1,
        )
        log(self.node_id, f"ALERT {code}: {message}")

    # ---------------- Mo phong trang thai ----------------
    def _simulate_env(self) -> None:
        # Nguoi trong phong den/di ngau nhien
        if random.random() < 0.15:
            self.presence = not self.presence

        # Lux dao dong theo sang ban ngoai
        self.lux = max(0.0, min(400.0, self.lux + random.uniform(-25.0, 25.0)))

        if self.presence:
            self.temp = min(35.0, self.temp + random.uniform(0.05, 0.3))
            self.hum = min(90.0, self.hum + random.uniform(-0.2, 0.6))
            self.air = min(100, self.air + random.randint(0, 2))
        else:
            self.temp = max(24.0, self.temp - random.uniform(0.05, 0.25))
            self.hum = max(40.0, self.hum - random.uniform(0.0, 0.5))
            self.air = max(15, self.air - random.randint(0, 2))

        # Logic AUTO (mo phong giong firmware)
        if self.mode == "auto" and self.scene != "MAINTENANCE":
            if self.presence and self.lux < 100:
                self.light = "on"
            elif not self.presence or self.lux > 150:
                self.light = "off"
            fan_on = self.fan == "on"
            if not fan_on and (self.temp >= 30 or self.air >= 60):
                self.fan = "on"
            elif fan_on and self.temp <= 28.5 and self.air <= 50:
                self.fan = "off"

    def step(self) -> None:
        self.tick_count += 1
        self._simulate_env()

        # Scene tu nhay chuyen cham (chi khi bat --rotate-scenes, de demo OLED)
        if (
            self.rotate_scenes
            and self.tick_count - self.last_command_tick > 5
            and self.tick_count % 5 == 0
        ):
            self.scene, self.subject, self.teacher, self.students = random.choice(self.SCENES)

        self._publish_data()

        if self.tick_count - self.last_alert_tick >= 10:
            if self.air >= 70:
                self._publish_alert(
                    "CLASSROOM_AIR_QUALITY", "warning",
                    f"Chat luong khong khi phong {self.room} cao: {self.air}",
                )
                self.last_alert_tick = self.tick_count
            elif random.random() < 0.08:
                self._publish_alert(
                    "CLASSROOM_VIBRATION", "warning",
                    "Cam bien rung phong hoc ghi nhan dao dong bat thuong",
                )
                self.last_alert_tick = self.tick_count

        log(
            self.node_id,
            f"{self.scene:<11} T={self.temp:4.1f}C H={self.hum:3.0f}% lux={self.lux:4.0f} "
            f"air={self.air:3d} den={self.light:<3} quat={self.fan:<3} {self.mode}",
        )

    # ---------------- Lenh dieu khien (voice / dashboard) ----------------
    def on_command(self, payload: dict) -> None:
        cmd = str(payload.get("cmd") or "")
        request_id = str(payload.get("request_id") or "")
        source = str(payload.get("source") or "master")
        from_voice = source == "voice_assistant"
        self.last_command_tick = self.tick_count

        if cmd in ("light", "fan"):
            state = str(payload.get("state") or "")
            if state not in ("on", "off"):
                self._publish_ack(request_id, cmd, "REJECTED", "SET_DEVICE",
                                  "TRANG THAI KHONG HOP LE")
                return
            if cmd == "light":
                self.light = state
                device = "DEN"
            else:
                self.fan = state
                device = "QUAT"
            if str(payload.get("mode") or "") != "auto":
                self.mode = "manual"
            action = "DA BAT" if state == "on" else "DA TAT"
            self._publish_ack(request_id, cmd, "SUCCESS", "SET_DEVICE",
                              f"{action} {device} PHONG {self.room}", state)
            if from_voice:
                log(self.node_id, f"VOICE <- {cmd} {state}  |  ACK {action} {device}")
            else:
                log(self.node_id, f"CMD  <- {cmd} {state}")
            self._publish_data()

        elif cmd == "scene":
            scene = str(payload.get("scene") or "")
            if scene not in ("IN_CLASS", "BREAK", "EMPTY", "WAITING", "MAINTENANCE"):
                self._publish_ack(request_id, cmd, "REJECTED", "SET_SCENE",
                                  "SCENE KHONG HOP LE")
                return
            self.scene = scene
            if scene == "IN_CLASS" and self.subject == "--":
                _, self.subject, self.teacher, self.students = self.SCENES[1]
            self._publish_ack(request_id, cmd, "SUCCESS", "SET_SCENE",
                              f"CHE DO {scene}", scene)
            log(self.node_id, f"CMD  <- scene {scene}")
            self._publish_data()

        elif cmd == "report":
            device = str(payload.get("device") or "")
            values = {
                "temperature": round(self.temp, 1),
                "humidity": round(self.hum, 1),
                "air": self.air,
                "light": round(self.lux, 0),
            }
            if device not in values:
                self._publish_ack(request_id, cmd, "REJECTED", "GET_SENSOR",
                                  "KHONG RO THIET BI")
                return
            self._publish_ack(request_id, cmd, "SUCCESS", "GET_SENSOR",
                              f"KET QUA {device.upper()}",
                              data={device: values[device]})
            log(self.node_id, f"REPORT <- {device} = {values[device]}")

        elif cmd == "mode":
            mode = str(payload.get("mode") or "auto")
            self.mode = mode if mode in ("auto", "manual") else "auto"
            self._publish_ack(request_id, cmd, "SUCCESS", "SET_MODE",
                              f"CHE DO {self.mode}", self.mode)
            log(self.node_id, f"CMD  <- mode {self.mode}")

        else:
            self._publish_ack(request_id, cmd, "REJECTED", "UNKNOWN",
                              "LENH KHONG HOP LE")
            log(self.node_id, f"CMD  <- khong ro: {cmd!r}")

    def on_display(self, payload: dict) -> None:
        changed = False
        for key, attr in (
            ("status", "scene"), ("subject", "subject"),
            ("teacher", "teacher"), ("students", "students"),
        ):
            if payload.get(key) is not None:
                value = str(payload[key])
                if getattr(self, attr) != value:
                    changed = True
                setattr(self, attr, value)
        if changed:
            # Noi dung tu Master la nguon su that -> khong tu xoay scene de len
            self.last_command_tick = self.tick_count
        log(
            self.node_id,
            f"OLED <- {self.scene} | {self.subject} | "
            f"GV {self.teacher} | SV {self.students}",
        )


# =====================================================================
#  MAIN
# =====================================================================
def main() -> int:
    s = get_settings()
    parser = argparse.ArgumentParser(description="Mo phong ESP32 node cho Smart Campus")
    parser.add_argument("--only", choices=["parking", "pool", "garden", "classroom"], help="Chi mo phong 1 phan he")
    parser.add_argument("--speed", type=float, default=1.0, help="He so nhanh toc do (mac dinh 1.0)")
    parser.add_argument("--once", action="store_true", help="Gui 1 vong du lieu roi dung")
    parser.add_argument("--no-parking", action="store_true", help="Khong mo phong parking")
    parser.add_argument("--no-pool", action="store_true", help="Khong mo phong ho boi")
    parser.add_argument("--no-classroom", action="store_true", help="Khong mo phong classroom")
    parser.add_argument(
        "--rotate-scenes", action="store_true",
        help="Tu dong xoay trang thai phong moi ~30s (demo OLED, tat mac dinh)",
    )
    args = parser.parse_args()

    client = mqtt.Client(
        mqtt.CallbackAPIVersion.VERSION2,
        client_id=f"campus-simulator-{random.randint(1000, 9999)}",
        clean_session=True,
    )
    if s.mqtt_username:
        client.username_pw_set(s.mqtt_username, s.mqtt_password)
    if s.mqtt_tls_enabled:
        client.tls_set()

    nodes: dict[str, object] = {}

    park_sim = ParkingNode(client) if (not args.no_parking and args.only in (None, "parking")) else None
    pool_sim = (
        SwimmingPoolNode(client, s.pool_small_min_cm, s.pool_large_min_cm)
        if (not args.no_pool and args.only in (None, "pool")) else None
    )
    garden_sim = (
        GardenNode(client, "garden-01", "Vuon truong", "192.168.1.13", 42.0, 88.0)
        if args.only in (None, "garden") else None
    )
    garden_sim2 = (
        GardenNode(client, "garden-02", "Vuon sau truong", "192.168.1.14", 28.0, 22.0)
        if args.only in (None, "garden") else None
    )
    classroom_sim = (
        ClassroomNode(client, rotate_scenes=args.rotate_scenes)
        if (not args.no_classroom and args.only in (None, "classroom")) else None
    )

    gardens = [g for g in (garden_sim, garden_sim2) if g]
    if park_sim:
        nodes["parking"] = park_sim
    if pool_sim:
        nodes["pool"] = pool_sim
    for g in gardens:
        nodes[g.node_id] = g
    if classroom_sim:
        nodes[classroom_sim.node_id] = classroom_sim

    if not nodes:
        print("Khong co node nao duoc chon.")
        return 1

    def on_message(c, userdata, msg):
        try:
            data = json.loads(msg.payload.decode("utf-8"))
        except Exception:
            return

        if msg.topic.startswith("campus/control/"):
            if park_sim and msg.topic == control_topic(park_sim.node_id):
                park_sim.on_command(data)
                return
            if pool_sim and msg.topic == control_topic(pool_sim.node_id):
                pool_sim.on_command(data)
                return
            node_id = msg.topic.rsplit("/", 1)[-1]
            target = nodes.get(node_id)
            if isinstance(target, GardenNode):
                target.on_command(data)
            elif isinstance(target, ClassroomNode):
                target.on_command(data)
            return

        if classroom_sim and msg.topic == classroom_display_topic(classroom_sim.room):
            classroom_sim.on_display(data)

    def on_connect(c, userdata, flags, reason_code, properties=None):
        if getattr(reason_code, "is_failure", False):
            print(f"[LOI] MQTT ket noi that bai: {reason_code}")
            return
        print(f"[MQTT] Da ket noi {s.mqtt_host}:{s.mqtt_port}")
        for g in gardens:
            g.register()
            c.subscribe(control_topic(g.node_id), qos=1)
        if park_sim:
            park_sim.register()
            c.subscribe(control_topic(park_sim.node_id), qos=1)
        if pool_sim:
            pool_sim.register()
            c.subscribe(control_topic(pool_sim.node_id), qos=1)
        if classroom_sim:
            classroom_sim.register()
            c.subscribe(classroom_display_topic(classroom_sim.room), qos=1)
            c.subscribe(control_topic(classroom_sim.node_id), qos=1)

    def on_disconnect(c, userdata, flags=None, reason_code=None, properties=None):
        print("[MQTT] Mat ket noi, dang thu lai...")

    client.on_connect = on_connect
    client.on_message = on_message
    client.on_disconnect = on_disconnect

    try:
        client.connect(s.mqtt_host, s.mqtt_port, s.mqtt_keepalive)
    except Exception as exc:
        print(f"[LOI] Khong ket noi duoc broker {s.mqtt_host}:{s.mqtt_port} - {exc}")
        print("Hay chay Mosquitto truoc: xem docs/HUONG_DAN_CAI_DAT.md")
        return 1

    client.loop_start()
    time.sleep(1.0)

    interval = 6.0 / max(0.2, args.speed)
    print("=" * 62)
    print(f"  Mo phong {len(nodes)} node: {', '.join(nodes.keys())}")
    print(f"  Chu ky gui: {interval:.1f}s | Nghe campus/control/# va campus/classroom/+/display")
    print("  Nhan Ctrl+C de dung")
    print("=" * 62, flush=True)

    def shutdown(signum, frame):
        STOP.set()

    signal.signal(signal.SIGINT, shutdown)
    try:
        signal.signal(signal.SIGTERM, shutdown)
    except Exception:
        pass

    tick = 0
    try:
        while not STOP.is_set():
            tick += 1

            if "parking" in nodes:
                park_sim.heartbeat()
                if args.once or tick % 2 == 1:
                    park_sim.step()
            if "pool" in nodes:
                pool_sim.heartbeat()
                if args.once or tick % 2 == 1:
                    pool_sim.step()
            for g in gardens:
                g.heartbeat()
                g.step()
            if classroom_sim:
                classroom_sim.heartbeat()
                classroom_sim.step()

            if args.once:
                break

            # Tam dung theo nhip, nhung van phan phoi tin nhan
            STOP.wait(interval)
    finally:
        print("\nDung mo phong.")
        client.loop_stop()
        client.disconnect()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
