#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include "config.h"
#include "oled_manager.h"

static Adafruit_SSD1306 display(OLED_WIDTH, OLED_HEIGHT, &Wire, -1);
static bool displayReady = false;
static OledData shown;

static bool popupActive = false;
static unsigned long popupUntil = 0;
static String popupTitle;
static String popupMessage;

static bool alertActive = false;
static unsigned long alertUntil = 0;
static String alertMessage;

static unsigned long lastRender = 0;

static String fitText(const String& text, size_t maxChars) {
  if (text.length() <= maxChars) return text;
  if (maxChars <= 3) return text.substring(0, maxChars);
  return text.substring(0, maxChars - 3) + "...";
}

static void drawCentered(const String& text, int16_t y) {
  int16_t x1, y1;
  uint16_t w, h;
  display.getTextBounds(text, 0, y, &x1, &y1, &w, &h);
  display.setCursor((OLED_WIDTH - (int16_t)w) / 2 - x1, y);
  display.print(text);
}

static void drawRightAligned(const String& text, int16_t y) {
  int16_t x1, y1;
  uint16_t w, h;
  display.getTextBounds(text, 0, y, &x1, &y1, &w, &h);
  display.setCursor(OLED_WIDTH - 2 - (int16_t)w - x1, y);
  display.print(text);
}

bool oled_init() {
  Wire.begin(I2C_SDA, I2C_SCL);
  Wire.setClock(400000);
  displayReady = display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDRESS);
  if (displayReady) {
    display.clearDisplay();
    display.setTextSize(1);
    display.setTextColor(SSD1306_WHITE);
    display.setTextWrap(false);
    display.display();
  } else {
    Serial.println(F("SSD1306 init failed"));
  }
  return displayReady;
}

bool oled_ready() {
  return displayReady;
}

static void renderFrame() {
  if (!displayReady) return;

  display.clearDisplay();
  display.setTextSize(1);

  // ---- Header (inverse) ----
  display.fillRect(0, 0, OLED_WIDTH, 14, SSD1306_WHITE);
  display.setTextColor(SSD1306_BLACK);
  drawCentered(fitText("PHONG " + shown.room, 16), 3);

  // Nut trang thai mang: MQTT (dam) / WiFi (rong)
  if (shown.mqttUp) {
    display.fillCircle(OLED_WIDTH - 7, 7, 3, SSD1306_BLACK);
  } else if (shown.wifiUp) {
    display.drawCircle(OLED_WIDTH - 7, 7, 3, SSD1306_BLACK);
  } else {
    display.drawLine(OLED_WIDTH - 10, 4, OLED_WIDTH - 4, 10, SSD1306_BLACK);
    display.drawLine(OLED_WIDTH - 10, 10, OLED_WIDTH - 4, 4, SSD1306_BLACK);
  }

  display.setTextColor(SSD1306_WHITE);
  display.drawLine(0, 14, OLED_WIDTH - 1, 14, SSD1306_WHITE);

  // ---- Canh bao (neu co) chiem dong MON ----
  if (alertActive && (millis() / 500) % 2 == 0) {
    display.setCursor(2, 18);
    display.print("!");
    display.print(fitText(alertMessage, 19));
    display.setCursor(2, 28);
    display.print(fitText(shown.subject.length() ? shown.subject : "--", 20));
  } else {
    display.setCursor(2, 18);
    display.print("MON: ");
    display.print(fitText(shown.subject.length() ? shown.subject : "--", 14));
  }

  // ---- Trang thai / GV ----
  display.setCursor(2, 28);
  display.print("TT: ");
  display.print(fitText(shown.scene, 9));
  drawRightAligned(fitText(shown.presenceText, 10), 28);

  display.setCursor(2, 38);
  display.print("GV: ");
  display.print(fitText(shown.teacher, 15));

  // ---- SV / chay ----
  display.setCursor(2, 48);
  display.print("SV: ");
  display.print(fitText(shown.students, 6));
  drawRightAligned(fitText(shown.flameText, 10), 48);

  // ---- Dong thiet bi ----
  display.setCursor(2, 56);
  display.print(fitText(shown.deviceLine, 21));

  display.display();
}

static void renderPopup() {
  if (!displayReady) return;

  // Hop popup: vien + nen den, 2 dong chu (1 vien comment)
  int16_t boxY = 20;
  int16_t boxH = 26;
  display.drawRect(8, boxY, OLED_WIDTH - 16, boxH, SSD1306_WHITE);
  display.fillRect(9, boxY + 1, OLED_WIDTH - 18, boxH - 2, SSD1306_BLACK);
  display.setTextColor(SSD1306_WHITE);

  // Dong 1: title (inverse)
  display.fillRect(9, boxY + 1, OLED_WIDTH - 18, 9, SSD1306_WHITE);
  display.setTextColor(SSD1306_BLACK);
  drawCentered(fitText(popupTitle, 20), boxY + 2);

  display.setTextColor(SSD1306_WHITE);
  drawCentered(fitText(popupMessage, 20), boxY + 14);
  display.display();
}

void oled_show(const OledData& data) {
  shown = data;
  renderFrame();
  if (popupActive) renderPopup();
  lastRender = millis();
}

void oled_voice_popup(const String& title, const String& message) {
  popupTitle = title;
  popupMessage = message;
  popupActive = true;
  popupUntil = millis() + VOICE_POPUP_MS;
  if (displayReady) {
    renderFrame();
    renderPopup();
  }
}

void oled_alert_banner(const String& message) {
  alertMessage = message;
  alertActive = true;
  alertUntil = millis() + ALERT_BANNER_MS;
}

void oled_update() {
  if (!displayReady) return;
  unsigned long now = millis();

  if (alertActive && now > alertUntil) alertActive = false;
  if (popupActive) {
    if (now > popupUntil) {
      popupActive = false;
      renderFrame();
    } else if (now - lastRender >= OLED_REFRESH_MS) {
      lastRender = now;
      renderFrame();
      renderPopup();
    }
    return;
  }

  if (now - lastRender >= OLED_REFRESH_MS) {
    lastRender = now;
    renderFrame();
  }
}
