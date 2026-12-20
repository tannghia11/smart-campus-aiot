#include <Wire.h>
#include <DHT.h>
#include "config.h"
#include "log_port.h"
#include "sensor_manager.h"

static DHT dht(PIN_DHT, DHT_TYPE);

static GardenData current;
static unsigned long lastSensorRead = 0;

// Loc EMA de do am dat / muc nuoc khong nhay loan
static float soilFiltered = -1.0f;
static float waterFiltered = -1.0f;

// rawAtZero -> 0%, rawAtHundred -> 100%
static float rawToPercent(float raw, float rawAtZero, float rawAtHundred) {
  if (rawAtHundred == rawAtZero) return 0.0f;
  float pct = (raw - rawAtZero) * 100.0f / (rawAtHundred - rawAtZero);
  return constrain(pct, 0.0f, 100.0f);
}

static float ema(float previous, float sample) {
  if (previous < 0) return sample;
  return previous * 0.8f + sample * 0.2f;
}

static void readSoilAndWater() {
  int soilRaw = analogRead(PIN_SOIL);
  int waterRaw = analogRead(PIN_WATER_LEVEL);
  current.soilRaw = soilRaw;
  current.waterRaw = waterRaw;

  soilFiltered = ema(soilFiltered,
                     rawToPercent((float)soilRaw, SOIL_RAW_DRY, SOIL_RAW_WET));
  waterFiltered = ema(waterFiltered,
                      rawToPercent((float)waterRaw, WATER_RAW_EMPTY, WATER_RAW_FULL));

  current.soilMoisture = soilFiltered;
  current.waterLevel = waterFiltered;
}

// Cam bien hong ngoai LM393 (digital out, co loc nhieu theo thoi gian)
static bool irPrev = false;
static bool irStable = false;
static unsigned long irChangeAt = 0;

static void readIR() {
  bool levelHigh = digitalRead(PIN_IR) == HIGH;
  bool active = IR_ACTIVE_LOW ? !levelHigh : levelHigh;
  if (active != irPrev) {
    irPrev = active;
    irChangeAt = millis();
  } else if (active != irStable && millis() - irChangeAt >= IR_DEBOUNCE_MS) {
    irStable = active;
  }
  current.irDetected = irStable;
}

static void readDht() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (!isnan(t) && !isnan(h)) {
    current.temperature = t;
    current.humidity = h;
    current.dhtOk = true;
  } else {
    current.dhtOk = false;
  }
}

void sensors_init() {
  current.soilMoisture = -1;
  current.temperature = NAN;
  current.humidity = NAN;
  current.waterLevel = -1;
  current.soilRaw = 0;
  current.waterRaw = 0;
  current.irDetected = false;
  current.dhtOk = false;

  analogReadResolution(12);
  analogSetAttenuation(ADC_11db);

  pinMode(PIN_IR, INPUT);          // module LM393 da co tro keo len tren board

  dht.begin();

  Wire.begin(I2C_SDA, I2C_SCL);   // bus I2C cho LCD PCF8574
  Wire.setTimeOut(50);

  sensors_force_read();
}

void sensors_force_read() {
  readSoilAndWater();
  readIR();
  readDht();
}

void sensors_update() {
  unsigned long now = millis();

  readIR();   // digitalRead re, goi moi vong loop de bat nguoi di qua nhanh

  if (now - lastSensorRead >= SENSOR_READ_MS) {
    lastSensorRead = now;
    readSoilAndWater();
    readDht();
  }
}

GardenData sensors_get() {
  return current;
}
