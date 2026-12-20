#include "log_port.h"

LogPort Log;

void LogPort::begin(unsigned long baud) {
#if defined(ARDUINO_USB_CDC_ON_BOOT) && ARDUINO_USB_CDC_ON_BOOT
  Serial.begin(baud);    // USB CDC (GPIO19/20)
  Serial0.begin(baud);   // UART0 (GPIO43/44)
  dual = true;
#else
  Serial.begin(baud);    // UART0
  dual = false;
#endif
}

size_t LogPort::write(uint8_t c) {
  return write(&c, 1);
}

size_t LogPort::write(const uint8_t *buf, size_t len) {
#if defined(ARDUINO_USB_CDC_ON_BOOT) && ARDUINO_USB_CDC_ON_BOOT
  if (dual) {
    // Chi ghi vao USB khi may tinh da mo cong (tranh block khi khong co host)
    if ((bool)Serial) Serial.write(buf, len);
    Serial0.write(buf, len);
    return len;
  }
#endif
  return Serial.write(buf, len);
}

int LogPort::available() {
#if defined(ARDUINO_USB_CDC_ON_BOOT) && ARDUINO_USB_CDC_ON_BOOT
  if (dual && (bool)Serial && Serial.available() > 0) return Serial.available();
  if (dual) return Serial0.available();
#endif
  return Serial.available();
}

int LogPort::read() {
#if defined(ARDUINO_USB_CDC_ON_BOOT) && ARDUINO_USB_CDC_ON_BOOT
  if (dual && (bool)Serial && Serial.available() > 0) return Serial.read();
  if (dual) return Serial0.read();
#endif
  return Serial.read();
}

String LogPort::readStringUntil(char terminator) {
  String s;
  unsigned long start = millis();
  while (millis() - start < 1000) {
    if (available()) {
      int c = read();
      if (c < 0) break;
      if ((char)c == terminator) break;
      s += (char)c;
      start = millis();
    } else {
      delay(1);
    }
  }
  return s;
}
