//Dia chi MAC cua ESP32 nay la: 30:76:f5:90:c9:4c
/*
 * BÃI ĐỖ XE THÔNG MINH v2 - ESP32 + RFID + LCD 20x4 + CẢM BIẾN ÁNH SÁNG + THINGSBOARD (MQTT)
 *  - Quẹt thẻ VÀO / RA, hiển thị giờ vào, giờ ra, thời gian gửi (giờ Việt Nam)
 *  - Đăng ký / xóa thẻ từ ThingsBoard (shared attributes hoặc RPC)
 *  - Cảm biến ánh sáng (module quang trở LDR): trạng thái SÁNG/TỐI + cường độ %
 *  - LCD 3 màn hình, tự chuyển theo kịch bản:
 *      1. XIN CHÀO   : màn mặc định (lời chào, số chỗ trống, giờ)
 *      2. BÃI XE     : có xe tới cảm biến IR / quẹt thẻ -> tự nhảy sang; xe đi khỏi
 *                      cổng được tg_giu_bai giây thì về màn XIN CHÀO
 *      3. ÁNH SÁNG   : cường độ sáng đổi >= nguong_doi % hoặc trời chuyển SÁNG/TỐI
 *                      -> tự nhảy sang, hiện tg_hien_sang giây rồi về XIN CHÀO
 *                      (đang có xe ở cổng thì ưu tiên màn BÃI XE, không chen ngang)
 *      Nút nhấn: xem thủ công lần lượt 3 màn (giữ 30 s rồi về XIN CHÀO)
 *  - Trời tối / sáng lại (chờ ổn định 3 s) -> ghi lịch sử, báo ThingsBoard
 *  - Chế độ đêm (coi_dem = false): lúc tối chỉ kêu còi khi có lỗi
 *  - Cấu hình đổi từ ThingsBoard (shared attributes / RPC setConfig), lưu vào NVS
 * Thư viện: MFRC522, PubSubClient, ArduinoJson (v6)
 */
#include <SPI.h>
#include <MFRC522.h>
#include <LiquidCrystal.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <Preferences.h>
#include <time.h>
#include <sys/time.h>
#include "config.h"
#include "espnow_link.h"

// --- CẤU HÌNH (WiFi/MQTT EMQX Cloud nam trong config.local.h - khong hardcode) ---
#define NODE_ID         "parking-01"
#define NODE_NAME       "Smart Parking Node"
#define TZ_VN           "ICT-7"          // giờ Việt Nam = UTC+7
#define GIO_TRONG       "--:-- --/--"
#define TOPIC_REGISTER  "campus/parking/register"
#define TOPIC_STATUS    "campus/nodes/parking-01/status"
#define TOPIC_ENTRY     "campus/parking/entry"
#define TOPIC_EXIT      "campus/parking/exit"
#define TOPIC_ALERT     "campus/parking/alert"
#define TOPIC_LCD       "campus/parking/lcd"
#define TOPIC_CARDS     "campus/parking/cards"
#define TOPIC_ACK       "campus/parking/ack"
#define TOPIC_CONFIG    "campus/parking/config"
String ackId;                    // request_id cua lenh web dang xu ly
#define TOPIC_CONTROL   "campus/control/parking-01"
#define BAT_BUOC_CHE_IR true             // phải che cảm biến cổng mới quẹt được
const int MAX_SLOTS = 3, MAX_XE = 50, MAX_LS = 10;

// --- PHẦN CỨNG ---
#define IR_VAO_PIN 34
#define IR_RA_PIN  35
#define BUZZER     4
#define LED_DO     16
#define LED_XANH   15
#define LED_DEN    2                     // G2 - den san: tu BAT khi cuong do sang < 50%, TAT khi >= 50%
#define LDR_AO_PIN 32                    // G32 - ADC1, đọc được cả khi đang bật WiFi
#define LDR_DO_PIN 17                    // G17 - chỉ dùng khi DUNG_LDR_DO = true
#define NUT_PIN    21                    // G21 - nút nhấn: 1 chân vào G21, 1 chân xuống GND
MFRC522 mfrc522(5, 22);                          // SS, RST
LiquidCrystal lcd(13, 14, 27, 26, 25, 33);
WiFiClientSecure espClient;
PubSubClient mqtt(espClient);
unsigned long lastHbAt = 0;
bool gateFlashOpen = false;            // web vua ra lenh mo/den barie -> doi LED tam thoi
unsigned long gateFlashUntil = 0;      // 0 = khong ep LED, dung logic bai day/trong
Preferences pref;

// --- CẢM BIẾN ÁNH SÁNG ---
// Hiệu chỉnh: mở Serial, xem dòng [LDR] ADC=... khi rọi đèn mạnh và khi che kín rồi sửa 2 số dưới
#define ADC_KHI_SANG  300                // ADC khi rọi sáng mạnh  -> 100 %
#define ADC_KHI_TOI   3800               // ADC khi che kín        -> 0 %
#define TRE_SANG      5                  // vùng trễ (%) để không nhấp nháy SÁNG/TỐI quanh ngưỡng
#define DUNG_LDR_DO   false              // true: SÁNG/TỐI lấy theo chân DO (chỉnh biến trở trên module)
#define DO_MUC_SANG   LOW                // module LM393 thông dụng: DO = LOW khi sáng
#define IN_ADC_SERIAL true               // in ADC ra Serial 2 s/lần để hiệu chỉnh (xong thì để false)
#define DEN_NGUONG   50                  // % cường độ sáng: dưới ngưỡng này -> BẬT đèn G2, từ ngưỡng trở lên -> TẮT

// --- MÀN HÌNH LCD ---
#define SO_MH       3
#define MH_CHAO     0                    // mặc định
#define MH_BAI_XE   1                    // khi có xe ở cổng / quẹt thẻ
#define MH_ANH_SANG 2                    // khi ánh sáng thay đổi
#define TG_XEM_TAY  30                   // giây: bấm nút xem màn nào thì giữ nguyên màn đó 30 s rồi về XIN CHÀO

// --- CẤU HÌNH ĐỔI ĐƯỢC TỪ THINGSBOARD (lưu NVS "cauhinh") ---
struct CauHinh {
  int  nguongSang;      // % dưới ngưỡng này coi là TỐI
  int  nguongDoi;       // % thay đổi tối thiểu để bật màn ÁNH SÁNG
  int  tgHienSang;      // giây hiện màn ÁNH SÁNG
  int  tgGiuBai;        // giây giữ màn BÃI XE sau khi xe rời cảm biến
  bool coiDem;          // false: lúc trời tối chỉ kêu còi khi có lỗi
};
CauHinh ch = { 30, 10, 5, 5, true };

struct TheXe { String uid, bienSo, gioVao, gioRa; bool trongBai; time_t tVao; };
TheXe xe[MAX_XE];
int soXe = 0, soLs = 0;
String lcdBuf[4], lichSu[MAX_LS];
String uidCho, pendingUid, pendingBienSo, lastXoaBienSo, lastTGGui, lastPayload;
bool coiKeu = false;
unsigned long coiTatLuc = 0, lastReport = 0, lastSentAt = 0, lastReconnect = 0, xoaTbDK = 0, xoaTbXoa = 0;

