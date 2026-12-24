'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { LogOut, RotateCcw, Settings as SettingsIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ErrorBanner, SuccessBanner } from '@/components/shared/Feedback';
import { PageHeader } from '@/components/shared/PageHeader';
import { ModuleError, ModuleLoading, ReadOnlyBadge, useCampusQuery } from '@/components/campus/shared';
import { api, toErrorMessage } from '@/lib/api';
import { Sticker } from '@/components/shared/Sticker';
import { useAuth } from '@/providers/AuthProvider';
import type { CampusSettings } from '@/types/campus';

const DEFAULTS: CampusSettings = {
  pool_small_min_cm: 120,
  pool_large_min_cm: 160,
  garden_soil_min: 30,
  garden_soil_max: 60,
  garden_water_low: 25,
  garden_water_high: 85,
  garden_temp_high: 38,
  garden_pump_max_seconds: 60,
  garden_pump_cooldown: 300,
  parking_warn_occupancy_pct: 90,
};

interface FieldDef {
  key: keyof CampusSettings;
  label: string;
  unit: string;
  hint?: string;
}

const GROUPS: Array<{ title: string; fields: FieldDef[] }> = [
  {
    title: 'Hồ bơi',
    fields: [
      { key: 'pool_small_min_cm', label: 'Chiều cao tối thiểu hồ nhỏ', unit: 'cm' },
      { key: 'pool_large_min_cm', label: 'Chiều cao tối thiểu hồ lớn', unit: 'cm' },
    ],
  },
  {
    title: 'Vườn thông minh — tưới tự động',
    fields: [
      { key: 'garden_soil_min', label: 'Độ ẩm đất bắt đầu tưới', unit: '%' },
      { key: 'garden_soil_max', label: 'Độ ẩm đất dừng tưới', unit: '%' },
      { key: 'garden_pump_max_seconds', label: 'Thời gian bơm mỗi lần', unit: 'giây' },
      { key: 'garden_pump_cooldown', label: 'Thời gian nghỉ giữa 2 lần tưới', unit: 'giây' },
    ],
  },
  {
    title: 'Vườn thông minh — cảnh báo',
    fields: [
      { key: 'garden_water_low', label: 'Mực nước thấp (ngắt bơm)', unit: '%' },
      { key: 'garden_water_high', label: 'Mực nước cao (nguy cơ tràn)', unit: '%' },
      { key: 'garden_temp_high', label: 'Nhiệt độ cao cần cảnh báo', unit: '°C' },
    ],
  },
  {
    title: 'Bãi xe',
    fields: [
      { key: 'parking_warn_occupancy_pct', label: 'Ngưỡng cảnh báo sắp đầy', unit: '%' },
    ],
  },
];

export function SettingsClient() {
  const queryClient = useQueryClient();
  const { user, canControl, logout } = useAuth();
  const [form, setForm] = useState<CampusSettings>(DEFAULTS);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const query = useCampusQuery<CampusSettings>(['settings'], '/api/settings');

  useEffect(() => {
    if (query.data) setForm({ ...DEFAULTS, ...query.data });
  }, [query.data]);

  const handleSave = async () => {
    setBusy(true);
    setSuccess(null);
    setError(null);
    try {
      await api.put('/api/settings', form);
      setSuccess('Cấu hình ngưỡng đã được lưu.');
      void queryClient.invalidateQueries({ queryKey: ['campus'] });
    } catch (cause) {
      setError(toErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  if (query.isPending) return <ModuleLoading title="Cấu hình Hệ thống" />;
  if (query.isError || !query.data) {
    return <ModuleError message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  return (
    <>
      <PageHeader
        title="Cấu hình Hệ thống"
        description="Ngưỡng hồ bơi, tưới vườn, cảnh báo môi trường, bãi xe và thông tin tài khoản."
        action={<ReadOnlyBadge />}
      />
      <SuccessBanner message={success} />
      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-3">
        <div className="space-y-2.5 lg:col-span-2">
          {GROUPS.map((group) => (
            <Card key={group.title}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sticker name="gear" size={20} />
                  {group.title}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {group.fields.map((field) => (
                    <div key={field.key} className="space-y-1.5">
                      <Label htmlFor={field.key}>
                        {field.label} <span className="font-semibold text-[#6B6455]">({field.unit})</span>
                      </Label>
                      <Input
                        id={field.key}
                        type="number"
                        inputMode="decimal"
                        disabled={!canControl}
                        value={form[field.key]}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, [field.key]: Number(event.target.value) }))
                        }
                      />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}

          <div className="flex flex-wrap items-center gap-2">
            <Button disabled={!canControl || busy} onClick={() => void handleSave()}>
              <Sticker name="shield" size={16} />
              Lưu cấu hình
            </Button>
            <Button
              variant="outline"
              disabled={!canControl || busy}
              onClick={() => {
                setForm({ ...DEFAULTS });
                setSuccess(null);
                setError(null);
              }}
            >
              <RotateCcw className="h-4 w-4" />
              Khôi phục mặc định
            </Button>
            <span className="text-xs font-semibold text-[#6B6455]">
              Thay đổi có hiệu lực ngay cho rules engine (không cần khởi động lại server).
            </span>
          </div>
        </div>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sticker name="robot" size={22} />
              Tài khoản hiện tại
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <div className="space-y-1.5 text-sm">
              <p>
                <span className="text-[#6B6455]">Họ tên:</span>{' '}
                <span className="font-semibold">{user?.full_name || '—'}</span>
              </p>
              <p>
                <span className="text-[#6B6455]">Email:</span>{' '}
                <span className="font-semibold">{user?.email || '—'}</span>
              </p>
              <p>
                <span className="text-[#6B6455]">Trạng thái:</span>{' '}
                <span className="font-semibold">
                  {user?.status === 'active'
                    ? 'Đang hoạt động'
                    : user?.status === 'blocked'
                      ? 'Đã khoá'
                      : user?.status || '—'}
                </span>
              </p>
              <div className="pt-1">
                <Badge tone={canControl ? 'indigo' : 'amber'}>
                  Vai trò:{' '}
                  {user?.role === 'admin'
                    ? 'Quản trị viên'
                    : user?.role === 'staff'
                      ? 'Nhân viên'
                      : user?.role === 'student'
                        ? 'Sinh viên'
                        : user?.role || '—'}
                </Badge>
              </div>
            </div>
            <Button variant="outline" onClick={logout}>
              <LogOut className="h-4 w-4" />
              Đăng xuất
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
