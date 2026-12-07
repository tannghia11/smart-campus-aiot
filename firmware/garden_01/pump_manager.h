#ifndef GARDEN_PUMP_H
#define GARDEN_PUMP_H

#include <Arduino.h>

// Dieu khien relay may bom tuoi + tu tat sau thoi han an toan
void pump_init();
void pump_set(bool on);
void pump_off();
void pump_on_for(uint32_t seconds);   // bat bom va tu tat sau `seconds`
void pump_update();                   // goi moi vong loop: xu ly hen gio tu tat
bool pump_is_on();
uint32_t pump_remaining_seconds();

#endif  // GARDEN_PUMP_H
