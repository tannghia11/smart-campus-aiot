//Dia chi MAC cua ESP32 nay la: 30:76:f5:92:7e:00
#include <Arduino.h>
#include <SPI.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ILI9341.h>
#include <DHT.h>

// ---------------- LCD ILI9341 2.4" ----------------
#define LCD_CS    17
#define LCD_RST   22
#define LCD_DC    21
#define LCD_MOSI  13
#define LCD_SCK   15

SPIClass lcdSPI(VSPI);
Adafruit_ILI9341 tft(&lcdSPI, LCD_DC, LCD_CS, LCD_RST);

// ---------------- DHT11 ----------------
#define DHTPIN   14
#define DHTTYPE  DHT11
DHT dht(DHTPIN, DHTTYPE);

// ---------------- Sensors ----------------
#define GAS_SENSOR    34
#define FLAME_SENSOR  35
#define BUZZER        25

// ---------------- Threshold ----------------
#define GAS_THRESHOLD 600

// Flame sensor: LOW means flame detected
#define FLAME_ACTIVE_LEVEL LOW

// Buzzer: same activation logic as the working OLED code
#define BUZZER_ON  LOW
#define BUZZER_OFF HIGH

// ---------------- Screen ----------------
unsigned long lastRead = 0;
const unsigned long READ_INTERVAL = 2000;

// ---------------- Draw TFT Screen ----------------
void drawScreen(float temp, float hum, int gasValue,
                bool flameDetected, bool gasDetected) {

  tft.fillScreen(ILI9341_BLACK);

  // Title
  tft.fillRect(0, 0, 320, 35, ILI9341_NAVY);
  tft.setTextColor(ILI9341_WHITE);
  tft.setTextSize(2);
  tft.setCursor(35, 10);
  tft.print("FIRE WARNING SYSTEM");

  // Temperature
  tft.setTextSize(2);
  tft.setTextColor(ILI9341_YELLOW);
  tft.setCursor(15, 55);
  tft.print("Temp: ");

  if (isnan(temp)) {
    tft.print("ERROR");
  } else {
    tft.print(temp, 1);
    tft.print(" C");
  }

  // Humidity
  tft.setTextColor(ILI9341_CYAN);
  tft.setCursor(15, 85);
  tft.print("Hum: ");

  if (isnan(hum)) {
    tft.print("ERROR");
  } else {
    tft.print(hum, 1);
    tft.print(" %");
  }

  // Gas
  tft.setTextColor(ILI9341_WHITE);
  tft.setCursor(15, 115);
  tft.print("Gas: ");
  tft.print(gasValue);

  // Flame
  tft.setCursor(15, 145);
  tft.print("Flame: ");

  if (flameDetected) {
    tft.setTextColor(ILI9341_RED);
    tft.print("DETECTED!");
  } else {
    tft.setTextColor(ILI9341_GREEN);
    tft.print("SAFE");
  }

  // Warning status
  bool alert = gasDetected || flameDetected;

  tft.fillRoundRect(10, 190, 300, 40, 8,
                    alert ? ILI9341_RED : ILI9341_DARKGREEN);

  tft.setTextSize(2);
  tft.setTextColor(ILI9341_WHITE);
  tft.setCursor(65, 202);

  if (alert) {
    tft.print("!! ALERT !!");
  } else {
    tft.print("SYSTEM NORMAL");
  }
}

// ---------------- Setup ----------------
void setup() {
  Serial.begin(115200);

  // Sensors
  dht.begin();

  pinMode(FLAME_SENSOR, INPUT);
  pinMode(BUZZER, OUTPUT);

  // Buzzer OFF at startup
  digitalWrite(BUZZER, BUZZER_OFF);

  // Set ADC resolution
  analogReadResolution(12);

  // LCD
  lcdSPI.begin(LCD_SCK, -1, LCD_MOSI, LCD_CS);
  tft.begin(27000000);
  tft.setRotation(1);
  tft.setTextWrap(false);

  tft.fillScreen(ILI9341_BLACK);

  tft.setTextColor(ILI9341_CYAN);
  tft.setTextSize(2);
  tft.setCursor(45, 100);
  tft.print("SYSTEM START");

  delay(1000);

  Serial.println("ESP32 FIRE WARNING SYSTEM STARTED");
  Serial.println("Waiting for sensor readings...");
}

// ---------------- Main Loop ----------------
void loop() {

  unsigned long now = millis();

  if (now - lastRead >= READ_INTERVAL) {
    lastRead = now;

    // Read DHT11
    float temp = dht.readTemperature();
    float hum = dht.readHumidity();

    // Read MQ-2
    int gasValue = analogRead(GAS_SENSOR);

    // Read flame sensor
    int flame = digitalRead(FLAME_SENSOR);

    // ---------------- Detect conditions ----------------
    bool gasDetected = (gasValue > GAS_THRESHOLD);

    bool flameDetected = (flame == FLAME_ACTIVE_LEVEL);

    // ---------------- Buzzer control ----------------
    if (gasDetected || flameDetected) {
      digitalWrite(BUZZER, BUZZER_ON);
    } else {
      digitalWrite(BUZZER, BUZZER_OFF);
    }

    // ---------------- Serial Monitor ----------------
    Serial.println("------------------------------");

    Serial.print("Temperature: ");
    Serial.print(temp);
    Serial.println(" C");

    Serial.print("Humidity: ");
    Serial.print(hum);
    Serial.println(" %");

    Serial.print("Gas value: ");
    Serial.println(gasValue);

    Serial.print("Flame raw: ");
    Serial.println(flame);

    Serial.print("Gas detected: ");
    Serial.println(gasDetected ? "YES" : "NO");

    Serial.print("Flame detected: ");
    Serial.println(flameDetected ? "YES" : "NO");

    Serial.print("Buzzer: ");
    Serial.println((gasDetected || flameDetected) ? "ON" : "OFF");

    // ---------------- LCD update ----------------
    drawScreen(temp, hum, gasValue,
               flameDetected, gasDetected);
  }
}
