#ifndef GARDEN_FAN_H
#define GARDEN_FAN_H

#include <Arduino.h>

// Quat thong gio qua relay (kenh 2) - output thu 2 cua node garden.
// Tu dong BAT khi nhiet do / do am khong kh qua nguong (xem FAN_* trong config.h),
// cho phep dieu khien thu cong qua MQTT (cmd "fan") trong thoi gian hen gio.
void fan_init();
void fan_set(bool on);
void fan_off();
void fan_on_for(uint32_t seconds);   // bat quat thu cong, tu tat sau `seconds`
void fan_update();                   // goi moi vong loop: xu ly hen gio tu tat
bool fan_is_on();
uint32_t fan_remaining_seconds();    // >0 = dang trong che do thu cong

#endif  // GARDEN_FAN_H
