# SO DO DAU DAY - SMART CLASSROOM A101 (Node ESP32)

> Tai lieu nay mo ta day ket noi **node phong hoc A101** (`classroom_a101`, firmware 2.0.0).
> Chan GPIO khai bao trong `firmware/classroom_a101/config.h` - neu doi chan thi sua file do.
> Cac node core khac (parking, pool, garden) la phan cua he thong; classroom
> chi la node mo rong. Day ket noi chi tiet se cap nhat trong `firmware/`.

---

## 1. LINH KIEN

| # | Linh kien | So luong | Ghi chu |
|---|-----------|----------|---------|
| 1 | ESP32 DevKit v1 (30 chan, WROOM-32) | 1 | Board dieu khien chinh |
| 2 | OLED SSD1306 0.96" I2C | 1 | Hien thi trang thai phong + popup voice |
| 3 | Cam bien anh sang BH1750 (GY-302) | 1 | Cung bus I2C voi OLED |
| 4 | DHT22 / AM2302 | 1 | Nhiet do + do am phong |
| 5 | Cam bien chuyen dong PIR HC-SR501 | 1 | Phat hien nguoi (tu dong bat den) |
| 6 | Cam bien khoi MQ135 | 1 | Chi so chat luong khong khi 0-100 |
| 7 | Cam bien lua IR (flame) | 1 | Canh bao chay |
| 8 | Cam bien rung SW-520 (hoac SW-420) | 1 | Canh bao rung dong |
| 9 | Module relay 4 kenh 5V (opto PC817) | 1 | IN1 = den, IN2 = quat, IN3/IN4 du phong |
| 10 | 2 nut nhan (push button) | 2 | Bat/tat den va quat tai cho |
| 11 | Buzzer 5V (hoac 3.3V active) | 1 | Phan hoi lenh voice + bao dong |
| 12 | Nguon 5V >= 2A (hoac adapter rieng) | 1 | Cap relay + PIR + buzzer |

> **Nguon**: ESP32 can 5V tu chan `VIN` (hoac 3.3V chan `3V3` neu dung module 3.3V).
> Tong dong: ESP32 (~150mA) + relay coil 4x (~70mA/kênh) + PIR (~50uA)
> + OLED/BH1750 (~30mA). Dung nguon 5V/2A la an toan.

---

## 2. BANG CHAN GPIO (ESP32 DevKit v1)

```
        ESP32 DevKit v1 (nhin tu tren, USB o duoi)
        +--------------------------------+
        | 3V3                        VIN |  <- 5V ngoai (chon 1 trong 2)
        | EN                         GND |  <- Mass chung
        | VP (GPIO36)               GPIO13| -> PIR HC-SR501 OUT
        | VN (GPIO39)               GPIO12|
        | GPIO34 (input only)       GPIO14| <- SW-520 rung (DO)
        |   ^- MQ135 A0             GPIO27| <- Flame sensor DO
        | GPIO35                     GPIO26| -> Relay IN3 (du phong)
        | GPIO32 -> Buzzer(+)       GPIO25| -> Relay IN1 = DEN
        | GPIO33 -> Relay IN2=QUAT  GPIO18| -> Relay IN4 (du phong)
        | GPIO19 -> Nut DEN         GPIO19|    (INPUT_PULLUP)
        | GPIO21 -> I2C SDA         GPIO5 |
        | GPIO22 -> I2C SCL         GPIO17| (du phong)
        | GPIO23 -> Nut QUAT        GPIO16| (du phong)
        | GND                        GPIO4| <- DHT22 DATA
        +--------------------------------+
          (chan GPIO2 tren board = LED canh bao, dung san)
```

