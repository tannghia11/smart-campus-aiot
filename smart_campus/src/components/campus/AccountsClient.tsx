'use client';

import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Search, ShieldAlert, Trash2, UserCog, UserLock, UserCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState, ErrorBanner, SuccessBanner } from '@/components/shared/Feedback';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  ModuleError,
  ModuleLoading,
  ReadOnlyBadge,
  formatDate,
  formatValue,
  useCampusQuery,
} from '@/components/campus/shared';
import { api, toErrorMessage } from '@/lib/api';
import { useAuth } from '@/providers/AuthProvider';
import { Sticker } from '@/components/shared/Sticker';
import type { AuthAccountItem, AuthAccountsResponse } from '@/types/campus';

const ROLE_LABEL: Record<string, string> = { admin: 'Admin', staff: 'Staff', student: 'Sinh viên' };
const STATUS_LABEL: Record<string, string> = { active: 'Đang hoạt động', blocked: 'Đã khoá', pending: 'Chờ xác nhận email' };

function statusTone(status: string): 'green' | 'red' | 'amber' {
  if (status === 'active') return 'green';
  if (status === 'blocked') return 'red';
  return 'amber';
}

export function AccountsClient() {
  const queryClient = useQueryClient();
  const { user, canControl } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AuthAccountItem | null>(null);

  const query = useCampusQuery<AuthAccountsResponse>(['auth-accounts'], '/api/auth/accounts', undefined);

  const items = useMemo(() => {
    const list = query.data?.items ?? [];
    const q = search.trim().toLowerCase();
    return list.filter((a) => {
      if (roleFilter && a.role !== roleFilter) return false;
      if (statusFilter && a.status !== statusFilter) return false;
      if (!q) return true;
      return a.email.toLowerCase().includes(q) || (a.full_name ?? '').toLowerCase().includes(q);
    });
  }, [query.data, search, roleFilter, statusFilter]);

  const run = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setSuccess(null);
    setError(null);
    try {
      await fn();
      setSuccess(message);
      void queryClient.invalidateQueries({ queryKey: ['campus', 'auth-accounts'] });
    } catch (cause) {
      setError(toErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  if (!isAdmin) {
    return (
      <>
        <PageHeader title="Quản lý tài khoản" description="Chỉ tài khoản admin mới có quyền quản lý tài khoản đăng nhập." />
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
            <ShieldAlert className="h-8 w-8 text-[#8A2B1B]" />
            <p className="text-sm font-extrabold text-[#111111]">Bạn không có quyền truy cập trang này</p>
            <p className="text-xs text-[#6B6455]">Chức năng quản lý tài khoản chỉ dành cho vai trò admin.</p>
          </CardContent>
        </Card>
      </>
    );
  }

  if (query.isPending) return <ModuleLoading title="Quản lý tài khoản" />;
  if (query.isError || !query.data) {
    return <ModuleError message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  const { total, admins, pending, blocked } = query.data;

  const toggleStatus = (account: AuthAccountItem) => {
    const next = account.status === 'active' ? 'blocked' : 'active';
    void run(
      () => api.patch(`/api/auth/accounts/${account.id}`, { status: next }),
      next === 'blocked' ? `Đã khoá tài khoản ${account.email}.` : `Đã mở khoá tài khoản ${account.email}.`
    );
  };

  const removeAccount = (account: AuthAccountItem) => {
    setConfirmDelete(null);
    void run(() => api.delete(`/api/auth/accounts/${account.id}`), `Đã xoá tài khoản ${account.email}.`);
  };

  return (
    <>
      <PageHeader
        title="Quản lý tài khoản"
        description="Danh sách tài khoản đăng nhập/đăng ký web. Chỉ admin được xem, khoá/mở khoá và xoá tài khoản."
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
      <SuccessBanner message={success} />
      <ErrorBanner message={error} />

      <div className="mb-2.5 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {[
          { label: 'Tổng tài khoản', value: total, sticker: 'robot' as const },
          { label: 'Admin hoạt động', value: admins, sticker: 'shield' as const },
          { label: 'Chờ xác nhận email', value: pending, sticker: 'bell' as const },
          { label: 'Đã khoá', value: blocked, sticker: 'flame' as const },
        ].map((s) => (
          <div key={s.label} className="rounded-[14px] border border-[rgba(17,17,17,.12)] bg-white p-3.5 shadow-[0_1px_2px_rgba(17,17,17,.04)]">
            <div className="flex items-start justify-between gap-2">
              <p className="metric-label pt-1">{s.label}</p>
              <Sticker name={s.sticker} size={22} idle />
            </div>
            <p className="metric-value mt-1.5">{formatValue(s.value)}</p>
          </div>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2">
            <Sticker name="gear" size={20} />
            Tài khoản đăng nhập ({formatValue(items.length)}/{formatValue(total)})
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B6455]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm email hoặc họ tên…"
                aria-label="Tìm tài khoản"
                className="h-9 w-full min-w-[220px] rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white py-1.5 pl-9 pr-3 text-sm focus:border-[#111111] focus:outline-none"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Lọc vai trò"
              className="h-9 rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-2.5 text-sm font-semibold"
            >
              <option value="">Mọi vai trò</option>
              <option value="admin">Admin</option>
              <option value="staff">Staff</option>
              <option value="student">Sinh viên</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Lọc trạng thái"
              className="h-9 rounded-[10px] border border-[rgba(17,17,17,.18)] bg-white px-2.5 text-sm font-semibold"
            >
              <option value="">Mọi trạng thái</option>
              <option value="active">Đang hoạt động</option>
              <option value="pending">Chờ xác nhận email</option>
              <option value="blocked">Đã khoá</option>
            </select>
          </div>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <EmptyState title="Không có tài khoản" description="Thử đổi bộ lọc hoặc từ khóa tìm kiếm." />
          ) : (
            <div className="table-shell">
              <table className="data-table w-full min-w-[760px] text-left">
                <thead>
                  <tr>
                    <th>Họ tên</th>
                    <th>Email</th>
                    <th>Vai trò</th>
                    <th>Trạng thái</th>
                    <th>Ngày tạo</th>
                    <th>Hành động</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((account) => {
                    const isSelf = user?.id === account.id;
                    const isAdminAccount = account.role === 'admin';
                    return (
                      <tr key={account.id}>
                        <td className="font-semibold">
                          {account.full_name || '—'} {isSelf && <span className="text-[10px] font-bold text-[#0F6E6E]">(bạn)</span>}
                        </td>
                        <td className="font-mono text-[12px]">{account.email}</td>
                        <td>
                          <Badge tone={isAdminAccount ? 'indigo' : account.role === 'staff' ? 'sky' : 'slate'}>
                            {ROLE_LABEL[account.role] ?? account.role}
                          </Badge>
                        </td>
                        <td>
                          <Badge tone={statusTone(account.status)} dot>
                            {STATUS_LABEL[account.status] ?? account.status}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap text-[12px] text-[#6B6455]">
                          {account.created_at ? formatDate(account.created_at) : '—'}
                        </td>
                        <td>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy || isSelf || (isAdminAccount && account.status === 'active' && admins <= 1)}
                              onClick={() => toggleStatus(account)}
                              title={account.status === 'active' ? 'Khoá tài khoản' : 'Mở khoá tài khoản'}
                            >
                              {account.status === 'active' ? <UserLock className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                              {account.status === 'active' ? 'Khoá' : 'Mở khoá'}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-[#8A2B1B]/50 text-[#8A2B1B] hover:border-[#8A2B1B] hover:bg-[#8A2B1B] hover:text-white"
                              disabled={busy || isSelf || (isAdminAccount && account.status === 'active' && admins <= 1)}
                              onClick={() => setConfirmDelete(account)}
                              title={isSelf ? 'Không thể tự xoá' : 'Xoá tài khoản'}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Xoá
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-2 text-[11px] text-[#6B6455]">
            Không thể tự xoá/khoá tài khoản của chính mình hoặc xoá admin cuối cùng. Chỉ admin thấy trang này
            {canControl ? '' : ''}; quyền được kiểm tra ở backend (403 nếu không phải admin).
          </p>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmDelete !== null}
        title="Xoá tài khoản?"
        description={
          confirmDelete
            ? `Tài khoản ${confirmDelete.email} sẽ bị xoá vĩnh viễn và không thể đăng nhập lại. Hành động này không thể hoàn tác.`
            : ''
        }
        confirmLabel="Xoá tài khoản"
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && removeAccount(confirmDelete)}
      />
    </>
  );
}
