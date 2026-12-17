#include <Wire.h>
#include "config.h"
#include "log_port.h"
#include "lcd_manager.h"
#include "sensor_manager.h"
#include "pump_manager.h"
#include "wifi_manager.h"
#include "mqtt_manager.h"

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

// Ghi 1 dong 16 ky tu tai cot 0 (khong ghi de dong khac)
static void lcd_printLine(uint8_t row, const char* text) {
  lcd_cmd(row == 0 ? 0x80 : 0xC0);
  for (uint8_t i = 0; i < LCD_COLS; i++) {
    char c = text[i];
    lcd_char(c == '\0' ? ' ' : (uint8_t)c);
  }
}

// ===================== Noi dung hien thi =====================
static unsigned long lastUpdate = 0;
static unsigned long lastPageSwitch = 0;
static uint8_t page = 0;
static char shownLine0[LCD_COLS + 1] = "";
static char shownLine1[LCD_COLS + 1] = "";

// Chen chuoi vao cuoi buf (buf luon du 16 ky tu, khong ket thuc '\0')
static void appendText(char* buf, uint8_t& pos, const char* text) {
  while (*text && pos < LCD_COLS) buf[pos++] = *text++;
}

static void appendNumber(char* buf, uint8_t& pos, float value, uint8_t decimals, const char* suffix) {
  char tmp[12];
  if (isnan(value)) snprintf(tmp, sizeof(tmp), "--");
  else snprintf(tmp, sizeof(tmp), "%.*f", decimals, value);
  appendText(buf, pos, tmp);
  appendText(buf, pos, suffix);
}

static void buildPage(char* l0, char* l1) {
  memset(l0, ' ', LCD_COLS);
  memset(l1, ' ', LCD_COLS);
  l0[LCD_COLS] = '\0';
  l1[LCD_COLS] = '\0';

  GardenData s = sensors_get();
  uint8_t p = 0;

  if (page == 0) {
    // Trang 0: nhiet do / do am KK + do am dat / muc nuoc
    appendText(l0, p, "T:"); appendNumber(l0, p, s.temperature, 1, "C ");
    appendText(l0, p, "H:"); appendNumber(l0, p, s.humidity, 0, "%");
    p = 0;
    appendText(l1, p, "S:"); appendNumber(l1, p, s.soilMoisture >= 0 ? s.soilMoisture : NAN, 0, "% ");
    appendText(l1, p, "W:"); appendNumber(l1, p, s.waterLevel >= 0 ? s.waterLevel : NAN, 0, "%");
  } else {
    // Trang 1: cam bien hong ngoai + WiFi/MQTT + bom
    appendText(l0, p, "IR:");
    appendText(l0, p, s.irDetected ? "CO  " : "KHONG");
    appendText(l0, p, " WIFI:");
    appendText(l0, p, wifi_connected() ? "OK" : "--");
    p = 0;
    appendText(l1, p, "MQTT:");
    appendText(l1, p, mqtt_connected() ? "OK" : "--");
    appendText(l1, p, " PUMP:");
    appendText(l1, p, pump_is_on() ? "ON" : "OFF");
  }
}

// ===================== API =====================
void lcd_init() {
  lcdBl = LCD_BACKLIGHT ? LCD_BIT_BL : 0;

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
  Log.println(lcdAddr, HEX);

  shownLine0[0] = '\0';
  shownLine1[0] = '\0';
  lastUpdate = 0;
  lastPageSwitch = millis();
  page = 0;
}

bool lcd_ok() {
  return lcdFound;
}

void lcd_update() {
  if (!lcdFound) return;

  unsigned long now = millis();
  if (now - lastPageSwitch >= LCD_PAGE_MS) {
    lastPageSwitch = now;
    page = (page + 1) % 2;
    lastUpdate = 0;   // ve lai ngay khi doi trang
  }
  if (now - lastUpdate < LCD_UPDATE_MS) return;
  lastUpdate = now;

  char l0[LCD_COLS + 1];
  char l1[LCD_COLS + 1];
  buildPage(l0, l1);

  if (strcmp(l0, shownLine0) != 0) {
    lcd_printLine(0, l0);
    strcpy(shownLine0, l0);
  }
  if (strcmp(l1, shownLine1) != 0) {
    lcd_printLine(1, l1);
    strcpy(shownLine1, l1);
  }
}
