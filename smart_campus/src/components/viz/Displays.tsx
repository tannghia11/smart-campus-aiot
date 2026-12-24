'use client';

/**
 * LCD 16x2 / 20x4 panel — mo phong man hinh LCD ky tu co den nen.
 * Chi hien thi noi dung text frontend dang nhan (khong tao luong gui xuong thiet bi).
 */
export function LcdPanel({
  line1,
  line2,
  title = 'LCD 16x2',
  footnote,
}: {
  line1: string;
  line2: string;
  title?: string;
  footnote?: string;
}) {
  const rows = [line1, line2];
  return (
    <div>
      <div className="relative overflow-hidden rounded-[12px] border-2 border-[#1E2A1C] bg-gradient-to-b from-[#B7C77A] to-[#9FB365] p-3 shadow-inner">
        {/* vach ketimuong phan */}
        <div aria-hidden className="lcd-scan absolute inset-0" />
        <div className="relative flex items-center justify-between pb-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[#2F3A22]">
          <span>{title}</span>
          <span>ONLINE</span>
        </div>
        <div className="relative mt-1 space-y-1 rounded-[6px] bg-[#A8BC6C]/70 p-2 font-mono text-[15px] font-bold leading-6 tracking-[0.16em] text-[#1F2A16]">
          {rows.map((r, i) => (
            <div key={i} className="whitespace-pre">
              {(r || ' '.repeat(16)).padEnd(16, ' ').slice(0, 16)}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-2 text-[10.5px] text-[#6B6455]">
        {footnote ?? 'Bản sao nội dung LCD node đang hiển thị — cập nhật từ telemetry, không ghi đè lên thiết bị.'}
      </p>
    </div>
  );
}

/**
 * LCD 20x4 (parking-01) — man hinh ky tu 20 cot x 4 dong.
 * Preview tu du lieu frontend dang nhan (chua co API noi dung LCD thuc te).
 */
export function Lcd20x4Panel({
  title = 'LCD 20×4 · parking-01',
  lines,
  footnote,
}: {
  title?: string;
  lines: string[];
  footnote?: string;
}) {
  const rows = [0, 1, 2, 3].map((i) => (lines[i] ?? '').padEnd(20, ' ').slice(0, 20));
  return (
    <div>
      <div className="relative overflow-hidden rounded-[12px] border-2 border-[#1E2A1C] bg-gradient-to-b from-[#B7C77A] to-[#9FB365] p-3 shadow-inner">
        <div aria-hidden className="lcd-scan absolute inset-0" />
        <div className="relative flex items-center justify-between pb-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[#2F3A22]">
          <span>{title}</span>
          <span>20×4</span>
        </div>
        <div className="relative mt-1 space-y-1 rounded-[6px] bg-[#A8BC6C]/70 p-2 font-mono text-[14px] font-bold leading-6 tracking-[0.12em] text-[#1F2A16]">
          {rows.map((r, i) => (
            <div key={i} className="whitespace-pre overflow-hidden">
              {r}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-2 text-[10.5px] text-[#6B6455]">
        {footnote ?? 'Preview từ dữ liệu API hiện có — firmware parking-01 hiển thị 3 màn luân phiên trên LCD 20×4.'}
      </p>
    </div>
  );
}

/**
 * TFT ILI9341 320x240 (parking-02) — mo phong man hinh do chay/khí.
 */
export function TftPanel({
  title = 'TFT ILI9341 · parking-02',
  alarm,
  unknown,
  heading,
  message,
  updatedAt,
  nodeOnline,
}: {
  title?: string;
  alarm: boolean;
  unknown?: boolean;
  heading: string;
  message?: string | null;
  updatedAt?: string | null;
  nodeOnline?: boolean;
}) {
  const bg = unknown ? '#1F2A16' : alarm ? '#7A1E12' : '#0D4A2F';
  const accent = unknown ? '#B7791F' : alarm ? '#FFD86B' : '#7BE8A8';
  return (
    <div>
      <div className="overflow-hidden rounded-[12px] border-2 border-[#15171A] bg-[#0B0D10] p-2 shadow-inner">
        <div className="rounded-[8px] p-3 font-mono transition-colors" style={{ backgroundColor: bg, color: '#F2ECDC' }}>
          <div className="flex items-center justify-between border-b border-white/20 pb-1 text-[10px] font-bold uppercase tracking-widest">
            <span>{title}</span>
            <span style={{ color: accent }}>{nodeOnline === false ? 'NODE OFFLINE' : '320×240'}</span>
          </div>
          <p className="mt-3 text-[20px] font-extrabold leading-tight" style={{ color: accent }}>
            {heading}
          </p>
          {message && <p className="mt-1.5 line-clamp-2 text-[11.5px] font-semibold text-white/85">{message}</p>}
          <div className="mt-3 flex items-center justify-between text-[10px] font-bold uppercase tracking-wide text-white/65">
            <span>{updatedAt ? `Cập nhật: ${updatedAt}` : 'Chưa có bản ghi'}</span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accent }} />
              {alarm ? 'ALARM' : unknown ? 'NO DATA' : 'SAFE'}
            </span>
          </div>
        </div>
      </div>
      <p className="mt-2 text-[10.5px] text-[#6B6455]">
        Preview từ trạng thái cảnh báo API hiện có — không phải nội dung TFT đọc trực tiếp từ parking-02.
      </p>
    </div>
  );
}
