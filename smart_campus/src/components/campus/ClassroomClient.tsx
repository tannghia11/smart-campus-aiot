'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Activity, BookOpen, DoorOpen, Fan, Flame, Lightbulb, Mic, MicOff, Monitor, Radio, Ruler, UserCheck } from 'lucide-react';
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
import { BinarySensor, DoorIndicator, FanIndicator, LightIndicator, OledPanel } from '@/components/viz/Panels';
import { LinearGauge, SemiCircularGauge } from '@/components/viz/Gauge';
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

/** Ngưỡng HC-SR04 coi là có người trước cửa (firmware ULTRASONIC_PERSON_CM). */
const PERSON_NEAR_CM = 120;

function SensorTile({
  icon,
  title,
  tone = 'neutral',
  children,
}: {
  icon: ReactNode;
  title: string;
  tone?: 'neutral' | 'amber' | 'red';
  children: ReactNode;
}) {
  const toneClass =
    tone === 'red'
      ? 'border-[#8A2B1B] bg-[#8A2B1B]/8'
      : tone === 'amber'
        ? 'border-[#B7791F] bg-[#B7791F]/8'
        : 'border-[rgba(17,17,17,.12)] bg-[#FBF8F0]';
  const iconColor = tone === 'red' ? '#8A2B1B' : tone === 'amber' ? '#B7791F' : '#4A4638';
  return (
    <div className={`flex min-w-0 flex-col rounded-[12px] border p-3 ${toneClass}`} aria-label={title}>
      <span
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[rgba(17,17,17,.12)] bg-white"
        style={{ color: iconColor }}
        title={title}
      >
        {icon}
      </span>
      <div className="flex flex-1 flex-col justify-center gap-2 pt-2">{children}</div>
    </div>
  );
}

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
  const isPir = Boolean(state.presence);
  const isPersonNear = Boolean(state.person_near);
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

      <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Monitor className="h-4 w-4 text-[#111111]" />
              OLED {text(state.room_name)} • {state.node_id}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <OledPanel
              title={`OLED ${text(state.room_name)} · ${state.node_id ?? 'classroom_a101'}`}
              lines={[
                { label: 'Trạng thái', value: text(state.status) },
                { label: 'Môn học', value: text(state.subject) },
                { label: 'Giảng viên', value: text(state.teacher) },
                { label: 'Sĩ số', value: text(state.students) },
                { label: 'Có người (PIR)', value: isPir ? 'Có người' : 'Không' },
                { label: 'Có người ở cửa', value: isPersonNear ? `Có (${state.distance_cm == null ? 'HC-SR04' : `${formatValue(state.distance_cm, 0)} cm`})` : 'Không' },
                { label: 'Báo cháy', value: hasFlame ? 'CÓ CHÁY!' : 'An toàn' },
                { label: 'Không khí', value: state.air_quality != null ? `${formatValue(state.air_quality, 0)}` : 'N/A' },
                { label: 'Khoảng cách', value: state.distance_cm != null ? `${formatValue(state.distance_cm, 0)} cm` : 'N/A' },
                { label: 'Đèn / Quạt / Cửa', value: `${text(state.light_state)} / ${text(state.fan_state)} / ${text(state.door_state)}` },
                { label: 'Chế độ', value: text(state.device_mode) },
              ]}
              footnote={`Cập nhật lúc ${formatDate(state.updated_at)} · Node ${text(state.node_status)}. OLED preview dựa trên telemetry frontend đang nhận; lệnh/voice ACK vẫn gửi qua MQTT+topic hiện có.`}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={text(state.node_status).toLowerCase() === 'online' ? 'green' : 'red'}>
                <Radio className="mr-1 h-3 w-3" />
                {text(state.node_status)}
              </Badge>
              <Badge tone={statusTone(text(state.status))}>{text(state.status)}</Badge>
              {hasFlame && <Badge tone="red" dot>CẢNH BÁO CHÁY</Badge>}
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
          <CardContent className="space-y-2.5">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4 [&>*]:min-w-0">
              <SensorTile title="MQ135" icon={<Activity className="h-4 w-4" />}>
                <div className="flex justify-center">
                  <SemiCircularGauge
                    value={state.air_quality == null ? null : Number(state.air_quality)}
                    min={0}
                    max={100}
                    label="MQ135 0–100"
                    size={132}
                  />
                </div>
              </SensorTile>
              <SensorTile title="HC-SR04" icon={<Ruler className="h-4 w-4" />} tone={isPersonNear ? 'amber' : 'neutral'}>
                <p className="flex items-baseline gap-1 tabular-nums leading-none">
                  <span className="text-[30px] font-extrabold text-[#111111]">
                    {state.distance_cm == null ? 'N/A' : formatValue(state.distance_cm, 0)}
                  </span>
                  {state.distance_cm != null && <span className="text-[13px] font-bold text-[#4A4638]">cm</span>}
                </p>
                <LinearGauge
                  hideValue
                  value={state.distance_cm == null ? null : Number(state.distance_cm)}
                  min={0}
                  max={400}
                  color={isPersonNear ? '#B7791F' : '#2563A8'}
                  markers={[{ at: PERSON_NEAR_CM, label: `ngưỡng ${PERSON_NEAR_CM} cm` }]}
                />
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: isPersonNear ? '#B7791F' : '#8A8371' }}
                  />
                  <span className="text-[15px] font-extrabold text-[#111111]">
                    {isPersonNear ? 'Có người' : 'Không'}
                  </span>
                </div>
              </SensorTile>
              <SensorTile
                title="PIR"
                icon={<UserCheck className="h-4 w-4" />}
                tone={isPir ? 'amber' : 'neutral'}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: isPir ? '#B7791F' : '#8A8371' }}
                  />
                  <span className="text-[15px] font-extrabold text-[#111111]">
                    {isPir ? 'Có người' : 'Không'}
                  </span>
                </div>
              </SensorTile>
              <SensorTile
                title="Lửa"
                icon={<Flame className="h-4 w-4" />}
                tone={hasFlame ? 'red' : 'neutral'}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: hasFlame ? '#8A2B1B' : '#1F7A4D' }}
                  />
                  <span className="text-[15px] font-extrabold text-[#111111]">
                    {hasFlame ? 'CÓ CHÁY!' : 'An toàn'}
                  </span>
                </div>
              </SensorTile>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 [&>*]:min-w-0">
              <LightIndicator on={isLightOn} hint="Đèn phòng A101" />
              <FanIndicator on={isFanOn} hint="Quạt thông gió" />
              <DoorIndicator open={isDoorOpen} hint="Cửa / servo MG996R" />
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

      <Card className="mt-2.5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#4A4638]" />
            Cập nhật nội dung bài học
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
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
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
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

      <Card className="mt-2.5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sticker name="robot" size={22} />
            Trợ lý giọng nói trên web
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5 text-sm">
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