int manHinh = MH_CHAO;
unsigned long hetHan = 0, lastVe = 0, lastVeHet = 0, xemTayDen = 0;   // hetHan: lúc tự về XIN CHÀO; xemTayDen: hết lúc xem tay

float adcLoc = -1;                       // ADC đã lọc
int   phanTram = 0, pctHT = 0;           // cường độ %, và giá trị đem hiển thị (lọc rung ±1 %)
bool  denBat = false;                    // trạng thái đèn sân G2 theo ngưỡng DEN_NGUONG
int   pctMoc = 0, pctTruoc = 0;          // mốc để so thay đổi, và giá trị trước lần đổi gần nhất
bool  coSang = true;
unsigned long tDocSang = 0, tBatDauDoi = 0, tInAdc = 0;

// ================= TIỆN ÍCH =================
String normUid(String s) { s.trim(); s.replace(" ", ""); s.replace(":", ""); s.toUpperCase(); return s; }

void lcdLine(uint8_t r, const String& t) {
  String s = t.substring(0, 20);
  while (s.length() < 20) s += ' ';
  lcd.setCursor(0, r); lcd.print(s); lcdBuf[r] = s;
}

int timThe(const String& uid) {
  for (int i = 0; i < soXe; i++) if (xe[i].uid == uid) return i;
  return -1;
}

int soTrongBai() {
  int n = 0;
  for (int i = 0; i < soXe; i++) n += xe[i].trongBai;
  return n;
}

String chuoiThoiGian(long giay) {             // "45 giay", "5 phut", "2h15p", "1 ngay 3h"
  long phut = max(giay, 0L) / 60, gio = phut / 60;
  if (phut < 1)  return String(max(giay, 0L)) + " giay";
  if (phut < 60) return String(phut) + " phut";
  if (gio < 24)  return String(gio) + "h" + String(phut % 60) + "p";
  return String(gio / 24) + " ngay " + String(gio % 24) + "h";
}

String tgNgan(long g) {                        // bản ngắn cho LCD: "45s", "5p", "2h15p", "1n3h"
  g = max(g, 0L);
  long p = g / 60, h = p / 60;
  if (p < 1)  return String(g) + "s";
  if (p < 60) return String(p) + "p";
  if (h < 24) return String(h) + "h" + String(p % 60) + "p";
  return String(h / 24) + "n" + String(h % 24) + "h";
}

// Biển số dạng "51K - 12345" (2 số + 1 chữ, 5 số); nhận cả "51k-12345", "51K . 12345"...
bool chuanHoaBienSo(String in, String& out) {
  in.trim(); in.toUpperCase(); in.replace(" ", ""); in.replace(".", "");
  int g = in.indexOf('-');
  if (g < 0 || in.indexOf('-', g + 1) >= 0) return false;
  String a = in.substring(0, g), b = in.substring(g + 1);
  if (a.length() != 3 || b.length() != 5 || !isDigit(a[0]) || !isDigit(a[1]) || !isAlpha(a[2])) return false;
  for (int i = 0; i < 5; i++) if (!isDigit(b[i])) return false;
  out = a + " - " + b;
  return true;
}

// ================= GIỜ VIỆT NAM =================
bool gioHopLe(time_t t) { return t > 1700000000; }   // đã đồng bộ (sau năm 2023)
bool daCoGio() { return gioHopLe(time(nullptr)); }

String dinhDangGio(const char* fmt) {            // không chờ, chưa có giờ -> ""
  time_t now = time(nullptr);
  if (!gioHopLe(now)) return "";
  struct tm ti; localtime_r(&now, &ti);
  char b[32]; strftime(b, sizeof(b), fmt, &ti);
  return String(b);
}

String gioHienTai() { String s = dinhDangGio("%H:%M %d/%m"); return s.length() ? s : String(GIO_TRONG); }

// Dự phòng khi mạng chặn NTP: lấy giờ GMT từ dòng "Date:" của google.com
bool layGioHTTP() {
  WiFiClient c;
  if (!c.connect("www.google.com", 80)) return false;
  c.print("HEAD / HTTP/1.1\r\nHost: www.google.com\r\nConnection: close\r\n\r\n");
  unsigned long t0 = millis();
  while (millis() - t0 < 4000 && (c.connected() || c.available())) {
    String l = c.readStringUntil('\n');
    if (!l.startsWith("Date:") && !l.startsWith("date:")) continue;
    int d, y, h, m, s; char mon[4] = {0};
    const char* ds = "JanFebMarAprMayJunJulAugSepOctNovDec";
    if (sscanf(l.c_str() + 5, " %*[^,], %d %3s %d %d:%d:%d", &d, mon, &y, &h, &m, &s) != 6 || !strstr(ds, mon)) break;
    struct tm t = {0};
    t.tm_year = y - 1900; t.tm_mon = (strstr(ds, mon) - ds) / 3; t.tm_mday = d;
    t.tm_hour = h; t.tm_min = m; t.tm_sec = s;
    setenv("TZ", "UTC0", 1); tzset();
    struct timeval tv = { mktime(&t), 0 };
    setenv("TZ", TZ_VN, 1); tzset();
    settimeofday(&tv, NULL);
    break;
  }
  c.stop();
  return daCoGio();
}

bool dongBoGio(unsigned long choMs) {
  if (WiFi.status() != WL_CONNECTED) return false;
  configTzTime(TZ_VN, "time.google.com", "vn.pool.ntp.org", "pool.ntp.org");
  for (unsigned long t0 = millis(); !daCoGio() && millis() - t0 < choMs;) delay(200);
  if (!daCoGio()) { Serial.println("NTP khong tra loi -> lay gio qua HTTP"); layGioHTTP(); }
  Serial.println(daCoGio() ? "Gio Viet Nam: " + dinhDangGio("%H:%M:%S %d/%m/%Y") : String("!! Chua lay duoc gio mang"));
  return daCoGio();
}

// ================= FLASH (NVS) =================
String k(const char* p, int i) { return String(p) + i; }

void luuDuLieu() {
  pref.begin("parking", false);
  pref.clear();
  pref.putInt("count", soXe);
  for (int i = 0; i < soXe; i++) {
    pref.putString(k("uid_", i).c_str(), xe[i].uid);
    pref.putString(k("bs_", i).c_str(), xe[i].bienSo);
    pref.putBool(k("in_", i).c_str(), xe[i].trongBai);
    pref.putLong64(k("tv_", i).c_str(), (int64_t)xe[i].tVao);
    pref.putString(k("sv_", i).c_str(), xe[i].gioVao);
    pref.putString(k("sr_", i).c_str(), xe[i].gioRa);
  }
  pref.end();
}

void docDuLieu() {
  pref.begin("parking", true);
  soXe = min((int)pref.getInt("count", 0), MAX_XE);
  for (int i = 0; i < soXe; i++) {
    xe[i].uid      = normUid(pref.getString(k("uid_", i).c_str(), ""));
    xe[i].bienSo   = pref.getString(k("bs_", i).c_str(), "");
    xe[i].trongBai = pref.getBool(k("in_", i).c_str(), false);
    xe[i].tVao     = (time_t)pref.getLong64(k("tv_", i).c_str(), 0);
    xe[i].gioVao   = pref.getString(k("sv_", i).c_str(), GIO_TRONG);
    xe[i].gioRa    = pref.getString(k("sr_", i).c_str(), GIO_TRONG);
  }
  pref.end();
}

