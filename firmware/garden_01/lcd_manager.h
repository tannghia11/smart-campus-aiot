#ifndef GARDEN_LCD_H
#define GARDEN_LCD_H

#include <Arduino.h>

// LCD 16x2 + module I2C PCF8574 (tu viet driver, khong can thu vien ngoai).
// Dung chung bus I2C voi BH1750 (Wire.begin(I2C_SDA, I2C_SCL) trong sensor_manager).

void lcd_init();      // goi sau sensors_init() (Wire da begin)
void lcd_update();    // goi moi vong loop: tu ve lai theo LCD_UPDATE_MS, doi trang theo LCD_PAGE_MS
bool lcd_ok();        // true neu tim thay module LCD tren bus I2C

#endif  // GARDEN_LCD_H
