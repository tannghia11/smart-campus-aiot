#include <Wire.h>
#include <DHT.h>
#include <BH1750.h>
#include "config.h"
#include "log_port.h"
#include "sensor_manager.h"

static DHT dht(PIN_DHT, DHT_TYPE);
static BH1750 lightMeter;

static GardenData current;
static unsigned long lastSensorRead = 0;
static unsigned long lastLuxRead = 0;
static bool bh1750Ok = false;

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

static void readLux() {
  if (!bh1750Ok) return;
  float lux = lightMeter.readLightLevel();
  if (lux >= 0) current.lux = lux;
}

void sensors_init() {
  current.soilMoisture = -1;
  current.temperature = NAN;
  current.humidity = NAN;
  current.lux = -1;
  current.waterLevel = -1;
  current.soilRaw = 0;
  current.waterRaw = 0;
  current.irDetected = false;
  current.dhtOk = false;
  current.bhOk = false;

  analogReadResolution(12);
  analogSetAttenuation(ADC_11db);

  pinMode(PIN_IR, INPUT);          // module LM393 da co tro keo len tren board

  dht.begin();

  Wire.begin(I2C_SDA, I2C_SCL);
  Wire.setTimeOut(50);
  bh1750Ok = lightMeter.begin(BH1750::CONTINUOUS_HIGH_RES_MODE);
  current.bhOk = bh1750Ok;
  if (!bh1750Ok) Log.println(F("BH1750 init failed"));

  sensors_force_read();
}

void sensors_force_read() {
  readSoilAndWater();
  readIR();
  readDht();
  readLux();
}

void sensors_update() {
  unsigned long now = millis();

  readIR();   // digitalRead re, goi moi vong loop de bat nguoi di qua nhanh

  if (now - lastSensorRead >= SENSOR_READ_MS) {
    lastSensorRead = now;
    readSoilAndWater();
    readDht();
  }

  if (bh1750Ok && now - lastLuxRead >= LUX_READ_MS) {
    lastLuxRead = now;
    readLux();
  }
}

GardenData sensors_get() {
  return current;
}
