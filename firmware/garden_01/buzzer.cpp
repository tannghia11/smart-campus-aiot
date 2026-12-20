#include "config.h"
#include "buzzer.h"

// Coi thu dong: ESP32-S3 sinh chu so vuong bang LEDC (core arduino-esp32 3.x:
// ledcAttach/ledcWriteTone). Tan so 2-2.6 kHz la vung coi pieo keu ro.

#define BEEP_GAP_MS 150  // khoang lang giua 2 tieng cua chuoi kep

static uint8_t step = 0;             // 0 = im; 1 = dang bip; 2 = nghi giua chuoi kep; 3 = bip lan 2
static unsigned long nextAt = 0;
static uint16_t curFreq = 2000;
static uint16_t curOnMs = 100;

static void tone_on(uint16_t freq) {
  ledcWriteTone(PIN_BUZZER, freq);
}

static void tone_off() {
  ledcWriteTone(PIN_BUZZER, 0);
}

void buzzer_init() {
  ledcAttach(PIN_BUZZER, 2000, 10);  // 2 kHz, do phan giai 10 bit
  tone_off();
  step = 0;
}

void buzzer_beep(uint16_t ms, uint16_t freq) {
  if (ms == 0) return;
  curFreq = freq;
  curOnMs = ms;
  tone_on(freq);
  step = 1;
  nextAt = millis() + ms;
}

void buzzer_double(uint16_t on_ms, uint16_t freq) {
  if (on_ms == 0) return;
  curFreq = freq;
  curOnMs = on_ms;
  tone_on(freq);
  step = 1;
  nextAt = millis() + on_ms;
}

void buzzer_update() {
  if (step == 0) return;
  unsigned long now = millis();
  if ((long)(now - nextAt) < 0) return;

  switch (step) {
    case 1:  // het tieng bip thu nhat
      tone_off();
      step = 2;
      nextAt = now + BEEP_GAP_MS;
      break;
    case 2:  // het khoang lang -> bip lan hai
      tone_on(curFreq);
      step = 3;
      nextAt = now + curOnMs;
      break;
    default:  // 3: het tieng bip thu hai -> im hoan toan
      tone_off();
      step = 0;
      break;
  }
}
