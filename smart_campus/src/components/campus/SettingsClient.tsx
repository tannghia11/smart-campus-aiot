'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { LogOut, Settings as SettingsIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ErrorBanner, SuccessBanner } from '@/components/shared/Feedback';
import { PageHeader } from '@/components/shared/PageHeader';
import { ModuleError, ModuleLoading, ReadOnlyBadge, useCampusQuery } from '@/components/campus/shared';
import { api, toErrorMessage } from '@/lib/api';
import { useAuth } from '@/providers/AuthProvider';
import type { CampusSettings } from '@/types/campus';

export function SettingsClient() {
  const queryClient = useQueryClient();
  const { user, canControl, logout } = useAuth();
  const [form, setForm] = useState<CampusSettings>({
    pool_small_min_cm: 120,
    pool_large_min_cm: 160,
    garden_soil_min: 30,
    garden_soil_max: 60,
  });
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const query = useCampusQuery<CampusSettings>(['settings'], '/api/settings');

  useEffect(() => {
    if (query.data) setForm(query.data);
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

  const fields: Array<{ key: keyof CampusSettings; label: string; unit: string }> = [
    { key: 'pool_small_min_cm', label: 'Chiều cao tối thiểu hồ nhỏ', unit: 'cm' },
    { key: 'pool_large_min_cm', label: 'Chiều cao tối thiểu hồ lớn', unit: 'cm' },
    { key: 'garden_soil_min', label: 'Độ ẩm đất tưới tự động', unit: '%' },
    { key: 'garden_soil_max', label: 'Độ ẩm đất dừng tưới', unit: '%' },
  ];

  return (
    <>
      <PageHeader
        title="Cấu hình Hệ thống"
        description="Ngưỡng chiều cao hồ bơi, ngưỡng tưới vườn và thông tin tài khoản."
        action={<ReadOnlyBadge />}
      />
      <SuccessBanner message={success} />
      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SettingsIcon className="h-4 w-4 text-[#111111]" />
              Ngưỡng hệ thống
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {fields.map((field) => (
              <div key={field.key} className="max-w-sm space-y-1.5">
                <Label htmlFor={field.key}>{field.label} ({field.unit})</Label>
                <Input
                  id={field.key}
                  type="number"
                  disabled={!canControl}
                  value={form[field.key]}
                  onChange={(event) => setForm((current) => ({ ...current, [field.key]: Number(event.target.value) }))}
                />
              </div>
            ))}
            <Button disabled={!canControl || busy} onClick={() => void handleSave()}>
              Lưu cấu hình
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Tài khoản hiện tại</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1 text-sm">
              <p><span className="text-slate-500 dark:text-slate-400">Họ tên:</span> {user?.full_name || '—'}</p>
              <p><span className="text-slate-500 dark:text-slate-400">Email:</span> {user?.email || '—'}</p>
              <p><span className="text-slate-500 dark:text-slate-400">Trạng thái:</span> {user?.status === 'active' ? 'Đang hoạt động' : user?.status === 'blocked' ? 'Đã khoá' : user?.status || '—'}</p>
              <div className="pt-1"><Badge tone={canControl ? 'indigo' : 'amber'}>Vai trò: {user?.role === 'admin' ? 'Quản trị viên' : user?.role === 'staff' ? 'Nhân viên' : user?.role === 'student' ? 'Sinh viên' : user?.role || '—'}</Badge></div>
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