// Cấu hình để ở namespace riêng, vì luuDuLieu() xóa sạch namespace "parking" mỗi lần lưu
void luuCauHinh() {
  pref.begin("cauhinh", false);
  pref.putInt("nguong", ch.nguongSang);
  pref.putInt("ngDoi", ch.nguongDoi);
  pref.putInt("tgSang", ch.tgHienSang);
  pref.putInt("tgBai", ch.tgGiuBai);
  pref.putBool("coiDem", ch.coiDem);
  pref.end();
}

void docCauHinh() {
  pref.begin("cauhinh", true);
  ch.nguongSang = pref.getInt("nguong", ch.nguongSang);
  ch.nguongDoi  = pref.getInt("ngDoi", ch.nguongDoi);
  ch.tgHienSang = pref.getInt("tgSang", ch.tgHienSang);
  ch.tgGiuBai   = pref.getInt("tgBai", ch.tgGiuBai);
  ch.coiDem     = pref.getBool("coiDem", ch.coiDem);
  pref.end();
}

// ================= CẢM BIẾN ÁNH SÁNG =================
int tinhPhanTram(float adc) {
  long p = lround((ADC_KHI_TOI - adc) * 100.0 / (ADC_KHI_TOI - ADC_KHI_SANG));
  return constrain(p, 0L, 100L);
}

// 5 mức sáng: 1 RAT TOI (<10%) | 2 TOI (<30%) | 3 VUA (<60%) | 4 SANG (<85%) | 5 RAT SANG
int soMucSang(int p) { return p < 10 ? 1 : p < 30 ? 2 : p < 60 ? 3 : p < 85 ? 4 : 5; }

String mucSang(int p) {
  const char* ten[] = { "RAT TOI", "TOI", "VUA", "SANG", "RAT SANG" };
  return ten[soMucSang(p) - 1];
}

// Ước lượng lux (chỉ để tham khảo): module LDR nối tiếp trở 10 kΩ, nguồn 3,3 V, LDR loại GL55
long uocLux() {
  float v = constrain(adcLoc / 4095.0 * 3.3, 0.01, 3.29);
  float r = 10000.0 * v / (3.3 - v);
  return min(lround(pow(50e3 * pow(10, 0.7) / r, 1 / 0.7)), 99999L);
}

bool tinhCoSang() {
  if (DUNG_LDR_DO) return digitalRead(LDR_DO_PIN) == DO_MUC_SANG;
  // có vùng trễ: đang sáng thì phải xuống dưới (ngưỡng - trễ) mới thành tối, và ngược lại
  return coSang ? phanTram >= ch.nguongSang - TRE_SANG : phanTram >= ch.nguongSang + TRE_SANG;
}

// Den san tren G2: cuong do sang duoi DEN_NGUONG (50%) -> BAT, tu 50% tro len -> TAT
void capNhatDen() {
  bool moi = phanTram < DEN_NGUONG;
  if (moi == denBat) return;
  denBat = moi;
  digitalWrite(LED_DEN, denBat ? HIGH : LOW);
  Serial.printf("[DEN] %s (anh sang %d%%)\n", denBat ? "BAT" : "TAT", phanTram);
}

void suKienAnhSang();
void baoDoiAnhSang();

void docAnhSang() {
  if (millis() - tDocSang < 100) return;          // 10 lần / giây
  tDocSang = millis();
  int raw = analogRead(LDR_AO_PIN);
  adcLoc = adcLoc < 0 ? raw : adcLoc * 0.85 + raw * 0.15;   // lọc trung bình trượt
  phanTram = tinhPhanTram(adcLoc);
  if (abs(phanTram - pctHT) >= 2 || phanTram == 0 || phanTram == 100) pctHT = phanTram;
  if (abs(pctHT - pctMoc) >= ch.nguongDoi) baoDoiAnhSang();     // ánh sáng đổi rõ -> màn ÁNH SÁNG

  if (IN_ADC_SERIAL && millis() - tInAdc > 2000) {
    tInAdc = millis();
    Serial.printf("[LDR] ADC=%d loc=%.0f -> %d%% %s\n", raw, adcLoc, phanTram, coSang ? "SANG" : "TOI");
  }

  bool moi = tinhCoSang();
  if (moi == coSang) { tBatDauDoi = 0; return; }
  if (!tBatDauDoi) tBatDauDoi = millis();
  if (millis() - tBatDauDoi < 3000) return;       // phải giữ trạng thái mới 3 s (tránh bóng người đi qua)
  tBatDauDoi = 0;
  coSang = moi;
  suKienAnhSang();
  baoDoiAnhSang();
}

// ================= GỬI THINGSBOARD =================
bool guiMQTT(const char* topic, const String& p) {
  if (!mqtt.connected()) return false;
  bool ok = mqtt.publish(topic, p.c_str());
  if (!ok) Serial.println("!! Gui MQTT loi (" + String(p.length()) + " byte)");
  return ok;
}

// ---- Hang doi gui bu khi mat mang (toi da 16 su kien, giu trong RAM) ----
// 0 = entry, 1 = exit, 2 = alert
String pendQ[16];
uint8_t pendKind[16];
uint8_t pendN = 0;

void publishOrQueue(const char* topic, const String& payload) {
  if (mqtt.connected()) { guiMQTT(topic, payload); return; }
  if (pendN >= 16) return;
  pendKind[pendN] = (strcmp(topic, TOPIC_ENTRY) == 0) ? 0 : ((strcmp(topic, TOPIC_EXIT) == 0) ? 1 : 2);
  pendQ[pendN] = payload;
  pendN++;
  Serial.println("[OFFLINE] Da luu su kien cho gui bu (" + String(pendN) + "/16)");
}

void flushPendingQueue() {
  while (pendN > 0 && mqtt.connected()) {
    const char* tp = pendKind[0] == 0 ? TOPIC_ENTRY : (pendKind[0] == 1 ? TOPIC_EXIT : TOPIC_ALERT);
    guiMQTT(tp, pendQ[0]);
    for (uint8_t i = 1; i < pendN; i++) { pendQ[i - 1] = pendQ[i]; pendKind[i - 1] = pendKind[i]; }
    pendN--;
  }
}

// ---------------- Smart Campus: publish helpers ----------------
void publishRegister() {
  if (!mqtt.connected()) return;
  StaticJsonDocument<384> d;
  d["node_id"] = NODE_ID; d["name"] = NODE_NAME; d["role"] = "parking";
  d["firmware"] = FIRMWARE_VERSION; d["ip"] = WiFi.localIP().toString();
  d["mac"] = WiFi.macAddress();
  String p; serializeJson(d, p);
  guiMQTT(TOPIC_REGISTER, p);
  Serial.println("REGISTER -> campus/parking/register");
}

