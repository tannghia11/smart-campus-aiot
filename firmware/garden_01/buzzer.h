#ifndef GARDEN_BUZZER_H
#define GARDEN_BUZZER_H

#include <Arduino.h>

// Coi THU DONG (passive) tren GPIO47 - phat am bang LEDC PWM, khong khear
// digitalWrite thuan (digitalWrite tren coi thu dong khong phat ra tieng).
// De giong hoa: tat ca tieng bip cua node di qua module nay (IR bao nguoi,
// quat tu bat do nong...). Khong chan (non-blocking), goi buzzer_update() moi loop.

void buzzer_init();                 // cau hinh LEDC + tat coi
void buzzer_beep(uint16_t ms, uint16_t freq = 2000);   // bip 1 tieng
void buzzer_double(uint16_t on_ms, uint16_t freq = 2600); // bip 2 tieng cach nhau
void buzzer_update();               // goi moi vong loop de ket thuc chuoi bip

#endif  // GARDEN_BUZZER_H
