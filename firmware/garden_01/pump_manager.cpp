#include "config.h"
#include "log_port.h"
#include "pump_manager.h"

static bool pumpOn = false;
static bool autoOffArmed = false;
static unsigned long pumpOffAt = 0;

static void writeRelay(bool on) {
  if (RELAY_ACTIVE_LOW) {
    digitalWrite(PIN_RELAY_PUMP, on ? LOW : HIGH);
  } else {
    digitalWrite(PIN_RELAY_PUMP, on ? HIGH : LOW);
  }
}

void pump_init() {
  pinMode(PIN_RELAY_PUMP, OUTPUT);
  writeRelay(false);
  pumpOn = false;
  autoOffArmed = false;
  pumpOffAt = 0;
}

void pump_set(bool on) {
  pumpOn = on;
  writeRelay(on);
  if (!on) autoOffArmed = false;
}

void pump_off() {
  pump_set(false);
}

void pump_on_for(uint32_t seconds) {
  if (seconds == 0) seconds = PUMP_MAX_SECONDS;
  if (seconds > PUMP_ABSOLUTE_MAX_S) seconds = PUMP_ABSOLUTE_MAX_S;

  pump_set(true);
  pumpOffAt = millis() + seconds * 1000UL;
  autoOffArmed = true;
}

bool pump_is_on() {
  return pumpOn;
}

uint32_t pump_remaining_seconds() {
  if (!pumpOn || !autoOffArmed) return 0;
  unsigned long now = millis();
  if ((long)(now - pumpOffAt) >= 0) return 0;
  return (pumpOffAt - now) / 1000UL;
}

void pump_update() {
  if (pumpOn && autoOffArmed && (long)(millis() - pumpOffAt) >= 0) {
    pump_set(false);
    Log.println(F("Pump auto-off (het thoi gian tuoi)"));
  }
}
