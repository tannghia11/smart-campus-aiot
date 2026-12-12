export interface VoiceIntent {
  intent: 'SET_DEVICE' | 'SET_SCENE' | 'GET_SENSOR' | 'SET_MODE';
  cmd: 'light' | 'fan' | 'door' | 'scene' | 'report' | 'mode';
  state?: 'on' | 'off' | 'open' | 'closed';
  scene?: string;
  device?: string;
  mode?: 'auto' | 'manual';
}

export interface VoiceAck {
  result?: unknown;
  message?: unknown;
  data?: unknown;
}

const SCENE_LABEL: Record<string, string> = {
  IN_CLASS: 'đang học',
  BREAK: 'giải lao',
  EMPTY: 'phòng trống',
  WAITING: 'chờ lớp',
  MAINTENANCE: 'bảo trì',
};

function stripAccents(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function includesAny(text: string, words: string[]): boolean {
  return words.some((word) => text.includes(word));
}

export function parseVoiceIntent(raw: string): VoiceIntent | null {
  const text = stripAccents(raw);
  const setOn = includesAny(text, ['bat', 'mo', 'len']);
  const setOff = includesAny(text, ['tat', 'dong', 'giam', 'ngung']);
  const wantsLight = text.includes('den') && !text.includes('dien');
  const wantsFan = text.includes('quat');
  const wantsDoor = text.includes('cua');

  if (wantsDoor && (setOn || setOff)) {
    return {
      intent: 'SET_DEVICE',
      cmd: 'door',
      state: setOn ? 'open' : 'closed',
    };
  }

  if ((wantsLight || wantsFan) && (setOn || setOff)) {
    if (wantsLight && wantsFan) return null;
    return {
      intent: 'SET_DEVICE',
      cmd: wantsLight ? 'light' : 'fan',
      state: setOn ? 'on' : 'off',
    };
  }

  if (includesAny(text, ['bat dau lop', 'vao lop', 'dang hoc', 'bat dau giang'])) {
    return { intent: 'SET_SCENE', cmd: 'scene', scene: 'IN_CLASS' };
  }
  if (includesAny(text, ['nghi giai lao', 'nghi giua gio', 'tam nghi'])) {
    return { intent: 'SET_SCENE', cmd: 'scene', scene: 'BREAK' };
  }
  if (includesAny(text, ['ket thuc lop', 'tan hoc', 'ra ve', 'phong trong'])) {
    return { intent: 'SET_SCENE', cmd: 'scene', scene: 'EMPTY' };
  }
  if (text.includes('bao tri')) {
    return { intent: 'SET_SCENE', cmd: 'scene', scene: 'MAINTENANCE' };
  }

  if (includesAny(text, ['co nguoi', 'nguoi', 'chuyen dong'])) {
    return { intent: 'GET_SENSOR', cmd: 'report', device: 'presence' };
  }
  if (includesAny(text, ['chay', 'lua', 'hoa hoan'])) {
    return { intent: 'GET_SENSOR', cmd: 'report', device: 'flame' };
  }
  if (includesAny(text, ['khong khi', 'khoi'])) {
    return { intent: 'GET_SENSOR', cmd: 'report', device: 'air' };
  }
  if (includesAny(text, ['anh sang', 'sang'])) {
    return { intent: 'GET_SENSOR', cmd: 'report', device: 'light' };
  }
  if (text.includes('khoang cach')) {
    return { intent: 'GET_SENSOR', cmd: 'report', device: 'distance' };
  }

  if (includesAny(text, ['che do auto', 'che do tu dong'])) {
    return { intent: 'SET_MODE', cmd: 'mode', mode: 'auto' };
  }
  if (includesAny(text, ['che do manual', 'che do thu cong'])) {
    return { intent: 'SET_MODE', cmd: 'mode', mode: 'manual' };
  }

  return null;
}

function numeric(value: unknown): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '--';
  return String(Math.round(value * 10) / 10);
}

export function voiceAckReply(intent: VoiceIntent, ack: VoiceAck): string {
  const result = typeof ack.result === 'string' ? ack.result.toUpperCase() : '';
  if (result !== 'SUCCESS') {
    const message = typeof ack.message === 'string' && ack.message.trim() ? ack.message : 'Node khong xac nhan';
    return `Lệnh không thành công: ${message}`;
  }

  if (intent.intent === 'SET_DEVICE') {
    if (intent.cmd === 'door') {
      return `Đã ${intent.state === 'open' ? 'mở' : 'đóng'} cửa.`;
    }
    return `Đã ${intent.state === 'on' ? 'bật' : 'tắt'} ${intent.cmd === 'light' ? 'đèn' : 'quạt'}.`;
  }
  if (intent.intent === 'SET_SCENE') {
    const label = SCENE_LABEL[intent.scene ?? ''] ?? intent.scene ?? 'mới';
    return `Đã chuyển sang cảnh ${label}.`;
  }
  if (intent.intent === 'SET_MODE') {
    return `Đã chuyển chế độ ${intent.mode === 'auto' ? 'tự động' : 'thủ công'}.`;
  }

  const data = ack.data && typeof ack.data === 'object' ? (ack.data as Record<string, unknown>) : {};
  if (intent.device === 'presence') return data.presence ? 'Phòng hiện đang có người.' : 'Phòng hiện không có người.';
  if (intent.device === 'flame') return data.flame ? 'Cảnh báo: phát hiện có cháy!' : 'An toàn, không phát hiện cháy.';
  if (intent.device === 'air') return `Chỉ số không khí hiện tại ${numeric(data.air)} trên 100.`;
  if (intent.device === 'light') return `Ánh sáng hiện tại ${numeric(data.lux)} lux.`;
  if (intent.device === 'distance') return `Khoảng cách hiện tại ${numeric(data.distance_cm)} cm.`;

  return typeof ack.message === 'string' && ack.message.trim() ? ack.message : 'Đã thực hiện lệnh.';
}