void publishHeartbeat() {
  if (!mqtt.connected()) return;
  StaticJsonDocument<384> d;
  d["node_id"] = NODE_ID; d["name"] = NODE_NAME; d["role"] = "parking";
  d["status"] = "online"; d["firmware"] = FIRMWARE_VERSION;
  d["ip"] = WiFi.localIP().toString(); d["mac"] = WiFi.macAddress();
  d["rssi"] = WiFi.RSSI();
  d["uptime"] = millis() / 1000UL; d["free_heap"] = ESP.getFreeHeap();
  d["timestamp"] = (uint32_t)time(nullptr);   // de backend tinh offline dung sau khi replay retained
  String p; serializeJson(d, p);
  mqtt.publish(TOPIC_STATUS, p.c_str(), true);
}

void publishAlert(const char* level, const char* code, const String& msg) {
  StaticJsonDocument<512> d;
  d["node_id"] = NODE_ID; d["level"] = level; d["code"] = code;
  d["message"] = msg; d["firmware"] = FIRMWARE_VERSION;
  d["ip"] = WiFi.localIP().toString(); d["mac"] = WiFi.macAddress();
  d["rssi"] = WiFi.RSSI(); d["uptime"] = millis() / 1000UL;
  String p; serializeJson(d, p);
  publishOrQueue(TOPIC_ALERT, p);
  Serial.print("[MQTT] alert -> "); Serial.println(msg);
}

// Ban tin VAO/RA gui backend (campus/parking/entry | exit) - dung field backend dang parse
void publishEntryExit(bool isEntry, const String& uid, const String& plate, const String& note) {
  StaticJsonDocument<640> d;
  d["node_id"] = NODE_ID;
  d["rfid_uid"] = uid;
  d["plate_number"] = plate;
  String evt = dinhDangGio("%Y-%m-%dT%H:%M:%S");
  if (evt.length()) d["event_time"] = evt;
  d["auth_result"] = "granted";
  d["match_type"] = "rfid_only";
  d["note"] = note;
  d["firmware"] = FIRMWARE_VERSION; d["ip"] = WiFi.localIP().toString();
  d["mac"] = WiFi.macAddress(); d["rssi"] = WiFi.RSSI();
  d["uptime"] = millis() / 1000UL; d["free_heap"] = ESP.getFreeHeap();
  String p; serializeJson(d, p);
  publishOrQueue(isEntry ? TOPIC_ENTRY : TOPIC_EXIT, p);
  Serial.printf("[MQTT] %s uid=%s plate=%s\n", isEntry ? "entry" : "exit", uid.c_str(), plate.c_str());
}

String choWeb(String s) { s.replace(String((char)255), "#"); return s; }   // ô đặc của LCD -> '#'

String buildTelemetry() {
  int n = soTrongBai();
  StaticJsonDocument<1024> d;
  d["occupied"] = n;  d["available"] = MAX_SLOTS - n;  d["totalSlots"] = MAX_SLOTS;  d["registeredCards"] = soXe;
  d["irVao"] = (int)(digitalRead(IR_VAO_PIN) == LOW);  d["irRa"] = (int)(digitalRead(IR_RA_PIN) == LOW);
  d["ledXanh"] = (int)(n < MAX_SLOTS);  d["ledDo"] = (int)(n >= MAX_SLOTS);  d["coi"] = (int)coiKeu;
  d["anhSang"] = pctHT;  d["coAnhSang"] = (int)coSang;  d["mucSang"] = mucSang(pctHT);
  d["denSan"] = (int)denBat;
  d["manHinh"] = manHinh + 1;
  d["lcd1"] = choWeb(lcdBuf[0]); d["lcd2"] = choWeb(lcdBuf[1]); d["lcd3"] = choWeb(lcdBuf[2]); d["lcd4"] = choWeb(lcdBuf[3]);
  String p; serializeJson(d, p);
  return p;
}

// Chi cap nhat fingerprint noi bo (loop so sanh thay doi) - khong publish ThingsBoard nua
void sendTelemetry() {
  lastPayload = buildTelemetry();
  lastSentAt = millis();
  // Phat trang thai man hinh LCD + anh sang LDR len web (retained) de web dong bo dung man that
  if (mqtt.connected()) mqtt.publish(TOPIC_LCD, lastPayload.c_str(), true);
}

void guiCauHinh() {                              // gui cau hinh hien tai len web (retained)
  if (!mqtt.connected()) return;
  StaticJsonDocument<256> d;
  d["node_id"] = NODE_ID;
  d["nguong_sang"] = ch.nguongSang;
  d["nguong_doi"] = ch.nguongDoi;
  d["tg_hien_sang"] = ch.tgHienSang;
  d["tg_giu_bai"] = ch.tgGiuBai;
  d["coi_dem"] = ch.coiDem;
  String p; serializeJson(d, p);
  mqtt.publish(TOPIC_CONFIG, p.c_str(), true);
}

void cho(unsigned long ms) { if (buildTelemetry() != lastPayload) sendTelemetry(); delay(ms); }   // nút bấm lúc này được ngắt giữ lại

bool imLang(int freq) { return !ch.coiDem && !coSang && freq > 1000; }   // đêm: chỉ còi lỗi (1000 Hz)

void beep(int freq, int ms) {                    // đèn "coi" trên dashboard sáng ít nhất 1 giây
  if (imLang(freq)) { delay(ms); return; }
  coiKeu = true; coiTatLuc = millis() + max(ms, 1000);
  sendTelemetry();
  tone(BUZZER, freq); delay(ms); noTone(BUZZER);
}

#define COI_NUT_HZ  2500                       // tiếng còi khi nhấn nút: tần số
#define COI_NUT_MS  80                         //                          thời gian kêu (ms)
void tic() {                                   // kêu "bíp" mỗi lần nhấn nút (đèn còi trên dashboard cũng sáng)
  if (imLang(COI_NUT_HZ)) return;
  coiKeu = true; coiTatLuc = millis() + 1000;
  tone(BUZZER, COI_NUT_HZ); delay(COI_NUT_MS); noTone(BUZZER);
}

// ================= MÀN HÌNH LCD =================
String thanhSang(int p, int w) {                 // thanh đo: ô đặc (mã 255 của HD44780) + dấu chấm
  String s;
  int n = (p * w + 50) / 100;
  for (int i = 0; i < w; i++) s += (i < n) ? (char)255 : '.';
  return s;
}

String giuaDong(const String& t) {               // căn giữa dòng 20 ký tự
  String s;
  for (int i = 0; i < (20 - (int)t.length()) / 2; i++) s += ' ';
  return s + t;
}

