#include <Wire.h>
#include <WiFi.h>
#include <stdarg.h>
#include <string.h>
#include "config.h"
#include "log_port.h"
#include "lcd_manager.h"
#include "sensor_manager.h"
#include "pump_manager.h"
#include "wifi_manager.h"
#include "mqtt_manager.h"
#include "garden_logic.h"

// ===================== Driver PCF8574 (HD44780 4-bit) =====================
// Bit cua PCF8574: P0=RS, P1=RW, P2=EN, P3=backlight
#define LCD_BIT_RS 0x01
#define LCD_BIT_RW 0x02
#define LCD_BIT_EN 0x04
#define LCD_BIT_BL 0x08

static uint8_t lcdAddr = 0;
static uint8_t lcdBl = 0;
static bool lcdFound = false;

static void lcd_i2cWrite(uint8_t v) {
  Wire.beginTransmission(lcdAddr);
  Wire.write(v);
  Wire.endTransmission();
}

// Tao xung EN de chot nibble (bit 4..7 cua PCF8574)
static void lcd_write4(uint8_t nibble, uint8_t mode) {
  uint8_t v = ((nibble & 0x0F) << 4) | (mode & (LCD_BIT_RS | LCD_BIT_RW)) | lcdBl;
  lcd_i2cWrite(v | LCD_BIT_EN);
  delayMicroseconds(2);
  lcd_i2cWrite(v);
  delayMicroseconds(50);
}

static void lcd_send(uint8_t value, uint8_t mode) {
  lcd_write4(value >> 4, mode);
  lcd_write4(value & 0x0F, mode);
}

static void lcd_cmd(uint8_t value) {
  lcd_send(value, 0);
  if (value == 0x01 || value == 0x02) delay(2);  // clear / home cham
  else delayMicroseconds(100);
}

static void lcd_char(uint8_t c) {
  lcd_send(c, LCD_BIT_RS);
}

static bool lcd_probe(uint8_t addr) {
  Wire.beginTransmission(addr);
  return Wire.endTransmission() == 0;
}

static void lcd_hwInit() {
  delay(50);
  lcd_write4(0x03, 0); delay(5);
  lcd_write4(0x03, 0); delay(5);
  lcd_write4(0x03, 0); delay(1);
  lcd_write4(0x02, 0); delay(1);        // chuyen sang 4-bit
  lcd_cmd(0x28);                        // 4-bit, 2 dong, font 5x8
  lcd_cmd(0x0C);                        // bat hien thi, tat con tro
  lcd_cmd(0x06);                        // con tro tang
  lcd_cmd(0x01);                        // xoa man hinh
}

// Ghi 1 dong 16 ky tu tai cot 0
static void lcd_printLine(uint8_t row, const char* text) {
  lcd_cmd(row == 0 ? 0x80 : 0xC0);
  for (uint8_t i = 0; i < LCD_COLS; i++) {
    char c = text[i];
    lcd_char(c == '\0' ? ' ' : (uint8_t)c);
  }
}

// ===================== Dinh dang dong 16 ky tu =====================
// Dien tu format vao out, cat/bu khoang trang cho du LCD_COLS
static void formatLine(char* out, const char* fmt, ...) {
  char tmp[40];
  va_list ap;
  va_start(ap, fmt);
  vsnprintf(tmp, sizeof(tmp), fmt, ap);
  va_end(ap);

  uint8_t n = strlen(tmp);
  if (n > LCD_COLS) n = LCD_COLS;
  memcpy(out, tmp, n);
  for (uint8_t i = n; i < LCD_COLS; i++) out[i] = ' ';
  out[LCD_COLS] = '\0';
}

static void textOrDash(char* dst, size_t dstSize, float value, uint8_t decimals) {
  if (isnan(value)) snprintf(dst, dstSize, "--");
  else snprintf(dst, dstSize, "%.*f", decimals, value);
}

// ===================== Cac trang hien thi =====================
#define LCD_PAGES 4
static const char* const PAGE_NAMES[LCD_PAGES] = { "CAM BIEN", "IR + KET NOI", "ANH SANG + CHE DO", "MANG" };

