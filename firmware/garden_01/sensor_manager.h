#ifndef GARDEN_SENSOR_H
#define GARDEN_SENSOR_H

#include <Arduino.h>

// Tong hop du lieu cam bien khu vuon
struct GardenData {
  float soilMoisture;  // do am dat, % (0..100)
  float temperature;   // DHT, do C (NAN = loi)
  float humidity;      // DHT, % (NAN = loi)
  float waterLevel;    // muc nuoc bon, % (0..100)
  int   soilRaw;       // ADC tho 0..4095 (debug / hieu chuan)
  int   waterRaw;      // ADC tho 0..4095 (debug / hieu chuan)
  bool  irDetected;    // cam bien hong ngoai LM393: co vat can / co nguoi
  bool  dhtOk;         // lan doc DHT gan nhat thanh cong
};

void sensors_init();
void sensors_update();
GardenData sensors_get();
void sensors_force_read();

#endif  // GARDEN_SENSOR_H
