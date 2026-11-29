#ifndef CLASSROOM_SENSOR_H
#define CLASSROOM_SENSOR_H

#include <Arduino.h>

// Tong hop du lieu cam ben phong hoc
struct SensorData {
  float temperature;   // DHT22, do C
  float humidity;      // DHT22, %
  float lux;           // BH1750
  int   airIndex;      // MQ135 chi so tuong doi 0..100 (KHONG phai ppm)
  int   airRaw;        // gia tri ADC 0..4095 de debug
  bool  flame;         // cam bien lua
  bool  vibration;     // cam bien rung
  bool  motion;        // PIR: co chuyen dong ngay tuc khac
};

void sensors_init();
void sensors_update();                 // doc theo chu ky trong (DHT 2s, BH1750 1s)
SensorData sensors_get();
bool sensors_motion_active();           // con nguoi trong phong (co chuyen dong gan day)
void sensors_force_read();              // ep doc ngay (dung cho lenh "report")

#endif  // CLASSROOM_SENSOR_H
