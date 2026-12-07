# SO DO DAU DAY - SMART CLASSROOM A101 (Node ESP32)

> Tai lieu nay mo ta day ket noi **node phong hoc A101** (`classroom_a101`, firmware 2.2.0).
> Chan GPIO khai bao trong `firmware/classroom_a101/config.h` - neu doi chan thi sua file do.
> Cac node core khac (parking, pool, garden) la phan cua he thong; classroom
> chi la node mo rong. Day ket noi chi tiet se cap nhat trong `firmware/`.

---

## 1. LINH KIEN

| # | Linh kien | So luong | Ghi chu |
|---|-----------|----------|---------|
| 1 | ESP32 DevKit v1 (30 chan, WROOM-32) | 1 | Board dieu khien chinh |
| 2 | OLED SSD1306 0.96" I2C | 1 | Hien thi trang thai phong + popup voice |
| 3 | Cam bien chuyen dong PIR HC-SR501 | 1 | Phat hien nguoi (tu dong bat den) |
| 4 | Cam bien khoi MQ135 | 1 | Chi so chat luong khong khi 0-100 |
| 5 | Cam bien lua IR (flame) | 1 | Canh bao chay |
| 6 | Module relay 4 kenh 5V (opto PC817) | 1 | IN1 = den, IN2 = quat, IN3/IN4 du phong |
| 7 | 2 nut nhan (push button) | 2 | Bat/tat den va quat tai cho |
| 8 | Buzzer 5V (hoac 3.3V active) | 1 | Phan hoi lenh voice + bao dong |
| 9 | Cam bien sieu am HC-SR04 | 1 | Phat hien nguoi truoc cua (<=120cm) |
| 10 | Servo MG996R (kem dia chiep) | 1 | Dong/mo cua, cap 5V rieng |
| 11 | Dien tro 1k + 2k (chia ap ECHO) | 1 each | Giam ECHO 5V xuong 3.3V |
| 12 | Nguon 5V >= 2A (hoac adapter rieng) | 1 | Cap relay + PIR + buzzer + HC-SR04 |
| 13 | Nguon 5V >= 2A rieng cho servo | 1 | Cap MG996R, chung GND voi ESP32 |

> **Nguon**: ESP32 can 5V tu chan `VIN` (hoac 3.3V chan `3V3` neu dung module 3.3V).
> Tong dong: ESP32 (~150mA) + relay coil 4x (~70mA/kenh) + PIR (~50uA)
> + OLED (~20mA). Dung nguon 5V/2A la an toan. Servo MG996R keo dong lon nen
> dung nguon 5V rieng, khong lay tu ESP32.

> Node **khong con** DHT22, BH1750 hay cam bien rung SW-520. Nhiet do/do am
> phong do Master gui xuong OLED qua topic `display`; anh sang khong dung cho
> logic tu dong (den chi theo PIR).

---

## 2. BANG CHAN GPIO (ESP32 DevKit v1)

```
        ESP32 DevKit v1 (nhin tu tren, USB o duoi)
        +--------------------------------+
        | 3V3                        VIN |  <- 5V ngoai (chon 1 trong 2)
        | EN                         GND |  <- Mass chung
        | VP (GPIO36)               GPIO13| -> PIR HC-SR501 OUT
        | VN (GPIO39)               GPIO12| -> HC-SR04 TRIG
        | GPIO34 (input only)       GPIO14|    (du phong)
        |   ^- MQ135 A0             GPIO27| <- Flame sensor DO
        | GPIO35                     GPIO26| -> Relay IN3 (du phong)
        | GPIO32 -> Buzzer(+)       GPIO25| -> Relay IN1 = DEN
        | GPIO33 -> Relay IN2=QUAT  GPIO18| -> Relay IN4 (du phong)
        | GPIO19 -> Nut DEN         GPIO15| -> Servo MG996R PWM (cua)
        | GPIO21 -> I2C SDA         GPIO5 | <- HC-SR04 ECHO (qua chia ap)
        | GPIO22 -> I2C SCL         GPIO17|    (du phong)
        | GPIO23 -> Nut QUAT        GPIO16|    (du phong)
        | GND                       GPIO4 |    (du phong)
        +--------------------------------+
          (chan GPIO2 tren board = LED canh bao, dung san)
```

