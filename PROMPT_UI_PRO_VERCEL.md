# PROMPT — NÂNG CẤP GIAO DIỆN WEB `smartcampus-orpin-two.vercel.app` CHUYÊN NGHIỆP & ĐẸP HƠN

> Prompt chuẩn từng bước cho agent/đồng đội. Đưa **từng bước** (1 prompt/bước),
> làm đúng thứ tự, xong bước nào: tick nghiệm thu → cập nhật file `.md` của bước đó
> → `git commit` + `git push` (Vercel tự deploy) → ghi kết quả vào `docs/CHANGELOG.md`.
>
> **Bối cảnh**: web Next.js 15 (App Router) trong `smart_campus/`, Tailwind v4, TanStack
> Query, lucide-react, recharts. Hiện dùng **font Nunito + palette tối giản
> đen–trắng–kem** (đã làm 21/12/2026): nền kem `#F2ECDC`, card trắng `#FFFFFF`,
> chữ đen `#111111`, 2 sắc ấm `#4A4638`/`#8A8371`, **1 màu gạch `#8A2B1B`** cho
> cảnh báo; dark mode đã tắt; có hiệu ứng nhấn nút/icon (`icon-pop`, `select-pop`)
> trong `smart_campus/src/app/globals.css`.
>
> **Mục tiêu**: nâng web từ "tối giản ổn" lên **chuyên nghiệp, tinh tế, đáng tin cậy**:
> nhịp spacing/typography chuẩn, phân cấp thông tin rõ, trạng thái rỗng/loading/lỗi
> đẹp, bảng biểu và form gọn gàng, responsive không vỡ, accessibility tốt — **vẫn
> trong palette đen–trắng–kem, font Nunito, giữ nguyên mọi chức năng & hợp đồng API**.

---

## LUẬT BẤT BIẾN (áp dụng cho MỌI bước — không bao giờ vi phạm)

1. **Palette chỉ gồm**: kem `#F2ECDC`, kem nhạt `#FBF8F0`, trắng `#FFFFFF`, đen
   `#111111`, đen ấm `#4A4638`, xám ấm `#8A8371`, viền `rgba(17,17,17,.14)`, và duy
   nhất **màu gạch `#8A2B1B`** cho danger/alert. **Không** thêm xanh/tím/vàng/xanh lá,
   không gradient rực, không glow, không bóng đổ đậm (shadow tối đa
   `0 1px 2px rgba(17,17,17,.05)`).
2. **Font duy nhất: Nunito** (`/fonts/Nunito-VariableFont_wght.ttf`, weight 200–1000);
   số liệu dùng `font-variant-numeric: tabular-nums` hoặc mono hiện có cho bảng.
3. **Dark mode tiếp tục tắt** (`@custom-variant dark (...dark-never...)`) — không
   bật lại, không thêm toggle.
4. **Giữ hiệu ứng nhấn**: `:active scale(.95)` + `icon-pop` cho icon + `select-pop`
   cho tab/nav active. Có thể tinh chỉnh biên độ nhưng không xoá.
5. **Không đổi API / hợp đồng dữ liệu** (`/api/dashboard` 7 khối, WS events, auth…).
   Không thêm thư viện UI mới khi Tailwind + Radix hiện có làm được.
6. **Không phá chức năng hiện có**: đăng nhập, 9 module (Tổng quan, Parking, Pool,
   Garden, Classroom, Master & Thiết bị, Cảnh báo, Người dùng, Cấu hình), Trợ lý AI,
   tìm kiếm, phân quyền read-only.
7. **Xong bước nào**: `cd smart_campus && npx tsc --noEmit && npm run build` phải
   **xanh**, không sinh warning ESLint mới; cập nhật `docs/CHANGELOG.md` (+ file md
   liên quan của bước đó) rồi commit + push.
8. **Quy ước đặt tên file/tài liệu tiếng Việt có dấu trong .md**, nhưng comment code
   giữ phong cách hiện có (không dấu) cho đồng nhất.

---

## BƯỚC 0 — Audit hiện trạng (chỉ đọc, không sửa code)