void taoNoiDung(String L[4]) {
  int n = soTrongBai();
  bool day = n >= MAX_SLOTS;
  bool coVao = digitalRead(IR_VAO_PIN) == LOW, coRa = digitalRead(IR_RA_PIN) == LOW;
  String tbStt = mqtt.connected() ? "[MQ:OK]" : "[MQ:--]", dongHo = dinhDangGio("%H:%M %d/%m");

  if (manHinh == MH_BAI_XE) {                                    // ---- BÃI XE ----
    L[0] = day ? String("TRANG THAI: BAI DAY!") : "TRONG: " + String(MAX_SLOTS - n) + " / " + String(MAX_SLOTS) + " XE";
    L[1] = "Dang gui: " + String(n) + " xe";                    // dòng 2-3 dành cho thông báo khi quẹt thẻ
    L[2] = "";
    if (coVao)      L[3] = "XE VAO: Moi quet the";
    else if (coRa)  L[3] = "XE RA : Moi quet the";
    else            L[3] = "Moi dua xe vao cong";
  } else if (manHinh == MH_ANH_SANG) {                           // ---- ÁNH SÁNG ----
    // ANH SANG: CO SANG
    // Muc do: SANG 4/5
    // Cuong do: 78% (+25)
    // ###############. ~350lx
    L[0] = coSang ? "ANH SANG: CO SANG" : "ANH SANG: TROI TOI";
    L[1] = "Muc do: " + mucSang(pctHT) + " " + String(soMucSang(pctHT)) + "/5";
    int d = pctHT - pctTruoc;
    L[2] = "Cuong do: " + String(pctHT) + "%";
    if (d >= 2)       L[2] += " (+" + String(d) + ")";
    else if (d <= -2) L[2] += " (" + String(d) + ")";
    String lx = " ~" + String(uocLux()) + "lx";
    L[3] = thanhSang(pctHT, 20 - lx.length()) + lx;
  } else {                                                       // ---- XIN CHÀO (mặc định) ----
    L[0] = giuaDong("XIN CHAO QUY KHACH");
    L[1] = giuaDong("BAI DO XE THONG MINH");
    L[2] = day ? giuaDong("BAI DA HET CHO") : giuaDong("Con trong: " + String(MAX_SLOTS - n) + "/" + String(MAX_SLOTS) + " cho");
    L[3] = dongHo.length() ? dongHo + "  " + tbStt : "Chua co gio " + tbStt;   // "14:05 20/12  [TB:OK]"
  }
}

void veLCD(bool force) {
  if (!force && millis() - lastVe < 200) return;
  lastVe = millis();
  if (millis() - lastVeHet > 2000) { force = true; lastVeHet = millis(); }   // 2s ghi lại toàn bộ, chống lỗi ký tự
  String L[4];
  taoNoiDung(L);
  for (int r = 0; r < 4; r++) {
    String s = L[r].substring(0, 20);
    while (s.length() < 20) s += ' ';
    if (force || s != lcdBuf[r]) lcdLine(r, s);
  }
}

// Chuyển màn hình; giuGiay > 0: sau ngần ấy giây tự về XIN CHÀO
void doiManHinh(int mh, int giuGiay) {
  mh = ((mh % SO_MH) + SO_MH) % SO_MH;
  hetHan = millis() + giuGiay * 1000UL;
  if (mh == manHinh) return;
  manHinh = mh;
  veLCD(true);
}

// Ánh sáng đổi rõ hoặc chuyển SÁNG/TỐI -> hiện màn ÁNH SÁNG (không chen ngang màn BÃI XE)
void baoDoiAnhSang() {
  if (manHinh == MH_BAI_XE || (long)(millis() - xemTayDen) < 0) { pctMoc = pctHT; return; }
  pctTruoc = pctMoc;
  pctMoc = pctHT;
  doiManHinh(MH_ANH_SANG, ch.tgHienSang);
}

// Hiện 2 dòng trên LCD (ở màn BÃI XE) + kêu còi + chờ, rồi xóa 2 dòng
void hien(const String& a, const String& b, int freq, int beepMs, int waitMs) {
  doiManHinh(MH_BAI_XE, ch.tgGiuBai);
  lcdLine(1, a); lcdLine(2, b);
  beep(freq, beepMs);
  if (waitMs) cho(waitMs);
  lcdLine(1, ""); lcdLine(2, "");
  hetHan = millis() + ch.tgGiuBai * 1000UL;          // xem xong thông báo còn giữ thêm tg_giu_bai giây
}

// ================= SỰ KIỆN / LỊCH SỬ =================
String chuoiLichSu() {
  if (!soLs) return "(Chưa có sự kiện)";
  String s;
  for (int i = 0; i < soLs; i++) s += (i ? "\n" : "") + String(i + 1) + ". " + lichSu[i];
  return s;
}

String chuoiDanhSachThe() {                      // kèm giờ vào / giờ ra từng xe
  if (!soXe) return "(chua co the nao)";
  String s;
  for (int i = 0; i < soXe; i++) {
    TheXe& x = xe[i];
    s += (i ? "\n" : "") + String(i + 1) + ". **" + x.bienSo + "** - " + x.uid + " | ";
    if (x.trongBai)                                         s += "TRONG BÃI – vào " + x.gioVao;
    else if (x.gioVao != GIO_TRONG || x.gioRa != GIO_TRONG) s += "Ngoài bãi – vào " + x.gioVao + ", ra " + x.gioRa;
    else                                                    s += "Chưa gửi xe";
  }
  return s;
}

String chuoiUidCho() { return uidCho.length() ? uidCho : String("(khong co)"); }

// (campus: khong con day man hinh/thu vien len ThingsBoard; giu ham rong cho cac lenh goi cu)
void guiHienThi(DynamicJsonDocument* extra) {
  (void)extra;
}

void themLichSu(const String& dong) {
  String t = dinhDangGio("%H:%M:%S %d/%m");
  for (int i = min(soLs, MAX_LS - 1); i > 0; i--) lichSu[i] = lichSu[i - 1];
  lichSu[0] = (t.length() ? t + String(" – ") : String("")) + dong;
  if (soLs < MAX_LS) soLs++;
}

void suKienAnhSang() {                           // giu nguyen kich ban LCD/lich su + them canh bao web
  String tb = coSang ? "Trời SÁNG trở lại – cường độ " : "Trời TỐI – cường độ ";
  tb += String(phanTram) + "%";
  themLichSu(tb);
  Serial.println("Su kien: " + tb);
  String msg = coSang ? "Trời SÁNG trở lại tại bãi xe - cường độ " : "Trời chuyển TỐI tại bãi xe - cường độ ";
  msg += String(phanTram) + "%";
  publishAlert("info", "PARKING_LIGHT", msg);
}

void guiDanhSachThe() {
  if (!mqtt.connected()) return;
  DynamicJsonDocument d(8192);
  d["node_id"] = NODE_ID;
  d["pending_uid"] = uidCho;
  d["max_cards"] = MAX_XE;
  JsonArray a = d.createNestedArray("cards");
  for (int i = 0; i < soXe; i++) {
    JsonObject o = a.createNestedObject();
    o["uid"] = xe[i].uid;
    o["plate"] = xe[i].bienSo;
    o["inside"] = xe[i].trongBai;
  }
  String p; serializeJson(d, p);
  mqtt.publish(TOPIC_CARDS, p.c_str(), true);
}

void guiAck(bool ok, const String& code, const String& msg) {
  if (!ackId.length()) return;
  StaticJsonDocument<512> d;
  d["node_id"] = NODE_ID;
  d["request_id"] = ackId;
  d["result"] = ok ? "SUCCESS" : "FAILED";
  d["code"] = code;
  d["message"] = msg;
  String p; serializeJson(d, p);
  guiMQTT(TOPIC_ACK, p);
  ackId = "";
}

