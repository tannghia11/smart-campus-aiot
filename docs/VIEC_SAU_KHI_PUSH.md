# VIEC CAN HOI LAI / KIEM TRA SAU KHI PUSH

> Tao ngay 2026-12-17. Danh sach nay de mo lai sau moi lan push len `main`
> (Vercel + Render tu build). Danh dau `[x]` khi xong, sua neu can.

---

## A. Kiem tra ngay sau khi push

| # | Viec | Cach kiem tra | Dau hieu dat | Trang thai |
|---|---|---|---|---|
| A1 | Render build ban moi | `curl -s "https://smart-campus-aiot-4p8v.onrender.com/api/dashboard?timing=1"` | HTTP 200, co khoa `_timing_ms`, 6 khoi `status nodes parking pool classroom alerts` | [x] 20/12: HTTP 200, `_timing_ms` 6 khoi, tung khoi 0.66-0.85s |
| A2 | Vercel build ban moi | mo `https://smartcampus-orpin-two.vercel.app`, DevTools → Network | co request duy nhat `GET /api/dashboard` (thay vi 6 request cu) | [x] 20/12: dung 1 request `GET /api/dashboard` + 1 preflight OPTIONS |
| A3 | Workflow keep-alive chay | GitHub → Actions → `keep-alive` → `Run workflow` (workflow_dispatch) | job xanh, log `attempt 1 -> HTTP 200` | [x] 20/12: 15 run, run #15 success — **nhung run #13, #14 (19/12) failure**: can xem log Actions (nghi Render spin down qua 3 attempt) |
| A4 | Do lai do tre | bam vao 4-5 lan `curl -o /dev/null -w "%{time_total}\n" .../api/dashboard` | 0.4-1.6s (cache 2s xen ke), khong con 2.2-3s | [x] 20/12: 0.28 / 0.29 / 0.33 / 0.48 / 1.11s |
| A5 | Kiem tay UI | dang nhap admin → Tong quan, Classroom, Garden | 5 the hien so; bam nut dieu khien doi trang thai; khong loi console | [x] 20/12: 4 trang (Tong quan, Garden, Master & Thiet bi, Canh bao) — khong loi console, khong 5xx; garden node offline la van de du lieu, khong phai deploy |
| A6 | Ghi lai so do vao `PROGRESS.md` / bao cao | muc "Do tre" trong `PROGRESS.md` | so lieu khop voi A4 | [x] muc "Do tre (da sua 2026-12-17)" co so lieu, khop A4 |

Neu A3 that bai (400/404): dat bien `BACKEND_URL` cho workflow (Settings → Variables) neu backend doi URL.

---

## B. Viec can hoi lai / can ban quyet dinh

| # | Cau hoi | Option (goi y) | Anh huong neu chon | Trang thai |
|---|---|---|---|---|
| B1 | **Co tao lai Render o region `singapore` khong?** (cho gan TiDB) | (a) tao service moi + xoa service cu; (b) giu nguyen (Oregon) | Doi region = doi URL → phai sua `NEXT_PUBLIC_API_URL` (Vercel), `CORS_ORIGINS` (Render), `BACKEND_URL` (workflow). Moi query: ~0.5-0.8s → ~0.05-0.1s. Day la cach cai thien lon nhat con lai | [ ] |
| B2 | **Co tach heartbeat `master` khoi ESP classroom khong?** | (a) backend tu publish `campus/system/status` retained moi 10-15s; (b) bo dong `master` khoi danh sach node, dung `/api/health`; (c) doi ten thanh `classroom_a101 (master heartbeat)` | Hien rut dien phong A101 la Dashboard bao master offline du backend van song. Chon (a) la dung nhat; chon (b) de nhat (chi sua frontend) | [ ] |
| B3 | **Board nao duoc dat `SHARED_MASTER 1`?** | classroom (dang chay) la duy nhat hay doi sang board khac | Neu 2 board cung bat → 2 nguon heartbeat `master` danh nhau, `last_seen` nhay loan | [ ] |
| B4 | **Co bo sung firmware `parking-01` / `pool-01` vao repo khong?** | (a) lay source tu nhom phan cung; (b) viet moi theo hop dong 19 topic | Thieu source → khong tai lap/nap lai duoc 2 node, khong dam bao dung payload ma web dang doc | [ ] |
| B5 | **`delivered` co can doi thanh "cho ACK" khong?** | (a) giu nguyen (broker nhan la bao thanh cong); (b) API tra `sent`, UI chi bao thanh cong khi co ACK (nhu voice) | Hien ESP tat van co the `delivered: true` → nguoi dung tuong da dieu khien duoc | [ ] |
| B6 | **Co lam gateway ESP-NOW (muc 4 `KIEN_TRUC_KET_NOI.md`) khong?** | lam / khong | Chi lam sau vi #B4. Phai them code ESP-NOW cho moi node, khai MAC, dong bo channel | [ ] |
| B7 | **Bo sung anh + so do vao `docs/BAO_CAO.md`** | can chup hinh luc pham, cua mo khoa, dashboard | Con trong trong bao cao (muc 4 `PROGRESS.md`) | [ ] |
| B8 | **Co doi mat khau mac dinh khong?** | admin `admin@campus.edu.vn` / `admin123`, `AUTH_JWT_SECRET`, mat khau EMQX `campus-master` | Dang de mac dinh → ai biet URL cung dang nhap duoc | [ ] |

---

## C. Cau hinh can ra lai khi chay that

- [ ] Render env: `AUTH_JWT_SECRET` (chuoi dai ngau nhien), `CORS_ORIGINS` dung domain Vercel, `GEMINI_API_KEY` roi.
- [ ] Vercel env: `NEXT_PUBLIC_API_URL` tro dung URL backend hien tai.
- [ ] EMQX: doi/rot mat khau `campus-master`; dan CA cua EMQX vao `MQTT_ROOT_CA` cac board (thay `setInsecure()`).
- [ ] DB: mat khau TiDB moi, `DB_SSL=true`, `DB_PORT=4000`.
- [ ] Neu xoa node: xoa retained message tren broker (`mosquitto_pub ... -r -n`) de khong hien online cu.

---

## D. Nhat ky

| Ngay | Push (commit) | Ket qua | Ghi chu |
|---|---|---|---|
| 2026-12-17 | `af95a18` perf: gop query + `/api/dashboard` | Render + Vercel deploy OK; Dashboard 6 request → 1; status 1.8s → 0.6-0.9s | da do tren prod |
| 2026-12-17 | `bf4087b` warm_pool + cache 2s | Deploy OK; dashboard 0.4-1.6s | warm_pool lam luc khoi dong |
| 2026-12-17 | `99aa889` classroom JOIN 1 query | Deploy OK; classroom block 1.29s → 0.65s | - |
| 2026-12-17 | (tai lieu) KIEN_TRUC_HE_THONG + KIEN_TRUC_KET_NOI + VIEC_SAU_KHI_PUSH | deploy khong doi code | - |
| 2026-12-20 | kiem tra lai A1-A6 cho push `43c0437` | A1 A2 A4 A5 A6 DAT; A3 dat nhung run #13/#14 (19/12) failure - can xem log Actions | do tren prod, khong push code moi (26 file local chua commit: garden v1.2.x + master_01 + ESP-NOW) |