```
Đọc và liệt kê ngắn gọn (bullet, kèm file:line):
1. Design tokens hiện có: smart_campus/src/app/globals.css (@theme, :root,
   @layer base, motion).
2. Danh sách component UI dùng chung: src/components/ui/*.tsx, shared/*.tsx,
   campus/shared.tsx — chỉ ra chỗ thiếu biến thể (variant/size/tone) hoặc class
   cứng lặp lại nhiều nơi (rounded-xl, text-slate-…).
3. 9 trang module: file nào, bố cục chính (PageHeader + grid + card + table?),
   chỗ nào còn chuỗi/hex lệch palette (grep '#[0-9A-Fa-f]{6}' ngoài palette,
   emoji màu, bg-slate-800…).
4. 3 vấn đề thẩm mỹ rõ nhất trên giao diện live (mở
   https://smartcampus-orpin-two.vercel.app bằng agent-browser, đăng nhập
   admin@campus.edu.vn / admin123, xem Tổng quan + Garden + Classroom):
   ví dụ: mật độ/ khoảng trắng, cấp bậc typography, card rỗng trống dài, chữ phụ
   nhạt khó đọc, bảng dày đặc.
KHÔNG sửa file nào ở bước này.
```

**Nghiệm thu:** báo cáo ≤ 25 dòng, có ít nhất 5 gạch đầu dòng actionable.

---

## BƯỚC 1 — Chuẩn hoá design system trong `globals.css`

