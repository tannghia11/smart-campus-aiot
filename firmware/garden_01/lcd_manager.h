#ifndef GARDEN_LCD_H
#define GARDEN_LCD_H

#include <Arduino.h>

// LCD 16x2 + module I2C PCF8574 (tu viet driver, khong can thu vien ngoai).
// Dung chung bus I2C voi BH1750 (Wire.begin(I2C_SDA, I2C_SCL) trong sensor_manager).

void lcd_init();      // goi sau sensors_init() (Wire da begin)
void lcd_update();    // goi moi vong loop: tu ve lai theo LCD_UPDATE_MS, doi trang theo LCD_PAGE_MS
bool lcd_ok();        // true neu tim thay module LCD tren bus I2C

// Chep 2 dong dang hien thi (moi dong LCD_COLS ky tu + '\0') va so trang 1..4 dang xem
// de firmware gui kem telemetry len web. Tra ve false neu khong co LCD.
bool lcd_snapshot(char* line1, size_t len1, char* line2, size_t len2, uint8_t* pageOut);

#endif  // GARDEN_LCD_H
