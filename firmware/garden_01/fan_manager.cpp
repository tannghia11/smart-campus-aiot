#include "config.h"
#include "log_port.h"
#include "fan_manager.h"

static bool fanOn = false;
static unsigned long fanOffAt = 0;
static bool manualArmed = false;

static void writeFanRelay(bool on) {
  if (RELAY_FAN_ACTIVE_LOW) {
    digitalWrite(PIN_RELAY_FAN, on ? LOW : HIGH);
  } else {
    digitalWrite(PIN_RELAY_FAN, on ? HIGH : LOW);
  }
}

void fan_init() {
  pinMode(PIN_RELAY_FAN, OUTPUT);
  writeFanRelay(false);
  fanOn = false;
  manualArmed = false;
  fanOffAt = 0;
}

void fan_set(bool on) {
  fanOn = on;
  writeFanRelay(on);
  if (!on) manualArmed = false;
}

void fan_off() {
  fan_set(false);
}

void fan_on_for(uint32_t seconds) {
  if (seconds == 0) seconds = FAN_MANUAL_DEFAULT_S;
  if (seconds > FAN_MANUAL_MAX_S) seconds = FAN_MANUAL_MAX_S;
  fan_set(true);
  fanOffAt = millis() + seconds * 1000UL;
  manualArmed = true;
}

bool fan_is_on() {
  return fanOn;
}

uint32_t fan_remaining_seconds() {
  if (!fanOn || !manualArmed) return 0;
  unsigned long now = millis();
  if ((long)(now - fanOffAt) >= 0) return 0;
  return (fanOffAt - now) / 1000UL;
}

void fan_update() {
  if (fanOn && manualArmed && (long)(millis() - fanOffAt) >= 0) {
    fan_set(false);
    Log.println(F("Fan auto-off (het thoi gian thu cong)"));
  }
}