```
Sửa smart_campus/src/app/globals.css (và bổ sung token nếu cần):
1. Thang typography rõ ràng: thêm utility class @layer components cho
   .page-title (28-30px/800), .page-desc (14px/muted), .section-title
   (12px uppercase tracking .08em/800), .metric-value (28-32px/800
   tabular-nums), .metric-label (11-12px uppercase/700 muted).
2. Thang spacing & radius: định nghĩa biến --r-card:16px, --r-ctl:10px,
   --r-chip:999px; dùng nhất quán (card bo 16, input/button bo 10).
3. Elevation: card = nền trắng + viền 1px rgba(17,17,17,.12) + đổ bóng nhẹ
   `0 1px 2px rgba(17,17,17,.04)`; hover card nhấc nhẹ viền đen .35.
4. Motion tokens: them bien `--dur-fast: 120ms; --dur: 160ms; --ease-pop: cubic-bezier(.34,1.56,.64,1)`;
   tôn trọng `@media (prefers-reduced-motion: reduce)` → tắt animation.
5. Focus state toàn cục: `:focus-visible { outline: 2px solid #111; outline-offset: 2px }`
   cho button/a/input; input/select/textarea focus: viền đen + ring
   rgba(17,17,17,.12) 3px — thay cho ring xanh mặc định của Tailwind.
6. Thanh cuộn mảnh màu kem-đậm (scrollbar) cho table-wrap/feed.
7. Selection màu đen chữ kem (đã có) — giữ.
```

**Nghiệm thu:** `tsc` + `build` xanh; trang login không đổi bố cục; chụp before/after trang
Tổng quan lưu vào `.freepi/ui-step1-before.png` / `...-after.png`.

---

## BƯỚC 2 — Nâng cấp bộ UI nguyên thuỷ (`src/components/ui/*`)

```
Rà và chuẩn hoá các component nguyên thuỷ (Tailwind + cva hiện có):
1. button.tsx: bổ sung size `lg` (h-11 px-5), giữ `sm/default/icon`; thêm
   variant `soft` (nền #FBF8F0, viền mặc định); trạng thái `loading` (spinner
   lucide Loader2 xoay) để nút không bị bấm 2 lần; `:active` scale đã có trong
   base — giữ, nhưng thêm `active:translate-y-[1px]` cho nút lớn.
2. input.tsx / select.tsx / textarea.tsx: thống nhất chiều cao 44px (h-11),
   padding 12px, placeholder màu #8A8371, lỗi (aria-invalid) viền #8A2B1B
   + text-error 12px bên dưới.
3. badge.tsx: giữ 7 tone nhưng tinh giản — tone đều là monochrome: ok/success =
   nền #111 chữ kem; danger = nền #8A2B1B chữ trắng; warn = viền #8A2B1B chữ
   #8A2B1B nền trắng; info/mute = viền + chữ mực; bo 999px; font 11px/700;
   có dot tròn 6px tuỳ chọn (prop `dot?: boolean`).
4. card.tsx: radius 16px, viền + bóng nhẹ theo token Bước 1; CardHeader có
   padding 20px 20px 12px; thêm prop `padding` cho CardContent mặc định 20px.
5. skeleton.tsx: shimmer kem→kem nhạt (không xám xanh), dùng tham chiếu
   chiều cao thật của nội dung.
6. Thêm `src/components/ui/tooltip.tsx` tối giản bằng CSS (title/hover card
   nền đen chữ kem, 12px) — dùng cho nút icon không nhãn.
```

**Nghiệm thu:** `grep -n "dark:" src/components/ui/*.tsx` không còn class `dark:` mới thêm;
tất cả button/input render thống nhất ở trang Đăng nhập & Cấu hình; build xanh.

---

## BƯỚC 3 — Layout khung: Sidebar + Header + AppShell

```
1. Sidebar (components/layout/Sidebar.tsx):
   - Mục đang active: nền đen chữ kem (giữ), thêm vạch dọc 3px bên trái và
     icon `scale(1.08)`; item hover nền #FBF8F0.
   - Nhóm mục theo nhãn nhỏ uppercase ("GIÁM SÁT" cho Tổng quan/…, "ĐIỀU KHIỂN",
     "HỆ THỐNG" cho Người dùng/Cấu hình) — thêm nhãn tĩnh, không đổi route.
   - Khoảng cách item 4px, bo 10px, cao 40px; logo "SC" giữ nền đen.
   - Trạng thái MQTT "MQTT Realtime Active" ở đáy: chuyển thành chip phẳng
     căn đúng lề, dot 8px nhấp nháy nhẹ (đã có), chữ 11px muted.
2. Header (components/layout/Header.tsx):
   - Thanh tìm kiếm: nền #FFFFFF, viền 1px, height 40px, icon Search màu muted,
     placeholder rõ hơn (#4A4638, opacity r .8), kết quả dropdown rộng theo ô
     tìm; thêm hint phím tắt "/" nhỏ trong ô.
   - Đồng hồ server + chuông cảnh báo + avatar chữ cái đầu (vòng tròn nền
     #111 chữ kem 32px), tên/email 2 dòng chuẩn; logout là icon button có tooltip.
3. AppShell: main padding đồng nhất (px 24 / py 28), max-width container
   (max-w-[1440px] mx-auto) để màn hình rộng không bị loãng.
```

**Nghiệm thu:** sidebar/header giống nhau trên mọi module; mobile (390px) mở menu
được, không tràn ngang; chụp 2 ảnh (desktop 1440 + mobile 390) vào `.freepi/ui-step3-*.png`.

---

## BƯỚC 4 — StatCard & thẻ KPI (trang Tổng quan)

```
Sửa SmartCampus StatCard trong src/components/campus/shared.tsx:
1. Bố cục: label uppercase 11px muted ở trên; giá trị lớn 30px/800 tabular-nums;
   subtitle 12px; icon trong ô vuông 36px bo 10 nền #FBF8F0 viền mặc định (không
   còn icon trần mã màu); "Chi tiết →" hiện rõ khi hover card (opacity 0→1,
   giữ hiển thị ở thiết bị cảm ứng).
2. Hover: card nhấc lên translateY(-2px) + viền đen 35%, transition --dur-fast.
   Active: scale(.97). Giữ press effect.
3. Thanh progress: cao 6px, rãnh #EFE8D8, fill đen (#111) hoặc gạch (#8A2B1B)
   khi >90%; có animation width 400ms ease-out khi dữ liệu đổi.
4. Trạng thái rỗng: value "—" thay vì 0 khi khối dữ liệu lỗi; subtitle vẫn có
   fallback.
5. Lưới 6 thẻ Tổng quan: `sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6` giữ
   nguyên; đảm bảo 6 thẻ đều nhau không lệch chiều cao ở 1440px.
```

**Nghiệm thu:** ảnh Tổng quan 1440px: 6 thẻ đều, không rớt chữ, hover/active mượt;
số liệu đúng (Garden hiện % đất, ESP32 x/y, cảnh báo…).

---

## BƯỚC 5 — Bảng, danh sách, form

```
Chuẩn hoá cho tất cả màn (Master & Thiết bị, Alerts, Users, Parking, Pool,
Settings):
1. Bảng: header dính nền #FBF8F0, chữ 11px uppercase/800 muted; hàng cao 44px,
   viền dưới nhạt; hover hàng nền #FBF8F0; số căn phải tabular-nums; cột trạng
   thái dùng Badge; bảng dài bọc trong khung bo 12px + scroll mảnh; thêm dòng
   "Tổng N mục" dưới bảng (đếm client-side).
2. Empty state: khung viền đứt kem-đậm, icon lucide 28px muted, tiêu đề 14px/700,
   mô tả 12px, có nút hành động khi hợp lý (vd "Tải lại").
3. Loading: Skeleton thay vì "Đang tải..." rời rạc — 3-4 dòng giống bố cục thật.
4. Toast/thông báo (shared/Feedback): nền trắng viền trái 3px (đen = ok, gạch =
   lỗi), chữ 13px; tự ẩn 4s; animation trượt nhẹ từ phải.
5. Form (Settings/Users): label 11px uppercase/700 muted, khoảng cách giữa các
   trường 16px, lỗi validate đỏ gạch hiển thị dưới field, nút chính nền đen.
```

**Nghiệm thu:** duyệt 2 module có bảng (Master & Thiết bị, Cảnh báo) — ảnh chụp
không có hàng lệch, không tràn ngang ở 390px; build xanh.

---

## BƯỚC 6 — Từng trang module (làm chung 1 prompt, sửa lần lượt từng file)

```
Với mỗi trang (Garden, Classroom, Parking, SwimmingPool, MasterControl,
AlertsClient, UsersClient, SettingsClient):
1. PageHeader thống nhất: title 26-28px/800, description 14px muted, badge
   read-only/status bên phải.
2. Card dùng SectionTitle pattern: tiêu đề 12px uppercase tracking muted + hành
   động bên phải; khoảng cách giữa các khối 16px (không 20-24 rời rạc).
3. Classroom: khung OLED đen giữ nguyên (nền #111 chữ kem) nhưng căn đều line-
   height 24px, tiêu đề mono 11px; card điều khiển thiết bị: nút toggle rõ
   trạng thái on (nền đen chữ kem), off (nền trắng viền).
4. Garden: thẻ cảm biến 4 ô (grid 2×2 trên mobile, 4 cột desktop), số 24px
   tabular-nums, icon đơn sắc trong ô vuông nền kem nhạt; khung LCD 16x2 mô
   phỏng: nền đen, chữ kem, font mono, letter-spacing .1em, có viền bo 12;
   biểu đồ recharts: grid #E6DFD0, axis #8A8371, tooltip nền trắng viền mặc
   định chữ đen, đường đất #111 đường nhiệt #8A2B1B (như đã đổi 21/12).
5. Trang Cảnh báo: thêm nhóm theo mức độ (Critical → Warning → Info) bằng tiêu
   đề nhóm; chip đếm ở đầu; mỗi mục alert: vạch màu trái 3px (gạch=critical),
   thời gian 11px mono, nút "Xác nhận" là nút outline nhỏ; nút "Xác nhận tất
   cả" nằm góc phải header, có confirm dialog.
6. Trang Trợ lý AI (AIAssistantPanel): bong bóng chat người dùng nền đen chữ
   kem bo 14px (góc dưới phải 4px), bot nền #FBF8F0 viền mặc định; ô nhập cao
   44px bo 12; nút gửi icon tròn 40px nền đen; khi `fallback: true` hiện chip
   nhỏ "Trả lời tạm — AI đang bận" màu muted + tooltip giải thích.
```

**Nghiệm thu:** mỗi trang chụp 1 ảnh 1440px; console không lỗi; không còn hex lệch
palette (`grep -rho "\[#[0-9A-Fa-f]\{6\}\]" src | sort -u` chỉ ra các mã trong palette).

---

## BƯỚC 7 — Responsive & accessibility pass

```
1. Kiểm 3 kích thước: 390px (điện thoại), 768px (tablet), 1440px (desktop) cho
   cả 9 module + login. Không có cuộn ngang (document.scrollWidth <= innerWidth).
2. Vùng bấm tối thiểu 40×40px cho nút icon.
3. aria-label cho nút chỉ có icon (menu, logout, gửi, làm mới); role/aria cho
   tab, tiêu đề h1-h2 hợp lý.
4. Contrast: chữ phụ không nhạt hơn #6B6455 trên nền kem/trắng; placeholder
   #8A8371 chấp nhận; chữ trắng chỉ trên nền #111/#8A2B1B.
5. prefers-reduced-motion: giảm animation (đã khai ở Bước 1) — kiểm bằng
   agent-browser set media reduced-motion không làm vỡ UI.
```

**Nghiệm thu:** checklist 3 kích thước × 9 module: không tràn ngang, không chữ cắt;
ưu tiên chụp 3 ảnh đại diện (Tổng quan mobile, Garden desktop, Classroom tablet).

---

## BƯỚC 8 — Kiểm thử, tài liệu, deploy

```
1. Trong smart_campus: `npx tsc --noEmit` và `npm run build` phải xanh, không
   warning mới.
2. Mở http://localhost:3000 (cần NEXT_PUBLIC_API_URL trỏ backend live; nếu CORS
   chặn localhost thì kiểm trực tiếp bản Vercel sau khi push) — đăng nhập
   admin@campus.edu.vn / admin123; đi hết 9 module; bấm thử: đổi mode bơm Garden,
   bật/tắt quạt Classroom, gửi 1 câu cho Trợ lý AI, mở/đóng modal.
3. `git add -A && git commit -m "style(web): nang cap giao dien chuyen nghiep
   (design system, KPI, bang, module, responsive)" && git push origin main`
   → chờ Vercel deploy (~60-90s) → mở bản live kiểm lại bằng agent-browser.
4. Cập nhật tài liệu:
   - docs/CHANGELOG.md: mục mới "Nang cap giao dien web Vercel" (liệt kê thay đổi).
   - PROGRESS.md: ghi trạng thái giao diện (nếu đáng).
   - docs/KICH_BAN_DEMO_MASTER_GARDEN.md: nếu có ảnh/ghi chú demo liên quan.
```

**Nghiệm thu cuối:** live Vercel hiển thị đúng bản mới; ảnh before/after lưu trong
`.freepi/`; CHANGELOG có mục mới; không có lỗi console trên 9 module.

---

## Gợi ý thẩm mỹ "chuyên nghiệp" (tiêu chí để tự chấm từng bước)

| Tiêu chí | Đạt khi |
|---|---|
| Phân cấp typography | Chỉ 5 cỡ chữ rõ ràng (30/24/16/14/12px), 3 độ đậm (400/600/800) |
| Nhịp spacing | Bội số 4px; nhóm nội dung dùng 12/16/24px; mục lục cách nhau 24-32px |
| Màu tối giản | 100% trong palette; màu gạch chỉ dùng cho danger/alert (diện tích nhỏ) |
| Mật độ | Màn 1440 hiển thị đủ nội dung chính không cần cuộn quá 1 màn |
| Chuyển động | Mọi tương tác có phản hồi 120-160ms; không ai chờ animation |
| Trạng thái | Đủ 4 trạng thái: bình thường / rỗng / đang tải / lỗi — đều "đẹp" |
| Chuyên nghiệp | Không icon emoji màu, không chữ không dấu kiểu "Nguoi dung" trên UI, không số "NaN/undefined", không nhãn kỹ thuật thô (vd "a0057f6f.ala...") ở nơi không cần |

---

*Liên quan: `docs/HUONG_DAN_VAN_HANH_GARDEN.md`, `docs/CHANGELOG.md`,
`docs/KICH_BAN_DEMO_MASTER_GARDEN.md`, `docs/VIEC_SAU_KHI_PUSH.md` (kiểm A1–A6 sau push).*
