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
