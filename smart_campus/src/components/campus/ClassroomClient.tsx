'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Activity, BookOpen, DoorOpen, Fan, Flame, Lightbulb, Mic, MicOff, Monitor, Radio, UserCheck } from 'lucide-react';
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
import { subscribeCampusEvent } from '@/hooks/useCampusWebSocket';
import { useVoiceRecognition } from '@/hooks/useVoiceRecognition';
import { api, toErrorMessage } from '@/lib/api';
import { Sticker } from '@/components/shared/Sticker';
import { parseVoiceIntent, voiceAckReply, type VoiceAck, type VoiceIntent } from '@/lib/voice';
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

function text(value: string | null | undefined): string {
  return value && value.trim() ? value : '--';
}

function speak(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'vi-VN';
  window.speechSynthesis.speak(utterance);
}

export function ClassroomClient() {
  const queryClient = useQueryClient();
  const { canControl } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [subject, setSubject] = useState<string | null>(null);
  const [teacher, setTeacher] = useState<string | null>(null);
  const [students, setStudents] = useState<string | null>(null);
  const [modeOverride, setModeOverride] = useState<'auto' | 'manual' | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const [voiceTranscript, setVoiceTranscript] = useState<string | null>(null);
  const [voiceText, setVoiceText] = useState('');
  const [voiceSpeaking, setVoiceSpeaking] = useState(true);
  const voicePendingRef = useRef<string | null>(null);
  const voiceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const voiceIntentRef = useRef<VoiceIntent | null>(null);

  const query = useCampusQuery<ClassroomData>(['classroom'], async () => {
    const rooms = await api.classroom.list();
    const roomId = rooms.items[0]?.room_id ?? 'A101';
    const state = await api.classroom.get(roomId);
    return { state };
  });

  const roomId = query.data?.state.room_id ?? 'A101';
  const nodeId = query.data?.state.node_id ?? 'classroom_a101';

  useEffect(() => {
    if (modeOverride && text(query.data?.state.device_mode).toLowerCase() === modeOverride) {
      setModeOverride(null);
    }
  }, [query.data?.state.device_mode, modeOverride]);

  const sendVoiceCommand = async (intent: VoiceIntent, requestId: string) => {
    const params: Record<string, unknown> = {
      request_id: requestId,
      source: 'voice_assistant',
      intent: intent.intent,
      timestamp: new Date().toISOString(),
      ...(intent.state ? { state: intent.state } : {}),
      ...(intent.scene ? { scene: intent.scene } : {}),
      ...(intent.device ? { device: intent.device } : {}),
      ...(intent.mode ? { mode: intent.mode } : {}),
    };
    const clearPending = () => {
      if (voiceTimerRef.current) {
        clearTimeout(voiceTimerRef.current);
        voiceTimerRef.current = null;
      }
      voicePendingRef.current = null;
    };
    try {
      const result = await api.post<{ delivered: boolean }>(
        `/api/nodes/${encodeURIComponent(nodeId)}/command`,
        { cmd: intent.cmd, reason: 'voice_web', params }
      );
      if (!result.delivered && voicePendingRef.current === requestId) {
        clearPending();
        setVoiceStatus('MQTT chưa xác nhận gói tin. Kiểm tra broker.');
      }
    } catch (cause) {
      if (voicePendingRef.current === requestId) {
        clearPending();
        setVoiceStatus(toErrorMessage(cause));
      }
    }
  };

  const handleVoiceFinal = (raw: string) => {
    const command = raw.trim();
    setVoiceTranscript(command);
    const intent = parseVoiceIntent(command);
    if (!intent) {
      setVoiceStatus(`Chưa hiểu "${command}". Thử: bật đèn, tắt quạt, mở cửa, đóng cửa, nhiệt độ, khoảng cách, bắt đầu lớp, chế độ auto.`);
      return;
    }
    if (!canControl) {
      setVoiceStatus('Tài khoản này không có quyền điều khiển thiết bị.');
      return;
    }

    const requestId = `web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    voicePendingRef.current = requestId;
    voiceIntentRef.current = intent;
    setVoiceStatus('Đang gửi lệnh tới node...');
    if (voiceTimerRef.current) clearTimeout(voiceTimerRef.current);
    voiceTimerRef.current = setTimeout(() => {
      if (voicePendingRef.current !== requestId) return;
      voicePendingRef.current = null;
      voiceTimerRef.current = null;
      setVoiceStatus('Không nhận được xác nhận từ node sau 8 giây. Kiểm tra ESP32 hoặc trình mô phỏng.');
    }, 8000);
    void sendVoiceCommand(intent, requestId);
  };

  const {
    supported: voiceSupported,
    listening,
    transcript,
    error: voiceError,
    start: startListening,
    stop: stopListening,
  } = useVoiceRecognition(handleVoiceFinal);

  useEffect(() => subscribeCampusEvent((type, payload) => {
    if (type !== 'classroom.voice') return;
    const body = payload.data && typeof payload.data === 'object' ? payload.data : payload;
    const ack = body as VoiceAck & { request_id?: unknown };
    if (!voicePendingRef.current || ack.request_id !== voicePendingRef.current) return;
    voicePendingRef.current = null;
    if (voiceTimerRef.current) {
      clearTimeout(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    const intent = voiceIntentRef.current;
    const reply = intent
      ? voiceAckReply(intent, ack)
      : typeof ack.message === 'string' ? ack.message : 'Đã nhận xác nhận từ node.';
    setVoiceStatus(reply);
    if (voiceSpeaking) speak(reply);
    void queryClient.invalidateQueries({ queryKey: ['campus'] });
  }), [queryClient, voiceSpeaking]);

  useEffect(() => () => {
    if (voiceTimerRef.current) clearTimeout(voiceTimerRef.current);
  }, []);

  const patchClassroom = (patch: Partial<ClassroomState>) => {
    queryClient.setQueryData<ClassroomData>(['campus', 'classroom'], (old) =>
      old ? { ...old, state: { ...old.state, ...patch } } : old
    );
  };

  const runAction = async (
    label: string,
    action: () => Promise<{ delivered: boolean }>,
    options?: { onSuccess?: () => void; rollback?: () => void; invalidate?: readonly unknown[] }
  ) => {
    setBusy(label);
    setError(null);
    try {
      const result = await action();
      setSuccess(
        result.delivered
          ? `Lệnh ${label} đã được gửi tới node ${roomId}.`
          : `Lệnh ${label} đã lưu nhưng MQTT chưa xác nhận.`
      );
      void queryClient.invalidateQueries({ queryKey: options?.invalidate ?? ['campus', 'classroom'] });
      options?.onSuccess?.();
      return true;
    } catch (cause) {
      options?.rollback?.();
      setError(toErrorMessage(cause));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const handleControl = (body: ClassroomControlBody, label: string) => {
    const prev = queryClient.getQueryData<ClassroomData>(['campus', 'classroom']);
    patchClassroom(body as Partial<ClassroomState>);
    void runAction(label, () => api.classroom.control(roomId, body), {
      rollback: () => queryClient.setQueryData(['campus', 'classroom'], prev),
    });
  };

  const handleDevice = (body: ClassroomDeviceBody, label: string, onSuccess?: () => void) => {
    const prev = queryClient.getQueryData<ClassroomData>(['campus', 'classroom']);
    if (body.device === 'light') patchClassroom({ light_state: body.state });
    else if (body.device === 'fan') patchClassroom({ fan_state: body.state });
    else if (body.device === 'door') patchClassroom({ door_state: body.state === 'open' ? 'open' : 'closed' });
    else if (body.device === 'mode') {
      patchClassroom({ device_mode: body.state as 'auto' | 'manual' });
      setModeOverride(body.state as 'auto' | 'manual');
    }
    void runAction(label, () => api.classroom.device(roomId, body), {
      onSuccess,
      rollback: () => queryClient.setQueryData(['campus', 'classroom'], prev),
    });
  };

  if (query.isPending) return <ModuleLoading title="Smart Classroom" />;
  if (query.isError || !query.data) {
    return <ModuleError message={toErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  const { state } = query.data;
  const isAuto = (modeOverride ?? text(state.device_mode)).toLowerCase() === 'auto';
  const isLightOn = text(state.light_state).toLowerCase() === 'on';
  const isFanOn = text(state.fan_state).toLowerCase() === 'on';
  const isDoorOpen = text(state.door_state).toLowerCase() === 'open';
  const effectiveSubject = subject ?? text(state.subject);
  const effectiveTeacher = teacher ?? text(state.teacher);
  const effectiveStudents = students ?? text(state.students);
  const hasPerson = Boolean(state.presence || state.person_near);
  const hasFlame = Boolean(state.flame_detected);

  return (
    <>
      <PageHeader
        title="Smart Classroom"
        description="Phòng học A101: OLED realtime, cảm biến, đèn/quạt/cửa, cảnh OLED và giọng nói."
        action={<ReadOnlyBadge />}
      />
      <SuccessBanner message={success} />
      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Monitor className="h-4 w-4 text-[#111111]" />
              OLED {text(state.room_name)} • {state.node_id}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-[14px] border border-[#111111] bg-[#111111] p-5 text-[#D8D0BC]">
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
              <dl className="mt-4 space-y-2.5 font-mono text-xs leading-6 text-[#D8D0BC]">
                <div className="flex justify-between gap-4 border-b border-[#3A372F] pb-1">
                  <dt className="text-[#A79F8B]">Môn học</dt>
                  <dd className="text-right">{text(state.subject)}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-[#3A372F] pb-1">
                  <dt className="text-[#A79F8B]">Giảng viên</dt>
                  <dd className="text-right">{text(state.teacher)}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-[#3A372F] pb-1">
                  <dt className="text-[#A79F8B]">Sĩ số</dt>
                  <dd className="text-right">{text(state.students)}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-[#3A372F] pb-1">
                  <dt className="text-[#A79F8B]">Có người</dt>
                  <dd className="text-right">{hasPerson ? 'Có người' : 'Không'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#A79F8B]">Báo cháy</dt>
                  <dd className={hasFlame ? 'text-right font-bold text-[#8A2B1B]' : 'text-right'}>
                    {hasFlame ? 'CÓ CHÁY!' : 'An toàn'}
                  </dd>
                </div>
              </dl>
              <p className="mt-4 text-[10px] text-slate-500">Cập nhật lúc {formatDate(state.updated_at)}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#111111]" />
              Cảm biến & thiết bị
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className={`rounded-[12px] border p-3.5 ${hasPerson ? 'border-[#111111] bg-[#111111]/5' : 'border-[rgba(17,17,17,.12)] bg-[#FBF8F0]'}`}>
                <p className="metric-label flex items-center gap-1.5">
                  <UserCheck className="h-3.5 w-3.5 text-[#111111]" />
                  Phát hiện có người
                </p>
                <p className={`mt-2 text-[19px] font-extrabold ${hasPerson ? 'text-[#111111]' : 'text-[#6B6455]'}`}>
                  {hasPerson ? 'Có người' : 'Không'}
                </p>
              </div>
              <div className={`rounded-[12px] border p-3.5 ${hasFlame ? 'border-[#8A2B1B] bg-[#8A2B1B]/10' : 'border-[rgba(17,17,17,.12)] bg-[#FBF8F0]'}`}>
                <p className="metric-label flex items-center gap-1.5">
                  <Flame className="h-3.5 w-3.5 text-[#8A2B1B]" />
                  Phát hiện cháy
                </p>
                <p className={`mt-2 text-[19px] font-extrabold ${hasFlame ? 'text-[#8A2B1B]' : 'text-[#111111]'}`}>
                  {hasFlame ? 'CÓ CHÁY!' : 'An toàn'}
                </p>
              </div>
              <div className="rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-3.5">
                <p className="metric-label">Chất lượng không khí</p>
                <p className="metric-value mt-2 text-[22px]">{formatValue(state.air_quality, 0)}</p>
              </div>
              <div className="rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-3.5">
                <p className="metric-label">Khoảng cách trước cửa</p>
                <p className="metric-value mt-2 text-[22px]">{formatValue(state.distance_cm, 0)} <span className="text-sm font-bold text-[#6B6455]">cm</span></p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={isAuto ? 'indigo' : 'amber'} dot>{isAuto ? 'Chế độ Auto' : 'Chế độ Manual'}</Badge>
              <Badge tone={isLightOn ? 'green' : 'slate'} dot>Đèn: {isLightOn ? 'Bật' : 'Tắt'}</Badge>
              <Badge tone={isFanOn ? 'green' : 'slate'} dot>Quạt: {isFanOn ? 'Bật' : 'Tắt'}</Badge>
              <Badge tone={isDoorOpen ? 'amber' : 'slate'} dot>Cửa: {isDoorOpen ? 'Mở' : 'Đóng'}</Badge>
              {state.person_near ? <Badge tone="green">Có người ở cửa</Badge> : null}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant={isAuto ? 'default' : 'outline'} disabled={!canControl || busy !== null} onClick={() => void handleDevice({ device: 'mode', state: 'auto' }, 'bật Auto', () => setModeOverride('auto'))}>
                Auto
              </Button>
              <Button size="sm" variant={!isAuto ? 'default' : 'outline'} disabled={!canControl || busy !== null} onClick={() => void handleDevice({ device: 'mode', state: 'manual' }, 'chuyển Manual', () => setModeOverride('manual'))}>
                Manual
              </Button>
              <Button size="sm" variant="outline" disabled={!canControl || busy !== null || isAuto} onClick={() => void handleDevice({ device: 'light', state: isLightOn ? 'off' : 'on' }, isLightOn ? 'tắt đèn' : 'bật đèn')}>
                <Sticker name="bulb" size={16} />
                {isLightOn ? 'Tắt đèn' : 'Bật đèn'}
              </Button>
              <Button size="sm" variant="outline" disabled={!canControl || busy !== null || isAuto} onClick={() => void handleDevice({ device: 'fan', state: isFanOn ? 'off' : 'on' }, isFanOn ? 'tắt quạt' : 'bật quạt')}>
                <Sticker name="fan" size={16} />
                {isFanOn ? 'Tắt quạt' : 'Bật quạt'}
              </Button>
              <Button size="sm" variant="outline" disabled={!canControl || busy !== null} onClick={() => void handleDevice({ device: 'door', state: isDoorOpen ? 'close' : 'open' }, isDoorOpen ? 'đóng cửa' : 'mở cửa')}>
                <Sticker name="gate" size={16} />
                {isDoorOpen ? 'Đóng cửa' : 'Mở cửa'}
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
            <BookOpen className="h-4 w-4 text-[#4A4638]" />
            Cập nhật nội dung bài học
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="class-subject">Môn học</Label>
              <Input id="class-subject" value={effectiveSubject} onChange={(event) => setSubject(event.target.value)} disabled={!canControl} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="class-teacher">Giảng viên</Label>
              <Input id="class-teacher" value={effectiveTeacher} onChange={(event) => setTeacher(event.target.value)} disabled={!canControl} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="class-students">Sĩ số</Label>
              <Input id="class-students" value={effectiveStudents} onChange={(event) => setStudents(event.target.value)} disabled={!canControl} />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              disabled={!canControl || busy !== null}
              onClick={() => {
                const prev = queryClient.getQueryData<ClassroomData>(['campus', 'classroom']);
                const body = {
                  subject: effectiveSubject,
                  teacher: effectiveTeacher,
                  students: effectiveStudents,
                };
                patchClassroom(body as Partial<ClassroomState>);
                void runAction('cap nhat OLED', () => api.classroom.control(roomId, body), {
                  onSuccess: () => {
                    setSubject(null);
                    setTeacher(null);
                    setStudents(null);
                  },
                  rollback: () => queryClient.setQueryData(['campus', 'classroom'], prev),
                });
              }}
            >
              Đẩy lên OLED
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
            <Sticker name="robot" size={22} />
            Trợ lý giọng nói trên web
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex flex-wrap gap-2">
            <Badge tone={text(state.node_status).toLowerCase() === 'online' ? 'green' : 'red'}>
              Node: {text(state.node_status)}
            </Badge>
            <Badge tone={listening ? 'green' : 'slate'}>{listening ? 'Đang nghe...' : 'Sẵn sàng'}</Badge>
            <Badge tone="slate">Lần cuối: {formatDate(state.last_seen)}</Badge>
          </div>

          {(() => {
            const statusText = (voiceStatus ?? '').toLowerCase();
            const failed = Boolean(voiceError) || statusText.includes('lỗi') || statusText.includes('không');
            const done = Boolean(voiceStatus) && !failed && !listening;
            const waitingAck = !listening && !voiceStatus && !voiceError && Boolean(transcript);
            const steps = [
              { label: 'Nghe lệnh', active: listening, done: !listening && (Boolean(transcript) || Boolean(voiceStatus)), sticker: 'robot' as const },
              { label: 'Gửi lệnh', active: waitingAck, done: Boolean(voiceStatus) || failed, sticker: 'wifi' as const },
              { label: 'Chờ ACK node', active: waitingAck, done: done || failed, sticker: 'cpu' as const },
              { label: 'Kết quả', active: false, done, failed, sticker: 'shield' as const },
            ];
            return (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {steps.map((st) => (
                  <div
                    key={st.label}
                    className={`flex items-center gap-2 rounded-[10px] border px-2.5 py-2 text-[11.5px] font-bold transition-colors ${
                      st.failed
                        ? 'border-[#8A2B1B] bg-[#8A2B1B]/10 text-[#8A2B1B]'
                        : st.active
                          ? 'border-[#0F6E6E] bg-[#E4F1EF] text-[#0F6E6E]'
                          : st.done
                            ? 'border-[#1F7A4D] bg-[#1F7A4D]/10 text-[#1F7A4D]'
                            : 'border-[rgba(17,17,17,.12)] bg-[#FBF8F0] text-[#6B6455]'
                    }`}
                  >
                    <Sticker name={st.sticker} size={18} idle={st.active} />
                    <span className="truncate">{st.label}</span>
                  </div>
                ))}
              </div>
            );
          })()}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              disabled={!voiceSupported || !canControl || listening}
              onClick={() => {
                setVoiceStatus(null);
                startListening();
              }}
            >
              <Sticker name="robot" size={16} />
              Nói lệnh
            </Button>
            <Button size="sm" variant="outline" disabled={!listening} onClick={stopListening}>
              <Sticker name="shield" size={15} />
              Dừng
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!canControl || !transcript.trim()}
              onClick={() => handleVoiceFinal(transcript)}
            >
              Gửi lời nói
            </Button>
            <Button size="sm" variant="outline" onClick={() => setVoiceSpeaking((value) => !value)}>
              <Sticker name="bell" size={15} />
              {voiceSpeaking ? 'Tắt phản hồi tiếng nói' : 'Bật phản hồi tiếng nói'}
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              className="max-w-xs"
              placeholder="Hoặc gõ: mở cửa..."
              value={voiceText}
              onChange={(event) => setVoiceText(event.target.value)}
              disabled={!canControl}
            />
            <Button
              size="sm"
              variant="outline"
              disabled={!canControl || !voiceText.trim()}
              onClick={() => {
                handleVoiceFinal(voiceText);
                setVoiceText('');
              }}
            >
              <Sticker name="chart" size={15} />
              Gửi chữ
            </Button>
          </div>
          {!voiceSupported && (
            <p className="text-xs text-[#8A2B1B]">
              Trình duyệt không hỗ trợ nhận diện giọng nói. Dùng Chrome/Edge/Safari HTTPS hoặc gõ lệnh bên trên.
            </p>
          )}
          {!canControl && (
            <p className="text-xs text-[#8A2B1B]">
              Tài khoản của bạn chỉ có quyền xem, không thể gửi lệnh điều khiển.
            </p>
          )}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#FFFFFF]">
            <p className="text-[11px] uppercase tracking-widest text-slate-400">Lệnh vừa nói</p>
            <p className="mt-1 font-mono text-xs">{(voiceTranscript ?? transcript) || '—'}</p>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {voiceError ?? voiceStatus ?? 'Ví dụ: bật đèn • tắt quạt • mở cửa • đóng cửa • khoảng cách • có người không • có cháy không • bắt đầu lớp • chế độ auto'}
            </p>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Đợi badge “Đang nghe...” rồi nói trong ~5 giây. Nếu điện thoại không trả kết quả cuối, bấm
            “Gửi lời nói” hoặc gõ tay. Lệnh đi qua API <code>/api/nodes/.../command</code>; ACK{' '}
            <code>classroom.voice</code> qua WebSocket sẽ hiện ở đây và cập nhật đèn/quạt, cửa, OLED.
          </p>
        </CardContent>
      </Card>
    </>
  );
}
