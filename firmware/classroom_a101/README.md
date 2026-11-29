# Smart Classroom A101 - Node ESP32 (Firmware 2.1.0)

Node dieu khien phong hoc trong he thong Smart Campus AIoT.

## Chuc nang

| Nhom | Chi tiet |
|---|---|
| Cam bien | DHT22 (nhiet do/do am), BH1750 (lux), MQ135 (chi so khong khi 0-100), PIR HC-SR501, cam bien lua, SW-520 (rung) |
| Thiet bi | Relay 4 kenh active-low: IN1 = DEN, IN2 = QUAT; 2 nut nhan tai cho; buzzer; LED canh bao |
| Hien thi | OLED SSD1306 128x64: trang thai phong + popup lenh giong noi + dong canh bao |
| Mang | WiFi + MQTT (Mosquitto) - telemetry 5s, heartbeat 6s retained |

## Logic tu dong (AUTO)

- Den bat khi **co nguoi** (PIR, trong 60s) va `lux < 100`; tat khi het nguoi hoac `lux > 150`.
- Quat bat khi `nhiet do >= 30C` hoac `chi so khong khi >= 60`; tat khi `<= 28.5C` va `<= 50` (hysteresis).
- Dieu khien truc tiep (nut nhan, dashboard, voice) chuyen sang **MANUAL** 30 phut roi tu ve AUTO.
- Scene `MAINTENANCE` tam dung logic tu dong.

## Hop dong MQTT

| Topic | Huong | Noi dung |
|---|---|---|
| `campus/control/classroom_a101` | den | lenh `light`/`fan`/`scene`/`report`/`mode` (voice, dashboard, master) |
| `campus/classroom/a101/ack` | di | ket qua thuc thi lenh (`SUCCESS`/`FAILED`/`REJECTED`) |
| `campus/classroom/a101/data` | di | telemetry: temp, humidity, air, lux, light, fan, mode, presence |
| `campus/classroom/a101/display` | den | noi dung OLED tu Master (status, subject, teacher, students, temp, humidity) |
| `campus/system/alert` | di | canh bao: CLASSROOM_FIRE, CLASSROOM_VIBRATION, CLASSROOM_AIR_QUALITY |

Chi tiet: `docs/MQTT_TOPICS.md`, so do day: `docs/DAU_DAY.md`.

## Thu vien can (Arduino IDE)

- Adafruit GFX + Adafruit SSD1306
- Adafruit DHT sensor library + Adafruit Unified Sensor
- BH1750 (by claws)
- PubSubClient
- ArduinoJson **v6 hoac v7** (da kiem tra compile voi v7.4.3)

## Cau hinh

Sua `config.h`: WiFi (`WIFI_SSID`), MQTT (`MQTT_HOST`), chan cam bien, nguong AUTO.
Chon board **ESP32 Dev Module**, Upload speed 921600, Flash 4MB.

## Dong bo OLED tu Master

- Node nhan `campus/classroom/a101/display` va cap nhat OLED **ngay** (khong cho chu ky 1s).
- `status`/`subject`/`teacher`/`students` do Master lam nguon su that; telemetry tu node
  KHONG gui cac truong nay nen khong the ghi de noi dung vua set tu Dashboard.
- Neu payload `display` co `temp`/`humidity` thi OLED hien thi gia tri do; neu khong co
  thi tiep tuc lay tu cam bien DHT22.

## Luu y

- MQ135: chi so 0-100 la **chi so tuong doi** (da chuan hoa ADC), khong phai ppm.
- GPIO 34 chi la input (ADC1) - dung cho MQ135.
