#ifndef CLASSROOM_RELAY_H
#define CLASSROOM_RELAY_H

#include <Arduino.h>

// Relay 4 kenh (active-low) + 2 nut nhan vat ly tai cho

void relays_init();
void relay_set_light(bool on);
void relay_set_fan(bool on);
bool relay_light_on();
bool relay_fan_on();

void buttons_update();          // goi moi vong loop (chong rung 50ms)
bool button_light_toggled();    // lay su kien roi xoa co
bool button_fan_toggled();      // lay su kien roi xoa co

#endif  // CLASSROOM_RELAY_H
