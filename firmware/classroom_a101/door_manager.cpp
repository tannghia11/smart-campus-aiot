#include "config.h"
#include "door_manager.h"

#ifndef ESP_ARDUINO_VERSION_MAJOR
#define ESP_ARDUINO_VERSION_MAJOR 2
#endif

static bool doorOpen = false;
static unsigned long openedAt = 0;

static uint32_t angleToDuty(int angle) {
  angle = constrain(angle, 0, 180);
  unsigned long pulseUs = DOOR_SERVO_PULSE_MIN_US +
      (unsigned long)angle * (DOOR_SERVO_PULSE_MAX_US - DOOR_SERVO_PULSE_MIN_US) / 180UL;
  return (uint32_t)(pulseUs * ((1UL << DOOR_SERVO_RESOLUTION) - 1UL) / 20000UL);
}

static void writeServo(int angle) {
  uint32_t duty = angleToDuty(angle);
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcWrite(PIN_DOOR_SERVO, duty);
#else
  ledcWrite(DOOR_SERVO_CHANNEL, duty);
#endif
}

void door_init() {
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcAttach(PIN_DOOR_SERVO, DOOR_SERVO_FREQ_HZ, DOOR_SERVO_RESOLUTION);
#else
  ledcSetup(DOOR_SERVO_CHANNEL, DOOR_SERVO_FREQ_HZ, DOOR_SERVO_RESOLUTION);
  ledcAttachPin(PIN_DOOR_SERVO, DOOR_SERVO_CHANNEL);
#endif
  doorOpen = false;
  openedAt = 0;
  writeServo(DOOR_SERVO_CLOSED_ANGLE);
}

void door_set(bool open) {
  if (doorOpen == open) return;
  doorOpen = open;
  writeServo(open ? DOOR_SERVO_OPEN_ANGLE : DOOR_SERVO_CLOSED_ANGLE);
  if (open) openedAt = millis();
}

bool door_is_open() {
  return doorOpen;
}

void door_update(bool keepOpen) {
  unsigned long now = millis();
  if (keepOpen) {
    if (!doorOpen) {
      door_set(true);
    } else {
      openedAt = now;
    }
    return;
  }
  if (doorOpen && now - openedAt >= DOOR_AUTO_CLOSE_MS) {
    door_set(false);
  }
}
