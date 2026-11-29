#include "config.h"
#include "relay_manager.h"

static bool lightOn = false;
static bool fanOn = false;

// Nut nhan
static bool lightBtnFlag = false;
static bool fanBtnFlag = false;
static int lightBtnLast = HIGH;
static int fanBtnLast = HIGH;
static unsigned long lightBtnTime = 0;
static unsigned long fanBtnTime = 0;

static void writeRelay(int pin, bool on) {
  if (RELAY_ACTIVE_LOW) {
    digitalWrite(pin, on ? LOW : HIGH);
  } else {
    digitalWrite(pin, on ? HIGH : LOW);
  }
}

static void applyAll() {
  writeRelay(PIN_RELAY_LIGHT, lightOn);
  writeRelay(PIN_RELAY_FAN, fanOn);
  writeRelay(PIN_RELAY_SPARE1, false);
  writeRelay(PIN_RELAY_SPARE2, false);
}

void relays_init() {
  pinMode(PIN_RELAY_LIGHT, OUTPUT);
  pinMode(PIN_RELAY_FAN, OUTPUT);
  pinMode(PIN_RELAY_SPARE1, OUTPUT);
  pinMode(PIN_RELAY_SPARE2, OUTPUT);

  pinMode(PIN_BTN_LIGHT, INPUT_PULLUP);
  pinMode(PIN_BTN_FAN, INPUT_PULLUP);

  // An toan khi khoi dong: tat het cac kenh
  lightOn = false;
  fanOn = false;
  applyAll();
}

void relay_set_light(bool on) {
  if (lightOn == on) return;
  lightOn = on;
  writeRelay(PIN_RELAY_LIGHT, lightOn);
}

void relay_set_fan(bool on) {
  if (fanOn == on) return;
  fanOn = on;
  writeRelay(PIN_RELAY_FAN, fanOn);
}

bool relay_light_on() { return lightOn; }
bool relay_fan_on() { return fanOn; }

void buttons_update() {
  unsigned long now = millis();

  int s = digitalRead(PIN_BTN_LIGHT);
  if (s != lightBtnLast && (now - lightBtnTime) > BUTTON_DEBOUNCE_MS) {
    lightBtnTime = now;
    if (s == LOW && lightBtnLast == HIGH) lightBtnFlag = true;  // nhan xuong
    lightBtnLast = s;
  }

  int f = digitalRead(PIN_BTN_FAN);
  if (f != fanBtnLast && (now - fanBtnTime) > BUTTON_DEBOUNCE_MS) {
    fanBtnTime = now;
    if (f == LOW && fanBtnLast == HIGH) fanBtnFlag = true;
    fanBtnLast = f;
  }
}

bool button_light_toggled() {
  if (!lightBtnFlag) return false;
  lightBtnFlag = false;
  return true;
}

bool button_fan_toggled() {
  if (!fanBtnFlag) return false;
  fanBtnFlag = false;
  return true;
}
