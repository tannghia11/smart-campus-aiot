#ifndef CLASSROOM_SENSOR_H
#define CLASSROOM_SENSOR_H

#include <Arduino.h>

// Tong hop du lieu cam bien phong hoc
struct SensorData {
  int   airIndex;      // MQ135 chi so tuong doi 0..100 (KHONG phai ppm)
  int   airRaw;        // gia tri ADC 0..4095 de debug
  bool  flame;         // cam bien lua
  bool  motion;        // PIR: co chuyen dong ngay tuc khac
  float distanceCm;    // HC-SR04: khoang cach truoc cua, -1 = khong doc duoc
  bool  personNear;    // HC-SR04: co nguoi o truoc cua
};

void sensors_init();
void sensors_update();                 // doc theo chu ky trong (MQ135 2s, HC-SR04 0.5s)
SensorData sensors_get();
bool sensors_motion_active();           // con nguoi trong phong (co chuyen dong gan day)
bool sensors_person_near();             // co nguoi o truoc cua (HC-SR04)
void sensors_force_read();              // ep doc ngay (dung cho lenh "report")

#endif  // CLASSROOM_SENSOR_H
