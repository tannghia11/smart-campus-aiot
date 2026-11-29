#include <Wire.h>
#include <DHT.h>
#include <BH1750.h>
#include "config.h"
#include "sensor_manager.h"

static DHT dht(PIN_DHT, DHT22);
static BH1750 lightMeter;

static SensorData current;
static unsigned long lastSensorRead = 0;
static unsigned long lastLuxRead = 0;
static unsigned long lastMotionMs = 0;
static bool bh1750Ok = false;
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

void sensors_init() {
  current.temperature = NAN;
  current.humidity = NAN;
  current.lux = -1;
  current.airIndex = 0;
  current.airRaw = 0;
  current.flame = false;
  current.vibration = false;
  current.motion = false;

  dht.begin();
  bh1750Ok = lightMeter.begin(BH1750::CONTINUOUS_HIGH_RES_MODE);
  if (!bh1750Ok) Serial.println(F("BH1750 init failed"));
  pinMode(PIN_PIR, INPUT);
  pinMode(PIN_FLAME, INPUT);
  pinMode(PIN_VIBRATION, INPUT);
  analogReadResolution(12);
  analogSetAttenuation(ADC_11db);

  sensors_force_read();
}

void sensors_force_read() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (!isnan(t)) current.temperature = t;
  if (!isnan(h)) current.humidity = h;

  if (bh1750Ok) {
    float lux = lightMeter.readLightLevel();
    if (lux >= 0) current.lux = lux;
  }

  current.airIndex = readAirIndex();
  current.airRaw = airRawSmoothed;
}

void sensors_update() {
  unsigned long now = millis();

  // Chan so (doc lien tuc moi vong loop - nhe)
  current.flame = (digitalRead(PIN_FLAME) == FLAME_ACTIVE_LEVEL);
  current.vibration = (digitalRead(PIN_VIBRATION) == VIBRATION_ACTIVE_LEVEL);
  bool pir = digitalRead(PIN_PIR) == HIGH;
  current.motion = pir;
  if (pir) lastMotionMs = now;

  // DHT22 + MQ135 moi 2s
  if (now - lastSensorRead >= SENSOR_READ_MS) {
    lastSensorRead = now;
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    if (!isnan(t)) current.temperature = t;
    if (!isnan(h)) current.humidity = h;
    current.airIndex = readAirIndex();
    current.airRaw = airRawSmoothed;
  }

  // BH1750 moi 1s
  if (bh1750Ok && now - lastLuxRead >= LUX_READ_MS) {
    lastLuxRead = now;
    float lux = lightMeter.readLightLevel();
    if (lux >= 0) current.lux = lux;
  }
}

SensorData sensors_get() {
  return current;
}

bool sensors_motion_active() {
  if (current.motion) return true;
  return (millis() - lastMotionMs) < PRESENCE_TIMEOUT_MS;
}