void sendEvent(const char* name, const String& uid, const String& bs) {
  String ev = name, tb, gv = GIO_TRONG, gr = GIO_TRONG;
  int i = timThe(uid);
  if (i >= 0) { gv = xe[i].gioVao; gr = xe[i].gioRa; }

  if      (ev == "VAO")     tb = "Xe " + bs + " đã VÀO bãi lúc " + gv;
  else if (ev == "RA")      tb = "Xe " + bs + " đã RA khỏi bãi lúc " + gr + " (vào lúc " + gv + ") – gửi " + lastTGGui;
  else if (ev == "THE_LA")  tb = "Thẻ lạ " + uid + " – nhập biển số để đăng ký";
  else if (ev == "BAI_DAY") tb = "Bãi đầy – xe " + bs + " không thể vào";
  else if (ev == "DK_OK")   tb = "Đã đăng ký thẻ " + uid + " – biển số " + bs;
  else if (ev == "DK_LOI")  tb = uid.length() ? "Đăng ký lỗi: danh sách thẻ đã đầy" : "Chưa có thẻ cần đăng ký – hãy quẹt thẻ trước";
  else if (ev == "DK_SAI")  tb = "Biển số \"" + bs + "\" SAI cú pháp – nhập theo dạng xxx - xxxxx (VD: 51K - 12345)";
  else if (ev == "XOA_OK")  tb = "Đã xóa thẻ " + uid + (lastXoaBienSo.length() ? String(" (") + lastXoaBienSo + ")" : String(""));
  else if (ev == "XOA_LOI") tb = "Thẻ " + uid + " KHÔNG TỒN TẠI – không xóa được";
  else                      tb = ev + " " + uid;

  if (ev == "DK_SAI" || ev == "DK_LOI") xoaTbDK  = millis() + 4000;   // thông báo trong ô nhập tự mất sau 4s
  if (ev == "XOA_LOI")                  xoaTbXoa = millis() + 4000;

  themLichSu(tb);
  Serial.println("Su kien: " + tb);

  // ---- Smart Campus: day su kien len web theo hop dong backend ----
  if (ev == "VAO") {
    publishEntryExit(true, uid, bs, "Vào bãi lúc " + gv);
  } else if (ev == "RA") {
    publishEntryExit(false, uid, bs, "Ra khỏi bãi lúc " + gr + (lastTGGui.length() ? " - gửi " + lastTGGui : ""));
  } else if (ev == "THE_LA") {
    publishAlert("warning", "PARKING_UNKNOWN_CARD", "Thẻ lạ " + uid + " - chưa đăng ký trong hệ thống");
  } else if (ev == "BAI_DAY") {
    publishAlert("warning", "PARKING_FULL", "Bãi đã hết chỗ (" + String(MAX_SLOTS) + " xe)");
  }
  if (ev.startsWith("DK_") || ev.startsWith("XOA_")) guiAck(ev.endsWith("_OK"), ev, tb);
  guiDanhSachThe();
}

// ================= ĐĂNG KÝ / XÓA THẺ =================
bool xuLyDangKy(String uid, const String& raw) {
  uid = normUid(uid);
  String bs;
  if (!uid.length()) {
    hien("Chua co the can DK!", "", 1000, 800, 700);
    sendEvent("DK_LOI", "", raw);
    return false;
  }
  if (!chuanHoaBienSo(raw, bs)) {
    hien("Bien so sai cu phap", "Dung: 51K - 12345", 1000, 800, 1200);
    sendEvent("DK_SAI", uid, raw);                // giữ thẻ chờ để nhập lại
    return false;
  }
  int i = timThe(uid);
  if (i < 0) {
    if (soXe >= MAX_XE) { sendEvent("DK_LOI", uid, bs); return false; }
    i = soXe++;
    xe[i] = { uid, "", GIO_TRONG, GIO_TRONG, false, 0 };
  }
  xe[i].bienSo = bs;                              // thẻ đã có thì cập nhật biển số
  luuDuLieu();
  if (uid == uidCho) uidCho = "";
  hien("DK OK: " + bs, "UID: " + uid, 2000, 150, 1500);
  sendEvent("DK_OK", uid, bs);
  return true;
}

void xuLyXoa(String uid) {
  uid = normUid(uid);
  int i = timThe(uid);
  if (i < 0) {
    hien("Khong co the: " + uid, "", 1000, 800, 700);
    sendEvent("XOA_LOI", uid, "");
    return;
  }
  lastXoaBienSo = xe[i].bienSo;
  for (; i < soXe - 1; i++) xe[i] = xe[i + 1];
  soXe--;
  luuDuLieu();
  hien("DA XOA: " + lastXoaBienSo, "UID: " + uid, 1500, 150, 1500);
  sendEvent("XOA_OK", uid, "");
}

// ================= CẤU HÌNH TỪ THINGSBOARD =================
// Khóa nhận được: nguong_sang (5-95 %), nguong_doi (2-50 %), tg_hien_sang (1-60 s),
//                 tg_giu_bai (1-60 s), coi_dem (true/false), man_hinh (1-3)
bool apCauHinh(JsonVariant o) {
  bool doi = false;
  if (o.containsKey("nguong_sang"))  { ch.nguongSang = constrain(o["nguong_sang"].as<int>(), 5, 95); doi = true; }
  if (o.containsKey("nguong_doi"))   { ch.nguongDoi  = constrain(o["nguong_doi"].as<int>(), 2, 50);  doi = true; }
  if (o.containsKey("tg_hien_sang")) { ch.tgHienSang = constrain(o["tg_hien_sang"].as<int>(), 1, 60); doi = true; }
  if (o.containsKey("tg_giu_bai"))   { ch.tgGiuBai   = constrain(o["tg_giu_bai"].as<int>(), 1, 60);  doi = true; }
  if (o.containsKey("coi_dem"))      { ch.coiDem = o["coi_dem"].as<bool>(); doi = true; }
  if (o.containsKey("man_hinh"))     { int m = o["man_hinh"].as<int>(); if (m >= 1 && m <= SO_MH) doiManHinh(m - 1, TG_XEM_TAY); }
  if (doi) {
    luuCauHinh();
    guiCauHinh();
    Serial.printf("Cau hinh: nguong=%d%% doi=%d%% tgSang=%ds tgBai=%ds coiDem=%d\n",
                  ch.nguongSang, ch.nguongDoi, ch.tgHienSang, ch.tgGiuBai, ch.coiDem);
  }
  return doi;
}

// ================= NHẬN LỆNH TỪ THINGSBOARD =================
// Lấy shared attribute; bỏ qua giá trị ">>..." (thông báo do Rule chain ghi vào ô nhập)
bool layAttr(JsonVariant o, const char* key, String& out) {
  if (!o.containsKey(key)) return false;
  String v = o[key].as<String>(), t = v;
  t.trim();
  if (t.startsWith(">>")) return false;
  out = v;
  return true;
}