| Chan ESP32 | GPIO | Noi den | Huong | Ghi chu |
|---|---|---|---|---|
| VIN | 5V | Nguon 5V + Relay VCC + PIR VCC + MQ135 VCC + Buzzer(+) + HC-SR04 VCC | - | Dung nguon 5V chung |
| 3V3 | 3.3V | OLED VCC + nut (qua pullup noi) | - | **KHONG cap relay/servo bang 3.3V** |
| GND | GND | Mass tat ca module | - | Noi chung 1 diem |
| GPIO21 | SDA | OLED SDA | 2chieu | Bus I2C 100-400kHz |
| GPIO22 | SCL | OLED SCL | out | |
| GPIO13 | PIR OUT | HC-SR501 OUT | in | Thoi gian hold de ~60s, sensitivity min |
| GPIO34 | MQ135 A0 | Chan A0 (analog) | in | **GPIO34 chi input, khong co pullup** |
| GPIO27 | Flame DO | Chan DO (digital) | in | Level logic tuy module (xem muc 4.5) |
| GPIO12 | HC-SR04 TRIG | Chan TRIG | out | Xung 10us moi lan doc (0.5s) |
| GPIO5  | HC-SR04 ECHO | Chan ECHO qua chia ap | in | **Khong noi truc tiep 5V vao ESP32** |
| GPIO15 | Servo MG996R | Chan PWM (signal) | out | LEDC 50Hz, nguon 5V rieng |
| GPIO25 | Relay IN1 | Chan IN1 (den) | out | Active-LOW: muc 0 = BAT |
| GPIO33 | Relay IN2 | Chan IN2 (quat) | out | Active-LOW |
| GPIO26 | Relay IN3 | Chan IN3 (du phong) | out | Active-LOW |
| GPIO18 | Relay IN4 | Chan IN4 (du phong) | out | Active-LOW |
| GPIO19 | Nut DEN | Mot dau nut | in | INPUT_PULLUP, dau con lai xuong GND |
| GPIO23 | Nut QUAT | Mot dau nut | in | INPUT_PULLUP, dau con lai xuong GND |
| GPIO32 | Buzzer(+) | Buzzer duong | out | Buzzer am(-) xuong GND |
| GPIO2  | LED board | (co san tren ESP32) | out | LED canh bao lua |

> GPIO34 la chan **chi doc** (ADC1_CH6) - dung lam dau vao analog cho MQ135.
> GPIO14/GPIO16/GPIO17/GPIO4 de trong, co the dung cho node mo rong.

---

## 3. SO DO TONG (ASCII)

```
                        +-----------------------+
                        |   NGUON 5V / 2A       |
                        |  (+)            (-)   |
                        +---+----------------+---+
                            |                |
        +--------------------+-----+   +------+----------------------+
        |                          |   |                           |
   +----+---------+         +------v---+                    (mass chung)
   |  VIN (5V)    |         |          |
   |  ESP32       |         |  RELAY 4 KENH (5V)                 |
   |  DevKit v1   |         |  VCC=5V  GND=mass  JD-VCC=noi VCC   |
   |              |         |  IN1 <--- GPIO25  (DEN)            |
   |  3V3 o-------+--> OLED VCC                                   |
   |              |         |  IN2 <--- GPIO33  (QUAT)           |
   |  GND o-------+--> mass chung moi module                     |
   |              |         |  IN3 <--- GPIO26                    |
   |              |         |  IN4 <--- GPIO18                    |
   |              |         |  COM1/NO1 --> day DEN 220V (qua cau ch1)
   |              |         |  COM2/NO2 --> day QUAT 220V (qua cau ch2)
   +--+--+--+--+--+
      |  |  |  |
      |  |  |  +-- GPIO13 <-- PIR OUT        (PIR cap 5V)
      |  |  +----- GPIO34 <-- MQ135 A0       (MQ135 cap 5V, preheat 24-48h)
      |  |
      |  GPIO21 SDA --+-- OLED SDA   (OLED: VCC=3V3, GND, SDA, SCL)
      |  GPIO22 SCL --+
      |
      |  GPIO27 <-- Flame DO   (module flame cap 3V3 hoac 5V, doi GND)
      |  GPIO12 --> HC-SR04 TRIG
      |  GPIO5  <-- HC-SR04 ECHO (qua chia ap 1k/2k)
      |  GPIO15 --> Servo MG996R signal (nguon 5V rieng, chung GND)
      |
      |  GPIO19 <-- nut DEN (dau kia xuong GND, INPUT_PULLUP noi)
      |  GPIO23 <-- nut QUAT (dau kia xuong GND)
      |  GPIO32 --> Buzzer(+) (buzzer 5V hoac 3V3, am xuong GND)
      |  GPIO2  --> LED canh bao tren board
      |
      |  GPIO14/GPIO16/GPIO17/GPIO4: de trong (du phong)
```

---

