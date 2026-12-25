#include <Wire.h>
#include "config.h"
#include "sensor_manager.h"

static SensorData current;
static unsigned long lastAirRead = 0;
static unsigned long lastUsRead = 0;
static unsigned long lastDistanceMs = 0;
static unsigned long lastMotionMs = 0;
static int airRawSmoothed = 0;

static int readAirIndex() {
  // MQ135 la cam bien analog gia re: gia tri ADC thay doi theo nhiet do / do am
  // va thoi gian gia nhiet. Day chi la CHI SO TUONG DOI 0..100, khong phai ppm.
  int raw = analogRead(PIN_MQ135);
  if (airRawSmoothed == 0) {
    airRawSmoothed = raw;
  } else {
    airRawSmoothed = (airRawSmoothed * 4 + raw) / 5;  // loc nhieu nhe
  }
  int idx = map(airRawSmoothed, MQ135_RAW_MIN, MQ135_RAW_MAX, 0, 100);
  return constrain(idx, 0, 100);
}

static float readDistanceCm() {
  digitalWrite(PIN_US_TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(PIN_US_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_US_TRIG, LOW);

  unsigned long us = pulseIn(PIN_US_ECHO, HIGH, ULTRASONIC_TIMEOUT_US);
  if (us == 0) return -1.0f;
  float cm = (float)us * 0.0343f / 2.0f;
  if (cm < 2.0f || cm > 400.0f) return -1.0f;
  return cm;
}

static void updateDistance() {
  float d = readDistanceCm();
  if (d < 0) return;
  if (current.distanceCm < 0) {
    current.distanceCm = d;
  } else {
    current.distanceCm = (current.distanceCm * 3.0f + d) / 4.0f;
  }
  lastDistanceMs = millis();
}

void sensors_init() {
  current.airIndex = 0;
  current.airRaw = 0;
  current.flame = false;
  current.motion = false;
  current.distanceCm = -1.0f;
  current.personNear = false;

  pinMode(PIN_PIR, INPUT_PULLDOWN);   // chong floating HIGH khi chua cam / day long
  pinMode(PIN_US_TRIG, OUTPUT);
  digitalWrite(PIN_US_TRIG, LOW);
  pinMode(PIN_US_ECHO, INPUT);
  pinMode(PIN_FLAME, INPUT);
  analogReadResolution(12);
  analogSetAttenuation(ADC_11db);

  sensors_force_read();
}

void sensors_force_read() {
  current.airIndex = readAirIndex();
  current.airRaw = airRawSmoothed;
  updateDistance();
  current.personNear = current.distanceCm > 0 &&
                       current.distanceCm <= ULTRASONIC_PERSON_CM;
}

void sensors_update() {
  unsigned long now = millis();

  // Chan so (doc lien tuc moi vong loop - nhe)
  current.flame = (digitalRead(PIN_FLAME) == FLAME_ACTIVE_LEVEL);
  bool pir = digitalRead(PIN_PIR) == HIGH;
  current.motion = pir;
  if (pir) lastMotionMs = now;

  if (now - lastUsRead >= ULTRASONIC_READ_MS) {
    lastUsRead = now;
    updateDistance();
    bool fresh = current.distanceCm > 0 && (now - lastDistanceMs) < 3000UL;
    current.personNear = fresh && current.distanceCm <= ULTRASONIC_PERSON_CM;
  }

  // MQ135 moi 2s
  if (now - lastAirRead >= AIR_READ_MS) {
    lastAirRead = now;
    current.airIndex = readAirIndex();
    current.airRaw = airRawSmoothed;
  }
}

SensorData sensors_get() {
  return current;
}

bool sensors_motion_active() {
  if (current.motion) return true;
  return (millis() - lastMotionMs) < PRESENCE_TIMEOUT_MS;
}

bool sensors_person_near() {
  return current.personNear;
}