// Nhan lenh dieu khien tu web: {"cmd":"gate","state":"open|closed|deny"}
void onMqttMessage(char* topic, byte* payload, unsigned int len) {
  String t = topic, msg;
  for (unsigned int i = 0; i < len; i++) msg += (char)payload[i];
  Serial.println("MQTT <- " + t + " : " + msg);
  if (t != TOPIC_CONTROL) return;

  DynamicJsonDocument doc(768);
  if (deserializeJson(doc, msg)) return;
  String cmd = doc["cmd"] | "";
  cmd.toLowerCase();

  if (cmd == "register_card") {
    ackId = doc["request_id"] | "";
    String uid = doc["uid"] | "", plate = doc["plate"] | "";
    xuLyDangKy(uid.length() ? uid : uidCho, plate);
  } else if (cmd == "delete_card") {
    ackId = doc["request_id"] | "";
    String uid = normUid(doc["uid"] | "");
    int i = timThe(uid);
    if (i >= 0 && xe[i].trongBai) guiAck(false, "XOA_TRONG_BAI", "Xe dang trong bai, cho xe ra truoc");
    else xuLyXoa(uid);
  } else if (cmd == "screen") {
    if (doc["page"].is<int>()) {
      int pg = doc["page"].as<int>();
      if (pg >= 1 && pg <= SO_MH) xemManHinh(pg - 1);
    } else if (String(doc["page"] | "") == "next") {
      xemManHinh((manHinh + 1) % SO_MH);
    }
  } else if (cmd == "config") {
    apCauHinh(doc.as<JsonVariant>());
  } else if (cmd == "buzzer") {
    beep(2000, 300);
  } else if (cmd == "reboot") {
    ESP.restart();
  }
}

// ---- Helper cho espnow_link (master dieu khien qua ESP-NOW) ----
bool baiDayNow() { return soTrongBai() >= MAX_SLOTS; }
bool coVaoNow() { return digitalRead(IR_VAO_PIN) == LOW || digitalRead(IR_RA_PIN) == LOW; }

void espnow_apply_gate(bool open) {
  gateFlashOpen = open;
  gateFlashUntil = millis() + 3000;
  beep(open ? 2000 : 1000, open ? 150 : 300);
  Serial.printf("[ESPNOW] Barie %s\n", open ? "MO" : "DONG");
}

void espnow_apply_buzzer() {
  gateFlashOpen = false;
  gateFlashUntil = millis() + 3000;
  beep(1000, 500);
  Serial.println("[ESPNOW] Bao dong tai cho (coi + LED do)");
}

void reconnectMQTT() {
  static unsigned long choLai = 0;                // lần đầu thử ngay, lỗi thì 5 s rồi 15 s mới thử lại
  if (mqtt.connected() || millis() - lastReconnect < choLai) return;
  lastReconnect = millis();
  choLai = choLai ? 15000 : 5000;
  if (WiFi.status() != WL_CONNECTED) { Serial.println("Mat WiFi, ket noi lai..."); WiFi.reconnect(); return; }
  String clientId = String(NODE_ID) + "-" + String((uint32_t)ESP.getEfuseMac(), HEX);
  Serial.print("Ket noi EMQX... ");
  bool ok = strlen(MQTT_USER) > 0
                ? mqtt.connect(clientId.c_str(), MQTT_USER, MQTT_PASS)
                : mqtt.connect(clientId.c_str());
  if (ok) {
    Serial.println("OK");
    choLai = 0;
    mqtt.subscribe(TOPIC_CONTROL);
    publishRegister();
    publishHeartbeat();
    lastHbAt = millis();
    flushPendingQueue();                     // gửi bù sự kiện đã lưu khi mất mạng
    guiDanhSachThe();
    guiCauHinh();
  } else {
    Serial.println("Loi, state = " + String(mqtt.state()));   // -2: không tới server, 4/5: sai user/pass
  }
}

// ================= NÚT NHẤN =================
// Dùng NGẮT (interrupt): bấm lúc ESP32 đang bận (gửi MQTT, kêu còi, hiện thông báo) vẫn không bị mất,
// xử lý ngay khi rảnh. Chống dội: bỏ qua cạnh xuống trong 150 ms sau lần nhận trước,
// và cạnh xuống xảy ra < 50 ms sau khi vừa nhả (dội lúc nhả tay).
volatile bool coNhan = false;
volatile unsigned long tNhanISR = 0, tNhaISR = 0;

void ARDUINO_ISR_ATTR nutISR() {
  unsigned long t = millis();
  if (digitalRead(NUT_PIN) == HIGH) { tNhaISR = t; return; }
  if (t - tNhaISR > 50 && t - tNhanISR > 150) { tNhanISR = t; coNhan = true; }
}

// Mỗi lần nhấn: XIN CHÀO -> BÃI XE -> ÁNH SÁNG -> XIN CHÀO; giữ nguyên màn đó 30 s rồi tự về XIN CHÀO.
// Trong 30 s xem tay, màn ÁNH SÁNG không tự bật chen vào (tay che cảm biến lúc bấm nút).
void xemManHinh(int mh) {
  xemTayDen = millis() + TG_XEM_TAY * 1000UL;
  if (mh == MH_ANH_SANG) pctTruoc = pctMoc = pctHT;
  doiManHinh(mh, TG_XEM_TAY);
  tic();
}

void docNut() {
  if (!coNhan) return;
  coNhan = false;
  xemManHinh((manHinh + 1) % SO_MH);
}

// ================= QUẸT THẺ =================
void xuLyThe(const String& uid, bool coVao, bool coRa) {
  if (BAT_BUOC_CHE_IR && !coVao && !coRa) { hien("Chua co xe o cong!", "Dua xe vao cam bien", 1000, 800, 1200); return; }

  int i = timThe(uid);
  if (i < 0) {                                                  // thẻ lạ -> chờ đăng ký trên TB
    uidCho = uid;
    sendEvent("THE_LA", uid, "");
    hien("The la: " + uid, "Nhap bien so o Web", 1000, 1500, 1000);
    return;
  }
  TheXe& x = xe[i];

  if (x.trongBai) {                                             // ---- XE RA ----
    if (BAT_BUOC_CHE_IR && coVao) { hien("Loi: Xe dang o bai!", "", 1000, 2000, 0); return; }
    if (BAT_BUOC_CHE_IR && !coRa) { hien("Loi: Den cong RA!",   "", 1000, 2000, 0); return; }
    time_t now = time(nullptr);
    x.trongBai = false;
    x.gioRa = gioHienTai();
    lastTGGui = (gioHopLe(x.tVao) && now >= x.tVao) ? chuoiThoiGian(now - x.tVao) : String("khong ro");
    x.tVao = 0;
    luuDuLieu();
    Serial.println("Vao: " + x.gioVao + "  Ra: " + x.gioRa + "  TG: " + lastTGGui);
    sendEvent("RA", uid, x.bienSo);
    doiManHinh(MH_BAI_XE, ch.tgGiuBai);
    beep(2000, 100); delay(50);
    lcdLine(3, "TG gui: " + lastTGGui);                         // BYE: 51K - 12345
    hien("BYE: " + x.bienSo,                                    // V:08:30  R:10:45
         "V:" + x.gioVao.substring(0, 5) + "  R:" + x.gioRa.substring(0, 5),   // TG gui: 2h15p
         2000, 100, 3500);
  } else {                                                      // ---- XE VÀO ----
    if (BAT_BUOC_CHE_IR && coRa)      { hien("Loi: Xe chua vao!", "", 1000, 2000, 0); return; }
    if (soTrongBai() >= MAX_SLOTS)    { sendEvent("BAI_DAY", uid, x.bienSo); hien("LOI: Bai da day!", "", 1000, 2000, 0); return; }
    if (BAT_BUOC_CHE_IR && !coVao)    { hien("Loi: Den cong VAO!", "", 1000, 2000, 0); return; }
    x.trongBai = true;
    x.tVao = time(nullptr);
    x.gioVao = gioHienTai();
    x.gioRa = GIO_TRONG;
    luuDuLieu();
    sendEvent("VAO", uid, x.bienSo);
    hien("HELLO: " + x.bienSo, "Vao: " + x.gioVao, 2000, 150, 2500);
  }
}