| Chan ESP32 | GPIO | Noi den | Huong | Ghi chu |
|---|---|---|---|---|
| VIN | 5V | Nguon 5V + Relay VCC + PIR VCC + Buzzer(+) | - | Dung nguon 5V chung |
| 3V3 | 3.3V | OLED VCC + BH1750 VCC + DHT22 VCC + MQ135 VCC + nut (qua pullup noi) | - | **KHONG cap relay bang 3.3V** |
| GND | GND | Mass tat ca module | - | Noi chung 1 diem |
| GPIO21 | SDA | OLED SDA + BH1750 SDA | 2chieu | Bus I2C 100-400kHz |
| GPIO22 | SCL | OLED SCL + BH1750 SCL | out | |
| GPIO4 | DHT22 DATA | DHT22 DATA | in | Dien tro 10k pull-up sang 3V3 |
| GPIO13 | PIR OUT | HC-SR501 OUT | in | Thoi gian hold de ~60s, sensitivity min |
| GPIO34 | MQ135 A0 | Chan A0 (analog) | in | **GPIO34 chi input, khong co pullup** |
| GPIO27 | Flame DO | Chan DO (digital) | in | Level logic tuy module (xem muc 4.6) |
| GPIO14 | SW-520 DO | Chan DO | in | Level logic tuy module (xem muc 4.7) |
| GPIO25 | Relay IN1 | Chan IN1 (den) | out | Active-LOW: muc 0 = BAT |
| GPIO33 | Relay IN2 | Chan IN2 (quat) | out | Active-LOW |
| GPIO26 | Relay IN3 | Chan IN3 (du phong) | out | Active-LOW |
| GPIO18 | Relay IN4 | Chan IN4 (du phong) | out | Active-LOW |
| GPIO19 | Nut DEN | Mot dau nut | in | INPUT_PULLUP, dau con lai xuong GND |
| GPIO23 | Nut QUAT | Mot dau nut | in | INPUT_PULLUP, dau con lai xuong GND |
| GPIO32 | Buzzer(+) | Buzzer duong | out | Buzzer am(-) xuong GND |
| GPIO2  | LED board | (co san tren ESP32) | out | LED canh bao lua |

> GPIO34 la chan **chi doc** (ADC1_CH6) - dung lam dau vao analog cho MQ135.
> GPIO16/GPIO17 de trong (truoc day dung cho module van tay R305, da bo).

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
   |  3V3 o-------+--> OLED VCC, BH1750 VCC, DHT22 VCC           |
   |              |         |  IN2 <--- GPIO33  (QUAT)           |
   |  GND o-------+--> mass chung moi module                     |
   |              |         |  IN3 <--- GPIO26                    |
   |              |         |  IN4 <--- GPIO18                    |
   |              |         |  COM1/NO1 --> day DEN 220V (qua cau ch1)
   |              |         |  COM2/NO2 --> day QUAT 220V (qua cau ch2)
   +--+--+--+--+--+
      |  |  |  |
      |  |  |  +-- GPIO4  --> DHT22 DATA (pull-up 10k toi 3V3)
      |  |  +----- GPIO13 <-- PIR OUT        (PIR cap 5V)
      |  +-------- GPIO34 <-- MQ135 A0       (MQ135 cap 5V, preheat 24-48h)
      |
      |  GPIO21 SDA --+-- OLED SDA   (OLED: VCC=3V3, GND, SDA, SCL)
      |  GPIO22 SCL --+-- BH1750 SDA (BH1750: VCC=3V3, GND, SDA, SCL, ADDR bo trong)
      |
      |  GPIO27 <-- Flame DO   (module flame cap 3V3 hoac 5V, doi GND)
      |  GPIO14 <-- SW-520 DO  (module rung cap 3V3 hoac 5V)
      |
      |  GPIO19 <-- nut DEN (dau kia xuong GND, INPUT_PULLUP noi)
      |  GPIO23 <-- nut QUAT (dau kia xuong GND)
      |  GPIO32 --> Buzzer(+) (buzzer 5V hoac 3V3, am xuong GND)
      |  GPIO2  --> LED canh bao tren board
      |
      |  GPIO16/GPIO17: de trong (khong con module van tay)
```

---

## 4. CHI TIET TUNG KHOP NOI

### 4.1 Bus I2C: OLED SSD1306 + BH1750 (dung chung)

| Module | Chan | Noi ESP32 |
|---|---|---|
| OLED | VCC | 3V3 |
| OLED | GND | GND |
| OLED | SDA | GPIO21 |
| OLED | SCL | GPIO22 |
| BH1750 (GY-302) | VCC | 3V3 |
| BH1750 | GND | GND |
| BH1750 | SDA | GPIO21 (cung bus) |
| BH1750 | SCL | GPIO22 (cung bus) |
| BH1750 | ADDR | bo trong (dia chi 0x23) |

- Dia chi I2C: OLED = `0x3C`, BH1750 = `0x23` - khong dung dia chi nen khong xung dot.
- Chi quet (`Wire.begin(21, 22)`) mot lan trong `oled_init()`.

### 4.2 DHT22

```
   DHT22 (nhin tu duoi, chan ben trai sang phai):
   [1] VCC  -> 3V3
   [2] DATA -> GPIO4  --[10k pull-up)-- 3V3
   [3] NC   (bo trong; mot so ban module co DATA x2)
   [4] GND  -> GND
