# Smart Classroom A101 - Node ESP32 (Firmware 2.2.0)

Node dieu khien phong hoc trong he thong Smart Campus AIoT.

## Chuc nang

| Nhom | Chi tiet |
|---|---|
| Cam bien | MQ135 (chi so khong khi 0-100), PIR HC-SR501, HC-SR04 (khoang cach/nguoi truoc cua), cam bien lua |
| Thiet bi | Relay 4 kenh active-low: IN1 = DEN, IN2 = QUAT; servo MG996R (cua); 2 nut nhan tai cho; buzzer; LED canh bao |
| Hien thi | OLED SSD1306 128x64: trang thai phong + popup lenh giong noi (web/PC) + dong canh bao |
| Mang | WiFi + MQTT TLS (EMQX `8883`) - telemetry 5s, heartbeat 6s retained |
| Master dung chung | Cung board publish `campus/system/status` cho node `master` (bat dau `SHARED_MASTER=1`) |

## Logic tu dong (AUTO)

- Den bat khi **co nguoi** (PIR, trong 60s); tat khi het nguoi.
- Quat bat khi `chi so khong khi >= 60`; tat khi `<= 50` (hysteresis).
- Dieu khien truc tiep (nut nhan, dashboard, voice) chuyen sang **MANUAL** 30 phut roi tu ve AUTO.
- Cua: HC-SR04 thay nguoi trong 120cm -> servo quay 90° (mo); tu dong dong
  (0°) sau 8s khong con nguoi. Lenh `door` ghi de 30 phut; scene `MAINTENANCE`
  tam dung ca logic cua.

## Hop dong MQTT

| Topic | Huong | Noi dung |
|---|---|---|
| `campus/control/classroom_a101` | den | lenh `light`/`fan`/`door`/`scene`/`report`/`mode` (voice web/PC, dashboard, master) |
| `campus/classroom/a101/ack` | di | ket qua thuc thi lenh (`SUCCESS`/`FAILED`/`REJECTED`), `intent=SET_DOOR` cho lenh cua |
| `campus/classroom/a101/data` | di | telemetry: air, light, fan, door, distance_cm, person_near, mode, presence |
| `campus/classroom/a101/display` | den | noi dung OLED tu Master (status, subject, teacher, students, temp, humidity) |
| `campus/system/alert` | di | canh bao: CLASSROOM_FIRE, CLASSROOM_AIR_QUALITY |

Chi tiet: `docs/MQTT_TOPICS.md`, so do day: `docs/DAU_DAY.md`.

## Nguon lenh voice

Firmware hien popup OLED + buzzer chi khi payload co `source: "voice_assistant"`.
Ca mic tren web (Web Speech API -> `/api/nodes/<node>/command`) va PC client
(`tools/voice_assistant.py`) deu gui `source` nay kem `request_id`; ket qua tra
ve `campus/classroom/a101/ack` de web (WS `classroom.voice`) hoac PC (MQTT)
phan hoi. Lenh tu dashboard dung `source: "dashboard"` nen khong co popup voice.

## Thu vien can (Arduino IDE)

- Adafruit GFX + Adafruit SSD1306
- PubSubClient
- ArduinoJson **v6 hoac v7** (da kiem tra compile voi v7.4.3)

## Cau hinh

Sua `config.h`: chan cam bien, nguong AUTO, topic va cac mac dinh MQTT.
Chi tiet WiFi/MQTT/Master dat trong file local (khong commit):

```bash
copy config.local.h.example config.local.h
```

Dien `WIFI_SSID`, `WIFI_PASSWORD`, `MQTT_PASS` (EMQX `campus-master`) vao
`config.local.h`. De `MQTT_ROOT_CA=""` se dung `setInsecure()`; neu co CA cua
EMQX thi dan PEM vao `MQTT_ROOT_CA` de xac thuc chung thu. `SHARED_MASTER=1`
giu nguyen de board van publish heartbeat `master` cung voi node lop hoc.

Chon board **ESP32 Dev Module**, Upload speed 921600, Flash 4MB.

## Dong bo OLED tu Master

- Node nhan `campus/classroom/a101/display` va cap nhat OLED **ngay** (khong cho chu ky 1s).
- `status`/`subject`/`teacher`/`students` do Master lam nguon su that; telemetry tu node
  KHONG gui cac truong nay nen khong the ghi de noi dung vua set tu Dashboard.
- `temp`/`humidity` tren OLED chi lay tu Master (web/DB); node khong con cam bien DHT22.

## Gateway master gop vao board nay (GATEWAY_ON_BOARD 1)

- `config.h` bat `GATEWAY_ON_BOARD 1`: board vừa là node phòng học **vừa là gateway master**
  (thay cho `firmware/master_01` khi chỉ có 5 board vật lý).
- `gateway_master.cpp/.h` (port từ master_01): heartbeat `master` 6s + ESP-NOW điều phối
  offline: rules tưới garden, mirror còi cháy → parking-01, gửi bù alert khi có mạng lại.
- Bảng `PEERS` (4 node: garden-01, parking-01, parking-02, pool-01) khai trong
  `config.local.h` (không gồm classroom). **Không nạp `firmware/master_01`** khi gộp.
- Muốn quay lại 2 board riêng: đặt `#define GATEWAY_ON_BOARD 0` trong `config.local.h`,
  nạp lại classroom, rồi nạp `firmware/master_01` như cũ.
- Trên web, node `master` và `classroom_a101` sẽ cùng IP/MAC (cùng 1 chip) — bình thường.

## Luu y

- MQ135: chi so 0-100 la **chi so tuong doi** (da chuan hoa ADC), khong phai ppm.
- GPIO 34 chi la input (ADC1) - dung cho MQ135.
- HC-SR04: `TRIG=GPIO12`, `ECHO=GPIO5`. Chan ECHO ra 5V nen can chia ap 2 kien tro
  (VD 1k + 2k) xuong 3.3V truoc khi vao ESP32; cap 5V rieng, chung GND.
- MG996R: dieu khien qua LEDC 50Hz tren `GPIO15` (khong can them thu vien Servo),
  cap 5V/2A rieng tu nguon ngoai (khong lay 5V/3V3 tu ESP32), chung GND.
  Goc dong/mo va pulse us co the chinh trong `config.h`.
- Backend cung publish `campus/system/status`; neu muon backend lam nguon su that
  duy nhat thi dat `SHARED_MASTER=0` trong `config.local.h`.