// ================= SETUP / LOOP =================
void setup() {
  Serial.begin(9600);
  SPI.begin();
  mfrc522.PCD_Init();
  pinMode(IR_VAO_PIN, INPUT); pinMode(IR_RA_PIN, INPUT);
  pinMode(BUZZER, OUTPUT); pinMode(LED_DO, OUTPUT); pinMode(LED_XANH, OUTPUT);
  pinMode(LED_DEN, OUTPUT); digitalWrite(LED_DEN, LOW);   // G2: den san (mac dinh TAT)
  pinMode(NUT_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(NUT_PIN), nutISR, CHANGE);
  pinMode(LDR_DO_PIN, INPUT);
  analogReadResolution(12);
  analogSetPinAttenuation(LDR_AO_PIN, ADC_11db);                // đo được 0 – ~3,1 V

  docCauHinh();
  for (int i = 0; i < 20; i++) {                                 // lấy mẫu ánh sáng ban đầu
    int raw = analogRead(LDR_AO_PIN);
    adcLoc = adcLoc < 0 ? raw : adcLoc * 0.8 + raw * 0.2;
    delay(5);
  }
  phanTram = pctHT = tinhPhanTram(adcLoc);
  coSang = DUNG_LDR_DO ? digitalRead(LDR_DO_PIN) == DO_MUC_SANG : phanTram >= ch.nguongSang;
  denBat = phanTram < DEN_NGUONG;               // den san G2 theo nguong 50%
  digitalWrite(LED_DEN, denBat ? HIGH : LOW);

  delay(500);
  lcd.begin(20, 4); delay(50); lcd.begin(20, 4);   // khởi tạo 2 lần cho ổn định
  lcd.clear();
  lcdLine(0, "Ket noi WiFi...");

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  for (unsigned long t0 = millis(); WiFi.status() != WL_CONNECTED && millis() - t0 < 20000;) delay(500);
  Serial.println(WiFi.status() == WL_CONNECTED ? "WiFi OK: " + WiFi.localIP().toString() : String("Chua co WiFi"));

  setenv("TZ", TZ_VN, 1); tzset();
  lcdLine(0, "Dong bo gio VN...");
  dongBoGio(8000);
  docDuLieu();

  espClient.setInsecure();                        // EMQX Cloud TLS 8883
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onMqttMessage);
  mqtt.setBufferSize(6144);
  mqtt.setKeepAlive(15);
  mqtt.setSocketTimeout(3);
  espnow_link_init();                        // kênh dự phòng ESP-NOW

  lcdLine(0, "Campus MQTT Ready!");
  lcdLine(1, "IP: " + WiFi.localIP().toString());
  lcdLine(2, "Gio: " + gioHienTai());
  lcdLine(3, "Anh sang: " + String(pctHT) + "%");
  delay(2000);
  lcd.clear();
  for (int i = 0; i < 4; i++) lcdBuf[i] = "";
  pctTruoc = pctMoc = pctHT;
  doiManHinh(MH_CHAO, 0);
}

void loop() {
  docNut();                                        // đọc nút trước tiên cho nhạy
  reconnectMQTT();
  mqtt.loop();
  espnow_link_update();
  if (mqtt.connected()) flushPendingQueue();
  if (mqtt.connected() && millis() - lastHbAt >= HEARTBEAT_MS) {
    lastHbAt = millis();
    publishHeartbeat();
  }

  static unsigned long lastSync = 0;
  if (!daCoGio() && WiFi.status() == WL_CONNECTED && millis() - lastSync > 120000) { lastSync = millis(); dongBoGio(3000); }   // thử lại 2 phút/lần (hàm này chặn vài giây)

  if (xoaTbDK  && (long)(millis() - xoaTbDK)  >= 0) { xoaTbDK = 0;  /* campus: khong con o nhap TB */ }
  if (xoaTbXoa && (long)(millis() - xoaTbXoa) >= 0) { xoaTbXoa = 0; /* campus: khong con o nhap TB */ }
  if (coiKeu   && (long)(millis() - coiTatLuc) >= 0) coiKeu = false;

  docAnhSang();
  capNhatDen();                                    // G2: < 50% -> bat den, >= 50% -> tat den
  docNut();

  // 0.5s kiểm tra 1 lần: chỉ gửi khi có thay đổi, hoặc 30s gửi lại cho biết mạch còn sống
  if (millis() - lastReport > 500) {
    lastReport = millis();
    if (buildTelemetry() != lastPayload || millis() - lastSentAt > 30000) sendTelemetry();
  }

  bool coVao = digitalRead(IR_VAO_PIN) == LOW, coRa = digitalRead(IR_RA_PIN) == LOW;
  bool day = soTrongBai() >= MAX_SLOTS;
  if (gateFlashUntil && (long)(millis() - gateFlashUntil) < 0) {
    // web vua ra lenh barie -> uu tien hien thi LED theo lenh trong 3s
    digitalWrite(LED_XANH, gateFlashOpen);
    digitalWrite(LED_DO, !gateFlashOpen);
  } else {
    gateFlashUntil = 0;
    digitalWrite(LED_DO, day);
    digitalWrite(LED_XANH, !day);
  }

  // Kịch bản màn hình: xe ở cổng -> BÃI XE (giữ đến khi xe rời + tg_giu_bai giây);
  // hết thời gian hiển thị -> về XIN CHÀO. Màn ÁNH SÁNG do docAnhSang() bật khi ánh sáng đổi.
  if (coVao || coRa) doiManHinh(MH_BAI_XE, ch.tgGiuBai);
  else if (manHinh != MH_CHAO && (long)(millis() - hetHan) >= 0) doiManHinh(MH_CHAO, 0);
  veLCD(false);

  if (!mfrc522.PICC_IsNewCardPresent() || !mfrc522.PICC_ReadCardSerial()) return;
  String uid;
  for (byte i = 0; i < mfrc522.uid.size; i++) {
    if (mfrc522.uid.uidByte[i] < 0x10) uid += "0";
    uid += String(mfrc522.uid.uidByte[i], HEX);
  }
  uid = normUid(uid);
  Serial.println("Quet the: " + uid);
  xuLyThe(uid, coVao, coRa);
  mfrc522.PICC_HaltA();
  mfrc522.PCD_StopCrypto1();
}