## 4. CHI TIET TUNG KHOP NOI

### 4.1 Bus I2C: OLED SSD1306

| Module | Chan | Noi ESP32 |
|---|---|---|
| OLED | VCC | 3V3 |
| OLED | GND | GND |
| OLED | SDA | GPIO21 |
| OLED | SCL | GPIO22 |

- Dia chi I2C: OLED = `0x3C`.
- Chi quet (`Wire.begin(21, 22)`) mot lan trong `oled_init()`.

### 4.2 PIR HC-SR501

```
   HC-SR501 (nhin mat cam bien):
   [VCC] -> 5V       (module can 4.5-20V)
   [OUT] -> GPIO13   (ra 3.3V khi phat hien chuyen dong)
   [GND] -> GND
   - Vong tri de: Sx (thoi gian) xoay min (~3s)
   - Vong tri Tx (do nhay): xoay min - moi nhat chi nguoi
   - Jumper chon H (retrigger) de Output giu lien tuc khi con nguoi
   - Firmware coi "co nguoi" trong PRESENCE_TIMEOUT_MS=60000ms sau lan
     phat hien cuoi cung
```

### 4.3 MQ135

```
   MQ135 (4 chan):
   [VCC] -> 5V     (cam bien hoa than, can 5V)
   [GND] -> GND
   [A0 ] -> GPIO34 (dua analog 0-3.3V; module da co phan ap A0)
   [D0 ] -> bo trong (khong dung)
   - Preheat 24-48h lan dau de doc on dinh
   - Firmware doc gia tri ADC (0-4095) va chuan hoa thanh chi so 0-100
     (MQ135_RAW_MIN=400, MQ135_RAW_MAX=2500 trong config.h)
   - CHU Y: gia tri nay la CHI SO TUONG DOI, khong phai ppm
```

### 4.4 Relay 4 kenh (active-LOW, optocoupler)

```
   Module relay 4 kenh:
   [VCC   ] -> 5V
   [GND   ] -> GND
   [IN1   ] <- GPIO25   (DEN phong hoc)
   [IN2   ] <- GPIO33   (QUAT phong hoc)
   [IN3   ] <- GPIO26   (du phong)
   [IN4   ] <- GPIO18   (du phong)

   Chan cong tac IN1 (vi du DEN):
        Nguon 220V(L) ---> [COM1]
        [NO1] ---> day den ---> day den ---> ve N (khong qua relay)
   - NO = Normally Open: khi IN1 o muc THAP (0V) relay keo, dong di chay qua COM-NO
   - JD-VCC: giu noi jumper voi VCC (dung nguon 5V, opto cach ly)
   - Neu relay la ban ACTIVE-HIGH: sua `RELAY_ACTIVE_LOW false` trong config.h
```

> **CANH BAO DIEN 220V**: chi noi nguon qua relay khi da lap cap/dai cach ly,
> do he thong nguon co cau chiet roi. Kiem tra ky truoc khi cap dien.

### 4.5 Cam bien lua (flame IR)

```
   Module flame IR:
   [VCC] -> 3V3 hoac 5V (theo module)
   [GND] -> GND
   [D0 ] -> GPIO27
   [A0 ] -> bo trong
   - Phan lon module: DO o muc THAP khi co lua -> `FLAME_ACTIVE_LEVEL LOW`
   - Neu module cua ban nguoc lai (HIGH khi co lua): sua config.h
     `#define FLAME_ACTIVE_LEVEL HIGH`
   - Cam bien nhan IR tu ngoi lua 760-1100nm, khoang cach 20-80cm
```

### 4.6 Nut nhan + buzzer

```
   Nut DEN: mot dau -> GPIO19, dau kia -> GND   (INPUT_PULLUP noi san)
   Nut QUAT: mot dau -> GPIO23, dau kia -> GND
   (khong can dien tro ngoai - firmware bat INPUT_PULLUP)

    Buzzer: (+) -> GPIO32, (-) -> GND
    (neu buzzer 5V keu yeu o 3.3V: dung buzzer 3.3V hoac transistor 2N2222)
```

### 4.7 Cam bien sieu am HC-SR04 (phat hien nguoi truoc cua)

```
    HC-SR04:
    [VCC ] -> 5V
    [TRIG] -> GPIO12
    [ECHO] --[1k]--+-- GPIO5
                   |
                  [2k]
                   |
                  GND
    [GND ] -> GND (chung voi ESP32)
    - ECHO xuong 3.3V bang chia ap 1k/2k (hoac module chuan 3.3V)
    - Dat cam bien o canh cua, huong ra ngoai, tranh vat can co dinh
    - firmware doc moi ULTRASONIC_READ_MS=500ms, nguong ULTRASONIC_PERSON_CM=120cm
