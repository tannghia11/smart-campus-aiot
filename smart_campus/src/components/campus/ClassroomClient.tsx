'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Activity, BookOpen, Fan, Lightbulb, Monitor, Radio, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ErrorBanner, SuccessBanner } from '@/components/shared/Feedback';
import { PageHeader } from '@/components/shared/PageHeader';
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
import type {
  ClassroomControlBody,
  ClassroomDeviceBody,
  ClassroomState,
} from '@/types/campus';

interface ClassroomData {
  state: ClassroomState;
}

const SCENES: Array<{ status: string; label: string }> = [
  { status: 'IN_CLASS', label: 'Đang học' },
  { status: 'BREAK', label: 'Giải lao' },
  { status: 'EMPTY', label: 'Phòng trống' },
  { status: 'WAITING', label: 'Chờ lớp' },
  { status: 'MAINTENANCE', label: 'Bảo trì' },
];

function statusTone(status: string): 'green' | 'amber' | 'slate' | 'red' {
  const value = status.toUpperCase();
  if (value === 'IN_CLASS') return 'green';
  if (value === 'BREAK' || value === 'MAINTENANCE') return 'amber';
  if (value === 'OFFLINE') return 'red';
  return 'slate';
}

function optionalNumber(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function text(value: string | null | undefined): string {
  return value && value.trim() ? value : '--';
}

export function ClassroomClient() {
  const queryClient = useQueryClient();
  const { canControl } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [subject, setSubject] = useState('');
  const [teacher, setTeacher] = useState('');
  const [students, setStudents] = useState('');
  const [temp, setTemp] = useState('');
  const [humidity, setHumidity] = useState('');

  const query = useCampusQuery<ClassroomData>(['classroom'], async () => {
    const rooms = await api.classroom.list();
    const roomId = rooms.items[0]?.room_id ?? 'A101';
    const state = await api.classroom.get(roomId);
    return { state };
  });

  const roomId = query.data?.state.room_id ?? 'A101';

  const runAction = async (
    label: string,
    action: () => Promise<{ delivered: boolean }>
  ) => {
    setBusy(label);
    setSuccess(null);
    setError(null);
    try {
      const result = await action();
      setSuccess(
        result.delivered
          ? `Lệnh ${label} đã được gửi tới node ${roomId}.`
          : `Lệnh ${label} đã lưu nhưng MQTT chưa xác nhận.`
      );
      void queryClient.invalidateQueries({ queryKey: ['campus'] });
    } catch (cause) {
      setError(toErrorMessage(cause));
    } finally {
      setBusy(null);
    }
  };

  const handleControl = (body: ClassroomControlBody, label: string) =>
    void runAction(label, () => api.classroom.control(roomId, body));

  const handleDevice = (body: ClassroomDeviceBody, label: string) =>
    void runAction(label, () => api.classroom.device(roomId, body));

  if (query.isPending) return <ModuleLoading title="Smart Classroom" />;
  if (query.isError || !query.data) {
    return <ModuleError message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  const { state } = query.data;
  const isAuto = text(state.device_mode).toLowerCase() === 'auto';
  const isLightOn = text(state.light_state).toLowerCase() === 'on';
  const isFanOn = text(state.fan_state).toLowerCase() === 'on';
  const effectiveSubject = subject || text(state.subject);
  const effectiveTeacher = teacher || text(state.teacher);
  const effectiveStudents = students || text(state.students);
  const effectiveTemp = temp || (state.temp === null ? '' : String(state.temp));
  const effectiveHumidity = humidity || (state.humidity === null ? '' : String(state.humidity));

  return (
    <>
      <PageHeader
        title="Smart Classroom"
        description="Phòng học A101: OLED realtime, cảm biến, đèn/quạt, cảnh OLED và giọng nói."
        action={<ReadOnlyBadge />}
      />
      <SuccessBanner message={success} />
      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Monitor className="h-4 w-4 text-[#6366F1]" />
              OLED {text(state.room_name)} • {state.node_id}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-xl border border-[#1E293B] bg-[#0B0F19] p-5 text-[#E2E8F0]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] uppercase tracking-widest text-slate-400">ESP32 SSD1306</span>
                <Badge tone={text(state.node_status).toLowerCase() === 'online' ? 'green' : 'red'}>
                  <Radio className="mr-1 h-3 w-3" />
                  {text(state.node_status)}
                </Badge>
              </div>
              <div className="mt-4 flex items-center justify-between gap-2">
                <p className="text-xl font-bold">{text(state.status)}</p>
                <Badge tone={statusTone(text(state.status))}>{text(state.status)}</Badge>
              </div>
              <dl className="mt-4 space-y-2 font-mono text-xs leading-6 text-slate-300">
                <div className="flex justify-between gap-4 border-b border-[#1E293B] pb-1">
                  <dt className="text-slate-500">Mon hoc</dt>
                  <dd className="text-right">{text(state.subject)}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-[#1E293B] pb-1">
                  <dt className="text-slate-500">Giang vien</dt>
                  <dd className="text-right">{text(state.teacher)}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-[#1E293B] pb-1">
                  <dt className="text-slate-500">Si so</dt>
                  <dd className="text-right">{text(state.students)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Nhiet do</dt>
                  <dd className="text-right">
                    {formatValue(state.temp, 1)} C • {formatValue(state.humidity, 0)}%
                  </dd>
                </div>
              </dl>
              <p className="mt-4 text-[10px] text-slate-500">Cap nhat luc {formatDate(state.updated_at)}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#22C55E]" />
              Cam bien & thiet bi
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <p className="text-xs text-slate-500">Nhiet do</p>
                <p className="mt-1 text-xl font-bold">{formatValue(state.temp, 1)} °C</p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <p className="text-xs text-slate-500">Do am</p>
                <p className="mt-1 text-xl font-bold">{formatValue(state.humidity, 0)}%</p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <p className="text-xs text-slate-500">Chat luong khong khi</p>
                <p className="mt-1 text-xl font-bold">{formatValue(state.air_quality, 0)}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={isAuto ? 'indigo' : 'amber'}>{isAuto ? 'Che do Auto' : 'Che do Manual'}</Badge>
              <Badge tone={isLightOn ? 'green' : 'slate'}>Den: {text(state.light_state)}</Badge>
              <Badge tone={isFanOn ? 'green' : 'slate'}>Quat: {text(state.fan_state)}</Badge>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant={isAuto ? 'default' : 'outline'} disabled={!canControl || busy !== null} onClick={() => void handleDevice({ device: 'light', state: 'on', mode: 'auto' }, 'bat Auto')}>
                Auto
              </Button>
              <Button size="sm" variant={!isAuto ? 'default' : 'outline'} disabled={!canControl || busy !== null} onClick={() => void handleDevice({ device: 'light', state: 'on', mode: 'manual' }, 'chuyen Manual')}>
                Manual
              </Button>
              <Button size="sm" variant="outline" disabled={!canControl || busy !== null || isAuto} onClick={() => void handleDevice({ device: 'light', state: isLightOn ? 'off' : 'on' }, isLightOn ? 'tat den' : 'bat den')}>
                <Lightbulb className="h-3.5 w-3.5" />
                {isLightOn ? 'Tắt đèn' : 'Bật đèn'}
              </Button>
              <Button size="sm" variant="outline" disabled={!canControl || busy !== null || isAuto} onClick={() => void handleDevice({ device: 'fan', state: isFanOn ? 'off' : 'on' }, isFanOn ? 'tat quat' : 'bat quat')}>
                <Fan className="h-3.5 w-3.5" />
                {isFanOn ? 'Tắt quạt' : 'Bật quạt'}
              </Button>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-slate-500">Chuyển cảnh OLED</p>
              <div className="flex flex-wrap gap-2">
                {SCENES.map((scene) => (
                  <Button
                    key={scene.status}
                    size="sm"
                    variant={text(state.status) === scene.status ? 'default' : 'outline'}
                    disabled={!canControl || busy !== null}
                    onClick={() => void handleControl({ status: scene.status }, `chuyển ${scene.label}`)}
                  >
                    {scene.label}
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#A855F7]" />
            Cap nhat noi dung bai hoc
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <div className="space-y-1.5">
              <Label htmlFor="class-subject">Mon hoc</Label>
              <Input id="class-subject" value={effectiveSubject} onChange={(event) => setSubject(event.target.value)} disabled={!canControl} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="class-teacher">Giang vien</Label>
              <Input id="class-teacher" value={effectiveTeacher} onChange={(event) => setTeacher(event.target.value)} disabled={!canControl} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="class-students">Si so</Label>
              <Input id="class-students" value={effectiveStudents} onChange={(event) => setStudents(event.target.value)} disabled={!canControl} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="class-temp">Nhiet do (°C)</Label>
              <Input id="class-temp" type="number" step="0.1" value={effectiveTemp} onChange={(event) => setTemp(event.target.value)} disabled={!canControl} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="class-humidity">Do am (%)</Label>
              <Input id="class-humidity" type="number" step="0.1" value={effectiveHumidity} onChange={(event) => setHumidity(event.target.value)} disabled={!canControl} />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              disabled={!canControl || busy !== null}
              onClick={() =>
                handleControl(
                  {
                    subject: effectiveSubject,
                    teacher: effectiveTeacher,
                    students: effectiveStudents,
                    temp: optionalNumber(effectiveTemp),
                    humidity: optionalNumber(effectiveHumidity),
                  },
                  'cap nhat OLED'
                )
              }
            >
              Day len OLED
            </Button>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Topic retained: campus/classroom/{text(state.room_id).toLowerCase()}/display
            </span>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#F59E0B]" />
            Tro ly giong noi & ket noi node
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex flex-wrap gap-2">
            <Badge tone={text(state.node_status).toLowerCase() === 'online' ? 'green' : 'red'}>
              Node: {text(state.node_status)}
            </Badge>
            <Badge tone="slate">Lan cuoi: {formatDate(state.last_seen)}</Badge>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-slate-800 dark:bg-[#161E2E]">
            python tools/voice_assistant.py --text
            <br />
            &gt; bat den • tat quat • che do manual
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ACK tu node duoc day qua WebSocket <code>classroom.voice</code>, ket qua hien o log cua
            Master. Trang thai den/quat cap nhat o khung cam bien ben tren.
          </p>
        </CardContent>
      </Card>
    </>
  );
}