```

### 4.3 PIR HC-SR501

```
   HC-SR501 (nhin mat cam bien):
   [VCC] -> 5V       (module can 4.5-20V)
   [OUT] -> GPIO13   (ra 3.3V khi phat hien chuyen dong)
   [GND] -> GND
   - Vong tri de: Sx (thoi gian) xoay min (~3s)
   - Vong tri Tx (do nhay): xoay min - moi nhat chi nguoi
   - Jumper chon H (retrigger) de Output giu lien tuc khi con nguoi
```

### 4.4 MQ135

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

### 4.5 Relay 4 kenh (active-LOW, optocoupler)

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

### 4.6 Cam bien lua (flame IR)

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

### 4.7 Cam bien rung SW-520

```
   Module SW-520 (hoac SW-420):
   [VCC] -> 3V3
   [GND] -> GND
   [DO ] -> GPIO14
   - Thong thuong: DO HIGH khi rung, LOW khi yen tinh (co LM393 so sanh)
     -> `VIBRATION_ACTIVE_LEVEL LOW` trong config.h
   - Kiem tra LED tren module de biet level thuc te roi sua config cho khop
```

### 4.8 Nut nhan + buzzer

```
   Nut DEN: mot dau -> GPIO19, dau kia -> GND   (INPUT_PULLUP noi san)
   Nut QUAT: mot dau -> GPIO23, dau kia -> GND
   (khong can dien tro ngoai - firmware bat INPUT_PULLUP)

   Buzzer: (+) -> GPIO32, (-) -> GND
   (neu buzzer 5V keu yeu o 3.3V: dung buzzer 3.3V hoac transistor 2N2222)
```

---

## 5. NGUON DIEN

```
   Nguon 5V/2A ---> (+) ----------------------------------+--> ESP32 VIN
   |                                                        +--> Relay VCC
   |                                                        +--> PIR VCC
   |                                                        +--> MQ135 VCC
   |                                                        +--> Buzzer (+)
   (-) --- mass chung --------------------------------------+

   ESP32 3V3 (chan 3V3) ---> OLED, BH1750, DHT22, (nut da pullup noi)

   LUU Y:
   - Khong day nguon 5V vao chan 3V3 cua ESP32 (se hong board)
   - Relay mac dinh keo tat ca o muc THAP -> firmware set IN o muc HIGH khi khoi dong
     (relays_init() tat het cac kenh truoc khi lam viec gi khac)
   - Neu dung LED den/quat that 220V: hen che tiet kiem (chi bat khi can)
```

---

## 6. CHECKLIST SAU KHI DAU DAY

1. [ ] Doan dien nguon, do khoang mach 5V-GND **khong ngan** (dien tro > 1k ohm)
2. [ ] Cap dien, LED nguon ESP32 sang, Serial Monitor in banner `SMART CLASSROOM A101`
3. [ ] OLED hien `PHONG A101` (neu khong hien: kiem tra dia chi I2C 0x3C, day SDA/SCL)
4. [ ] Serial in `BH1750 init failed` -> kiem tra day I2C / dia chi 0x23
5. [ ] DHT22: dong telemetry trong Serial/log Master co `temp` hop ly (khong NaN)
6. [ ] Bam nut DEN -> relay IN1 keo (keu "tick"), dong telemetry `light: on`
7. [ ] Dan tay vao PIR + che phan sang -> den tu bat (che do AUTO)
8. [ ] Voice test: `python tools/voice_assistant.py --text` -> `bat den`
    -> OLED popup `DA BAT DEN`, buzzer keu 1 tieng, dashboard hien "DANG BAT"

---

## 7. DOI CHAN (TUY CHON)

Tat ca chan khai bao tap trung trong `firmware/classroom_a101/config.h`:

```cpp
#define PIN_DHT            4      // doi chan DHT22
#define PIN_PIR            13
#define PIN_MQ135          34     // phai la chan ADC (32-39)
#define PIN_FLAME          27
#define PIN_VIBRATION      14
#define PIN_RELAY_LIGHT    25
#define PIN_RELAY_FAN      33
#define PIN_BTN_LIGHT      19
#define PIN_BTN_FAN        23
#define PIN_BUZZER         32
#define PIN_LED_ALERT      2      // LED tren board
```

Chan **KHONG duoc dung** cho GPIO34-39 (chi input) ngoai muc dinh analog/digital-in;
chan 6-11 gan flash chua dung den gi trong du an nay.