```

### 4.8 Servo MG996R (dong/mo cua)

```
    MG996R (3 day):
    [Signal (cam vang/trang)] -> GPIO15
    [V+     (do)            ] -> 5V rieng >= 2A (KHONG lay tu ESP32)
    [GND    (nau/den)       ] -> GND chung voi ESP32 va nguon servo

    Co che: servo keo dia chiep / thanh day cua; 0° = DONG, 90° = MO.
    - PWM 50Hz, xung 500-2500us tuong ung 0-180°
    - Cap nguon rieng, chung GND de tranh reset ESP32 khi servo keo dong lon
    - Tu dong: mo khi person_near, dong sau DOOR_AUTO_CLOSE_MS=8000ms;
      lenh tay `door` giu trang thai MANUAL_TIMEOUT_MS=30 phut
```

---

## 5. NGUON DIEN

```
   Nguon 5V/2A ---> (+) ----------------------------------+--> ESP32 VIN
   |                                                        +--> Relay VCC
   |                                                        +--> PIR VCC
   |                                                        +--> MQ135 VCC
   |                                                        +--> Buzzer (+)
   |                                                        +--> HC-SR04 VCC
   (-) --- mass chung --------------------------------------+

    Nguon 5V rieng >= 2A ---> MG996R V+ (do)
    GND cua nguon servo ----> GND chung voi ESP32 + nguon 5V kia

   ESP32 3V3 (chan 3V3) ---> OLED, (nut da pullup noi)

   LUU Y:
   - Khong day nguon 5V vao chan 3V3 cua ESP32 (se hong board)
   - Relay mac dinh keo tat ca o muc THAP -> firmware set IN o muc HIGH khi khoi dong
     (relays_init() tat het cac kenh truoc khi lam viec gi khac)
   - Neu dung LED den/quat that 220V: hen che tiet kiem (chi bat khi can)
   - Servo MG996R co the hut > 1A khi keo cua: dung nguon rieng, tranh reset ESP32
```

---

## 6. CHECKLIST SAU KHI DAU DAY

1. [ ] Doan dien nguon, do khoang mach 5V-GND **khong ngan** (dien tro > 1k ohm)
2. [ ] Cap dien, LED nguon ESP32 sang, Serial Monitor in banner `SMART CLASSROOM A101`
3. [ ] OLED hien `PHONG A101` (neu khong hien: kiem tra dia chi I2C 0x3C, day SDA/SCL)
4. [ ] PIR: quet tay truoc cam bien -> telemetry `presence: true`
5. [ ] MQ135: doc chi so 0-100 on dinh sau preheat (khong phai ppm)
6. [ ] Bam nut DEN -> relay IN1 keo (keu "tick"), dong telemetry `light: on`
7. [ ] Dan tay vao PIR -> den tu bat (che do AUTO)
8. [ ] HC-SR04: dua tay <=120cm truoc cua -> `person_near: true`, `distance_cm` hop ly
9. [ ] Servo MG996R: co nguoi -> cua mo (90°), roi di -> tu dong dong sau 8s
10. [ ] Voice test: mo web (local hoac
    `https://smartcampus-orpin-two.vercel.app`) > Smart Classroom > **Noi lenh**
    -> "bat den"; neu mic mobile khong tra final bam **Gui loi noi** hoac go tay
    -> OLED popup `DA BAT DEN`, buzzer keu 1 tieng, dashboard/the voice hien ket qua
11. [ ] Voice test cua: noi "mo cua" -> OLED popup `DA MO CUA`, `door_state=open`

---

## 7. DOI CHAN (TUY CHON)

Tat ca chan khai bao tap trung trong `firmware/classroom_a101/config.h`:

```cpp
#define PIN_PIR            13
#define PIN_MQ135          34     // phai la chan ADC (32-39)
#define PIN_FLAME          27
#define PIN_US_TRIG        12
#define PIN_US_ECHO        5
#define PIN_DOOR_SERVO     15
#define PIN_RELAY_LIGHT    25
#define PIN_RELAY_FAN      33
#define PIN_BTN_LIGHT      19
#define PIN_BTN_FAN        23
#define PIN_BUZZER         32
#define PIN_LED_ALERT      2      // LED tren board
#define I2C_SDA            21
#define I2C_SCL            22
```

Chan **KHONG duoc dung** cho GPIO34-39 (chi input) ngoai muc dinh analog/digital-in;
chan 6-11 gan flash chua dung den gi trong du an nay.