static void buildPage(uint8_t pg, char* l0, char* l1) {
  GardenData s = sensors_get();
  char a[12], b[12], c[12], d[12];

  switch (pg) {
    case 0: {
      // Trang 0: nhiet do / do am KK + do am dat / muc nuoc / bom
      textOrDash(a, sizeof(a), s.temperature, 1);
      textOrDash(b, sizeof(b), s.humidity, 0);
      textOrDash(c, sizeof(c), s.soilMoisture >= 0 ? s.soilMoisture : NAN, 0);
      textOrDash(d, sizeof(d), s.waterLevel >= 0 ? s.waterLevel : NAN, 0);
      formatLine(l0, "T:%sC H:%s%%", a, b);
      formatLine(l1, "S%s%% W%s%% P:%s", c, d, pump_is_on() ? "ON" : "OFF");
      break;
    }
    case 1: {
      // Trang 1: cam bien hong ngoai + WiFi/MQTT + bom
      formatLine(l0, "IR:%s WIFI:%s", s.irDetected ? "CO" : "KHONG", wifi_connected() ? "OK" : "--");
      formatLine(l1, "MQTT:%s PUMP:%s", mqtt_connected() ? "OK" : "--", pump_is_on() ? "ON" : "OFF");
      break;
    }
    case 2: {
      // Trang 2: anh sang (BH1750) + che do bom + nguong do am dat
      if (s.lux >= 0) snprintf(a, sizeof(a), "%d", (int)s.lux);
      else strcpy(a, "--");
      const char* mode = strcmp(logic_pump_mode(), "manual") == 0 ? "MAN" : "AUTO";
      formatLine(l0, "L:%s M:%s", a, mode);
      textOrDash(b, sizeof(b), logic_soil_threshold(), 0);
      formatLine(l1, "Nguong:%s%% P:%s", b, pump_is_on() ? "ON" : "OFF");
      break;
    }
    default: {
      // Trang 3: IP + RSSI + uptime
      formatLine(l0, "IP:%s", WiFi.localIP().toString().c_str());
      unsigned long up = millis() / 1000UL;
      if (up < 60UL) snprintf(b, sizeof(b), "%lus", up);
      else snprintf(b, sizeof(b), "%lum", up / 60UL);
      int rssi = wifi_connected() ? WiFi.RSSI() : 0;
      formatLine(l1, "RSSI:%d up:%s", rssi, b);
      break;
    }
  }
}

// ===================== Dieu khien trang (nut nhan + IR) =====================
static uint8_t page = 0;
static bool autoRotate = LCD_AUTO_ROTATE ? true : false;
static unsigned long lastPageSwitch = 0;
static unsigned long peekUntil = 0;          // dang cho xem trang IR tam thoi
static unsigned long lastUpdate = 0;
static char shownLine0[LCD_COLS + 1] = "";
static char shownLine1[LCD_COLS + 1] = "";
static uint8_t curPage = 1;   // trang dang hien thi (1..LCD_PAGES), cho telemetry web

// nut nhan
static bool btnLevel = HIGH;
static unsigned long btnChangedAt = 0;
static bool btnDown = false;
static bool btnLongFired = false;
static unsigned long btnDownAt = 0;

// IR greet
static bool prevIr = false;
static unsigned long beepOffAt = 0;

static void gotoNextPage() {
  page = (uint8_t)((page + 1) % LCD_PAGES);
  lastPageSwitch = millis();
  peekUntil = 0;
  lastUpdate = 0;
  Log.print(F("[LCD] Trang "));
  Log.print(page + 1);
  Log.print('/');
  Log.print(LCD_PAGES);
  Log.print(F(": "));
  Log.println(PAGE_NAMES[page]);
}

static void handleButton() {
  unsigned long now = millis();
  bool level = digitalRead(PIN_BTN_LCD);
  if (level != btnLevel) {
    btnLevel = level;
    btnChangedAt = now;
  }
  if (now - btnChangedAt < LCD_BTN_DEBOUNCE_MS) return;

  bool pressed = (level == LOW);
  if (pressed && !btnDown) {
    btnDown = true;
    btnDownAt = now;
    btnLongFired = false;
  } else if (!pressed && btnDown) {
    btnDown = false;
    if (!btnLongFired) gotoNextPage();   // nhan ngan -> trang ke tiep
  } else if (pressed && btnDown && !btnLongFired && now - btnDownAt >= LCD_BTN_LONG_MS) {
    btnLongFired = true;                 // nhan giu -> bat/tat tu dong xoay trang
    autoRotate = !autoRotate;
    lastPageSwitch = now;
    Log.print(F("[LCD] Tu dong xoay trang: "));
    Log.println(autoRotate ? F("BAT") : F("TAT"));
  }
}

