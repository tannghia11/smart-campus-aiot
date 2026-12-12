#ifndef CLASSROOM_OLED_H
#define CLASSROOM_OLED_H

#include <Arduino.h>

// OLED SSD1306 128x64: man hinh chinh + popup lenh giong noi + dong canh bao

struct OledData {
  String room;
  String scene;      // WAITING / IN_CLASS / ...
  String subject;
  String teacher;
  String students;
  String presenceText; // "NGUOI: CO" / "NGUOI: 0"
  String flameText;    // "CHAY: CO!" / "CHAY: OK"
  String deviceLine;   // "D:BAT Q:TAT C:DONG A"
  bool   mqttUp;
  bool   wifiUp;
};

bool oled_init();
void oled_show(const OledData& data);          // day du lieu moi + ve ngay
void oled_voice_popup(const String& title, const String& message);
void oled_alert_banner(const String& message); // dong canh bao (tu tat sau 10s)
void oled_update();                             // ve lai theo chu ky + xu ly popup het han
bool oled_ready();

#endif  // CLASSROOM_OLED_H
