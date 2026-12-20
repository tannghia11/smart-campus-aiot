#ifndef GARDEN_LOG_PORT_H
#define GARDEN_LOG_PORT_H

#include <Arduino.h>

// Log ra CA HAI cong cua ESP32-S3:
//   - USB CDC (native USB, GPIO19/20)  -> chi khi build co USB CDC On Boot = Enabled
//   - UART0 (GPIO43/44, chip USB-UART CH340/CP2102)
// Nho vay cam cap vao cong nao (hay chon board config nao) thi Serial Monitor
// 115200 van thay log, khong bi "im lang" do log di nham cong.
class LogPort : public Print {
 public:
  void begin(unsigned long baud);
  size_t write(uint8_t c) override;
  size_t write(const uint8_t *buf, size_t len) override;
  int available();
  int read();
  String readStringUntil(char terminator);

 private:
  bool dual = false;
};

extern LogPort Log;

#endif  // GARDEN_LOG_PORT_H