// ===================== API =====================
void lcd_init() {
  lcdBl = LCD_BACKLIGHT ? LCD_BIT_BL : 0;

  pinMode(PIN_BTN_LCD, INPUT_PULLUP);
  btnLevel = digitalRead(PIN_BTN_LCD);
  btnChangedAt = millis();

  // Kiem tra bus I2C truoc khi quet: neu SDA/SCL bi keo LOW (module LCD cap sai/
  // day long) thi bo qua LCD de khong treo bus lam watchdog reset board.
  pinMode(I2C_SDA, INPUT_PULLUP);
  pinMode(I2C_SCL, INPUT_PULLUP);
  delayMicroseconds(100);
  bool busStuck = (digitalRead(I2C_SDA) == LOW) || (digitalRead(I2C_SCL) == LOW);
  Wire.begin(I2C_SDA, I2C_SCL);   // tra lai vai tro I2C
  Wire.setTimeOut(50);
  if (busStuck) {
    Log.println(F("[LCD] Bus I2C bi ket (SDA/SCL = LOW) - bo qua LCD"));
    return;
  }

  // 0x23 la BH1750 -> KHONG quet de tranh nham la LCD
  static const uint8_t candidates[] = { 0x27, 0x3F, 0x20, 0x21, 0x22, 0x24, 0x25, 0x26, 0x38 };
  for (uint8_t i = 0; i < sizeof(candidates); i++) {
    if (lcd_probe(candidates[i])) {
      lcdAddr = candidates[i];
      lcdFound = true;
      break;
    }
  }

  if (!lcdFound) {
    Log.println(F("[LCD] Khong thay module I2C (0x27/0x3F) - bo qua LCD"));
    return;
  }

  lcd_hwInit();
  Log.print(F("[LCD] LCD 16x2 I2C tai dia chi 0x"));
  Log.print(lcdAddr, HEX);
  Log.print(F(", nut chuyen trang GPIO"));
  Log.println(PIN_BTN_LCD);

  shownLine0[0] = '\0';
  shownLine1[0] = '\0';
  lastUpdate = 0;
  lastPageSwitch = millis();
  page = 0;
  curPage = 1;
  prevIr = sensors_get().irDetected;
}

bool lcd_ok() {
  return lcdFound;
}

void lcd_update() {
  unsigned long now = millis();

  // IR vua phat hien nguoi -> bip ngan + LCD tu nhay sang trang IR 4s
  GardenData s = sensors_get();
  if (s.irDetected != prevIr) {
    prevIr = s.irDetected;
    if (s.irDetected) {
      peekUntil = now + LCD_PEEK_MS;
      lastUpdate = 0;
#if LCD_BUZZER_MS > 0
      digitalWrite(PIN_BUZZER, HIGH);
      beepOffAt = now + LCD_BUZZER_MS;
#endif
    }
  }
#if LCD_BUZZER_MS > 0
  if (beepOffAt != 0 && (long)(now - beepOffAt) >= 0) {
    beepOffAt = 0;
    digitalWrite(PIN_BUZZER, LOW);
  }
#endif

  if (!lcdFound) return;

  handleButton();

  if (autoRotate && (long)(now - peekUntil) >= 0 && now - lastPageSwitch >= LCD_PAGE_MS) {
    page = (uint8_t)((page + 1) % LCD_PAGES);
    lastPageSwitch = now;
    lastUpdate = 0;
  }

  if (now - lastUpdate < LCD_UPDATE_MS) return;
  lastUpdate = now;

  uint8_t shown = ((long)(now - peekUntil) < 0) ? 1 : page;   // dang trong thoi gian peek trang IR

  char l0[LCD_COLS + 1];
  char l1[LCD_COLS + 1];
  buildPage(shown, l0, l1);

  curPage = shown + 1;

  if (strcmp(l0, shownLine0) != 0) {
    lcd_printLine(0, l0);
    strcpy(shownLine0, l0);
  }
  if (strcmp(l1, shownLine1) != 0) {
    lcd_printLine(1, l1);
    strcpy(shownLine1, l1);
  }
}

bool lcd_snapshot(char* line1, size_t len1, char* line2, size_t len2, uint8_t* pageOut) {
  if (!lcdFound) return false;
  if (len1 > 0) {
    strncpy(line1, shownLine0, len1 - 1);
    line1[len1 - 1] = ' ';
  }
  if (len2 > 0) {
    strncpy(line2, shownLine1, len2 - 1);
    line2[len2 - 1] = ' ';
  }
  if (pageOut) *pageOut = curPage;
  return true;
}
