#ifndef CLASSROOM_DOOR_H
#define CLASSROOM_DOOR_H

#include <Arduino.h>

void door_init();
void door_set(bool open);
bool door_is_open();
void door_update(bool keepOpen);

#endif  // CLASSROOM_DOOR_H
