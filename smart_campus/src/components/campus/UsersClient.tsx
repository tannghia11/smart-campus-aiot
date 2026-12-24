'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Download, Search, UserPlus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/shared/Modal';
import { EmptyState, ErrorBanner, SuccessBanner } from '@/components/shared/Feedback';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  ModuleError,
  ModuleLoading,
  ReadOnlyBadge,
  useCampusQuery,
} from '@/components/campus/shared';
import { api, toErrorMessage } from '@/lib/api';
import { Sticker } from '@/components/shared/Sticker';
import { downloadCsv } from '@/lib/csv';
import { useAuth } from '@/providers/AuthProvider';
import type { UsersResponse } from '@/types/campus';

const EMPTY_FORM = {
  full_name: '',
  user_code: '',
  user_type: 'student',
  department: '',
  rfid_uid: '',
  plate_number: '',
  email: '',
  phone: '',
};

export function UsersClient() {
  const queryClient = useQueryClient();
  const { canControl } = useAuth();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const query = useCampusQuery<UsersResponse>(['users', search], '/api/users', { q: search, limit: 100 });

  const setField = (key: keyof typeof EMPTY_FORM, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const handleCreate = async () => {
    setBusy(true);
    setSuccess(null);
    setError(null);
    try {
      await api.post('/api/users', form);
      setSuccess(`Đã thêm hồ sơ ${form.full_name}.`);
      setOpen(false);
      setForm(EMPTY_FORM);
      void queryClient.invalidateQueries({ queryKey: ['campus'] });
    } catch (cause) {
      setError(toErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  if (query.isPending) return <ModuleLoading title="Hồ sơ Sinh viên & Nhân sự" />;
  if (query.isError || !query.data) {
    return <ModuleError message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  return (
    <>
      <PageHeader
        title="Hồ sơ Sinh viên & Nhân sự"
        description="Quản lý MSSV/mã nhân viên, khoa, RFID, biển số xe và ảnh khuôn mặt."
        action={
          <>
            <ReadOnlyBadge />
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                downloadCsv(
                  'ho-so.csv',
                  ['MSSV/Mã NV', 'Họ tên', 'Khoa/Bộ môn', 'RFID', 'Biển số', 'Khuôn mặt', 'Trạng thái'],
                  (query.data?.items ?? []).map((u) => [
                    u.user_code,
                    u.full_name,
                    u.department || '',
                    u.rfid_uid || '',
                    u.plate_number || '',
                    u.face_image ? 'Có' : 'Chưa có',
                    u.status === 'active' ? 'Đang hoạt động' : u.status === 'blocked' ? 'Đã khoá' : u.status,
                  ])
                )
              }
            >
              <Sticker name="chart" size={15} />
              Xuất CSV
            </Button>
            <Button size="sm" disabled={!canControl} onClick={() => setOpen(true)}>
              <Sticker name="grade" size={17} />
              Thêm hồ sơ
            </Button>
          </>
        }
      />
      <SuccessBanner message={success} />
      <ErrorBanner message={error} />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sticker name="grade" size={22} />
            Danh sách hồ sơ
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Tìm theo tên, MSSV, RFID, biển số..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          {query.data.items.length === 0 ? (
            <EmptyState title="Không tìm thấy hồ sơ" description="Thử thay đổi từ khóa hoặc thêm hồ sơ mới." />
          ) : (
            <div className="table-shell">
              <table className="data-table w-full min-w-[900px] text-left">
                <thead>
                  <tr>
                    <th>MSSV/Mã NV</th>
                    <th>Họ tên</th>
                    <th>Khoa/Bộ môn</th>
                    <th>RFID</th>
                    <th>Biển số</th>
                    <th>Khuôn mặt</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {query.data.items.map((user) => (
                    <tr key={user.id}>
                      <td className="font-medium">{user.user_code}</td>
                      <td>{user.full_name}</td>
                      <td>{user.department || '—'}</td>
                      <td>{user.rfid_uid || '—'}</td>
                      <td>{user.plate_number || '—'}</td>
                      <td>{user.face_image ? 'Có' : 'Chưa có'}</td>
                      <td><Badge tone={user.status === 'active' ? 'green' : 'red'}>{user.status === 'active' ? 'Đang hoạt động' : user.status === 'blocked' ? 'Đã khoá' : user.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Thêm hồ sơ mới"
        description="Thông tin đối chiếu RFID, biển số và khuôn mặt tại cổng vào."
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
            <Button disabled={busy} onClick={() => void handleCreate()}>Lưu hồ sơ</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {([
            ['full_name', 'Họ tên'],
            ['user_code', 'MSSV/Mã NV'],
            ['department', 'Khoa/Bộ môn'],
            ['rfid_uid', 'Mã RFID'],
            ['plate_number', 'Biển số xe'],
            ['email', 'Email'],
            ['phone', 'Điện thoại'],
          ] as const).map(([key, label]) => (
            <div key={key}>
              <Label htmlFor={`user-${key}`}>{label}</Label>
              <Input id={`user-${key}`} className="mt-1.5" value={form[key]} onChange={(event) => setField(key, event.target.value)} />
            </div>
          ))}
          <div>
            <Label htmlFor="user-type">Loại người dùng</Label>
            <select
              id="user-type"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700 dark:bg-[#111111]"
              value={form.user_type}
              onChange={(event) => setField('user_type', event.target.value)}
            >
              <option value="student">Sinh viên</option>
              <option value="staff">Nhân sự</option>
            </select>
          </div>
        </div>
      </Modal>
    </>
  );
}
