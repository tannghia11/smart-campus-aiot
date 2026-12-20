# Đấu dây Master Gateway (`master_01`)

Gateway là board **tối giản**: chỉ cần nguồn + WiFi, không có cảm biến/relay bắt buộc.
Mọi điều khiển đi qua sóng radio (MQTT khi online, ESP-NOW khi offline).

## Bảng nối chân tối thiểu

| Thành phần | Chân | Ghi chú |
|---|---:|---|
| ESP32 (S3 hoặc classic) | — | chỉ cần WiFi 2.4GHz |
| Nguồn USB 5V | 5V/VIN | ổn định, không reset khi WiFi phát sóng mạnh |

## Nối thêm (tùy chọn, giám sát tại chỗ)

| Thiết bị | Chân ESP32-S3 | Ghi chú |
|---|---:|---|
| LED báo chế độ (tùy chọn) | GPIO48 | sáng = đang OFFLINE (ESP-NOW); tắt = ONLINE. Trở 220–330Ω |
| Buzzer (tùy chọn) | GPIO47 | không dùng trong firmware hiện tại — để dành |
| Nút nhấn (tùy chọn) | GPIO40 | không dùng trong firmware hiện tại — để dành |

> Firmware gateway hiện **không điều khiển thiết bị công suất nào trực tiếp** —
> relay/bơm/quạt vẫn gắn ở các node. Nếu muốn gateway giữ luôn cục relay bơm
> dự phòng (trường hợp mất cả ESP-NOW tới garden), hãy cắm relay kênh 1 vào
> GPIO21 và báo lại để mở rộng firmware.

## Nạp code

- Board: **ESP32S3 Dev Module** (`esp32:esp32:esp32s3`) hoặc ESP32 classic.
- USB CDC On Boot = Enabled (board 1 cổng USB-C).
- Copy `config.local.h.example` → `config.local.h` **và khai `PEERS` (MAC các node)**
  — không khai thì chế độ offline chạy được nhưng không điều khiển node nào.

## Lưu ý

- **Cùng router với các node**: ESP-NOW dùng kênh WiFi của router — gateway và
  node phải cùng SSID mới thấy nhau khi offline.
- Gateway nên đặt **vị trí cao, giữa khu vườn/phòng** — tầm phủ ESP-NOW quyết định
  khoảng cách điều khiển được (trong nhà ~20–50m qua tường).
- `SHARED_MASTER` ở classroom phải **tắt** khi chạy gateway này (tránh 2 "master").
