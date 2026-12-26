'use client';

import { RefreshCw, Workflow } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  ModuleError,
  ModuleLoading,
  ReadOnlyBadge,
  formatValue,
  useCampusQuery,
} from '@/components/campus/shared';
import { api, toErrorMessage } from '@/lib/api';
import { AutomationFlow } from '@/components/viz/Panels';
import { Sticker } from '@/components/shared/Sticker';
import { TelemetryOverview } from '@/components/campus/TelemetryOverview';
import type { CampusSettings, GardenSummary, ParkingSummary } from '@/types/campus';

interface RulesData {
  settings: CampusSettings;
  garden: GardenSummary;
  parking: ParkingSummary;
}

function RuleCard({
  name,
  device,
  active,
  condition,
  action,
  note,
  thresholds,
}: {
  name: string;
  device: string;
  active?: boolean;
  condition: string[];
  action: string;
  note?: string;
  thresholds: string[];
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-2.5">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Workflow className="h-4 w-4 text-[#0F6E6E]" />
            {name}
          </CardTitle>
          <p className="mt-1 text-[11.5px] font-semibold text-[#6B6455]">Thiết bị: {device}</p>
        </div>
        <Badge tone={active ? 'green' : 'slate'} dot>
          {active === undefined ? 'Đang cấu hình' : active ? 'Đang bật' : 'Đang tắt'}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-2.5 text-sm">
        <div className="rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-3">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#6B6455]">IF</p>
          <ul className="mt-1 space-y-1">
            {condition.map((c) => (
              <li key={c} className="flex items-start gap-2 font-semibold text-[#111111]">
                <span className="mt-0.5 text-[#0F6E6E]">•</span>
                {c}
              </li>
            ))}
          </ul>
          <p className="mt-2.5 text-[11px] font-extrabold uppercase tracking-wide text-[#6B6455]">THEN</p>
          <p className="mt-1 font-extrabold text-[#111111]">{action}</p>
        </div>
        <div className="space-y-1 text-[12px] text-[#4A4638]">
          {thresholds.map((t) => (
            <p key={t}>{t}</p>
          ))}
        </div>
        {note && <p className="text-[11px] text-[#6B6455]">{note}</p>}
      </CardContent>
    </Card>
  );
}

export function AutomationRulesClient() {
  const query = useCampusQuery<RulesData>(['rules'], async () => {
    const [settings, garden, parking] = await Promise.all([
      api.get<CampusSettings>('/api/settings'),
      api.get<GardenSummary>('/api/garden/summary'),
      api.get<ParkingSummary>('/api/parking/summary'),
    ]);
    return { settings, garden, parking };
  });

  if (query.isPending) return <ModuleLoading title="Automation Rules" />;
  if (query.isError || !query.data) {
    return <ModuleError message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  const { settings, garden, parking } = query.data;
  const p02 = parking.parking02 ?? null;
  const zone = garden.zones[0];
  const gardenMode = zone?.mode ?? 'auto';
  const pumpState = zone?.pump_state ?? 'off';

  return (
    <>
      <PageHeader
        title="Automation Rules"
        description="Minh hoạ trực quan các quy tắc tự động hoá đang được backend và firmware thực thi. Chỉ xem — không tạo hay sửa rule."
        action={
          <>
            <ReadOnlyBadge />
            <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
              <RefreshCw className="h-4 w-4" />
              Làm mới
            </Button>
          </>
        }
      />

      <div className="mb-2.5 rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#F2ECDC] px-4 py-3 text-[12.5px] font-semibold text-[#4A4638]">
        Ngưỡng hiển thị lấy trực tiếp từ <code>Cấu hình Hệ thống</code> (/api/settings). Hành động thực tế do
        backend (<code>rules.py</code>) và firmware ESP32 quyết định; giao diện không can thiệp logic điều khiển, an
        toàn vẫn ưu tiên ở firmware.
      </div>

      <Card className="mb-2.5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sticker name="gear" size={20} />
            Rule Flow tổng quát
          </CardTitle>
        </CardHeader>
        <CardContent>
          <AutomationFlow
            steps={[
              { label: 'INPUT', detail: 'Telemetry cảm biến', state: 'done' },
              { label: 'CONDITION', detail: 'Ngưỡng / thời gian', state: 'done' },
              { label: 'DECISION', detail: 'Backend rule / firmware', state: 'active' },
              { label: 'ACTION', detail: 'Bơm · Quạt · Barie · Còi', state: 'idle' },
              { label: 'DEVICE STATUS', detail: 'Cập nhật trạng thái thật', state: 'idle' },
            ]}
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-2.5 xl:grid-cols-2">
        <RuleCard
          name="Tưới tự động Smart Garden"
          device="garden-01"
          active={gardenMode === 'auto'}
          condition={[
            `Độ ẩm đất < ${formatValue(settings.garden_soil_min)}%`,
            `Mức nước > ${formatValue(settings.garden_water_low)}%`,
            `Bơm đang ${pumpState === 'on' ? 'bật' : 'tắt'} · chế độ ${gardenMode === 'auto' ? 'Tự động' : 'Thủ công'}`,
          ]}
          action={`Bật bơm tối đa ${formatValue(settings.garden_pump_max_seconds)} giây`}
          thresholds={[
            `Dừng khi độ ẩm đất ≥ ${formatValue(settings.garden_soil_max)}%`,
            `Cooldown giữa 2 lần tưới: ${formatValue(settings.garden_pump_cooldown)} giây`,
            `Chế độ hiện tại: ${gardenMode}`,
          ]}
          note="Nếu mực nước ≤ ngưỡng thấp, firmware từ chối bật bơm (an toàn cứng)."
        />

        <RuleCard
          name="An toàn mực nước thấp (Garden)"
          device="garden-01"
          active={gardenMode === 'auto'}
          condition={[
            `Mức nước ≤ ${formatValue(settings.garden_water_low)}%`,
            'Bơm đang chạy',
          ]}
          action="Dừng bơm ngay + tạo cảnh báo GARDEN_LOW_WATER"
          thresholds={[
            `Ngưỡng cảnh báo mực nước cao: ${formatValue(settings.garden_water_high)}%`,
            'Thực thi trong firmware và backend rule',
          ]}
        />

        <RuleCard
          name="Quạt làm mát Smart Garden"
          device="garden-01"
          condition={[
            `Nhiệt độ ≥ ${formatValue(settings.garden_temp_high)}°C`,
            'hoặc độ ẩm không khí vượt ngưỡng cảnh báo',
          ]}
          action="Bật quạt (có hysteresis chống bật/tắt liên tục)"
          thresholds={['Ngưỡng nhiệt độ lấy từ Cấu hình Hệ thống', 'Chế độ thủ công có thể ghi đè thời hạn']}
        />

        <RuleCard
          name="Cảnh báo bãi xe gần đầy"
          device="parking-01"
          condition={[
            `Tỷ lệ chỗ đã dùng ≥ ${formatValue(settings.parking_warn_occupancy_pct)}%`,
            'Xe vào bãi thành công',
          ]}
          action="Tạo cảnh báo PARKING_NEARLY_FULL (warning)"
          thresholds={[
            `Hiện tại: ${formatValue(parking.occupancy_pct ?? 0, 1)}% (${parking.inside_now}/${parking.capacity} chỗ)`,
            'Chống trùng cảnh báo theo cửa sổ thời gian',
          ]}
        />

        <RuleCard
          name="Cảnh báo cháy & khí (Parking-02)"
          device="parking-02"
          active={p02 ? Boolean(p02.alarm) : undefined}
          condition={[
            'Cảm biến lửa phát hiện lửa',
            `Khí gas MQ-2 ≥ ngưỡng ${formatValue(p02?.gas_threshold ?? 600)}`,
            `Hiện tại: nhiệt độ ${p02?.temp == null ? 'N/A' : `${formatValue(p02.temp, 1)}°C`} · độ ẩm ${p02?.hum == null ? 'N/A' : `${formatValue(p02.hum, 1)}%`} · gas ${p02?.gas == null ? 'N/A' : formatValue(p02.gas)}`,
          ]}
          action="Bật LED đỏ + còi cảnh báo, tạo cảnh báo hỏa hoạn / khí gas"
          thresholds={[
            `Trạng thái cảnh báo: ${p02 ? (p02.alarm ? 'ĐANG CẢNH BÁO' : 'AN TOÀN') : 'Chưa có dữ liệu'}`,
            'Ngưỡng gas lấy từ telemetry parking-02; an toàn ưu tiên ở firmware',
          ]}
        />

        <RuleCard
          name="Sức khoẻ thiết bị (Node offline)"
          device="Tất cả node"
          condition={['Không có heartbeat trong ngưỡng NODE_OFFLINE_SECONDS', 'Node đang online trước đó']}
          action="Chuyển node sang Ngoại tuyến + tạo cảnh báo SYSTEM_NODE_OFFLINE"
          thresholds={[
            'Tự động xác nhận (ack) cảnh báo offline khi node online trở lại',
            'Ngưỡng offline theo cấu hình backend (mặc định 90 giây)',
          ]}
        />

        <RuleCard
          name="Điều kiện vào hồ bơi"
          device="pool-01"
          condition={[
            `Hồ nhỏ: chiều cao ≥ ${formatValue(settings.pool_small_min_cm)} cm`,
            `Hồ lớn: chiều cao ≥ ${formatValue(settings.pool_large_min_cm)} cm`,
          ]}
          action="Mở cổng hồ (servo MG90S) + ghi nhận lượt vào hồ"
          thresholds={['Ngưỡng lấy từ Cấu hình Hệ thống', 'Từ chối nếu dưới ngưỡng (denied_height)']}
        />
      </div>

      <div className="mt-2.5 space-y-2.5">
        <div>
          <h2 className="section-title">Telemetry 5 module — biểu đồ đường &amp; bảng ghi</h2>
          <p className="mt-1 text-[11.5px] font-semibold text-[#6B6455]">
            Dữ liệu cảm biến của các node đang chạy luật, cập nhật từ API và WebSocket hiện có.
          </p>
        </div>
        <TelemetryOverview />
      </div>
    </>
  );
}
