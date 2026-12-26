export type CampusRole = 'admin' | 'staff' | 'student';

export interface CampusUser {
  id: string | number;
  email: string;
  full_name: string;
  role: CampusRole;
  status: 'active' | 'blocked';
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: CampusUser;
}

export interface AuthAccountItem {
  id: string | number;
  email: string;
  full_name: string;
  role: 'admin' | 'staff' | 'student';
  status: 'active' | 'blocked' | 'pending';
  created_at?: string | null;
  updated_at?: string | null;
}

export interface AuthAccountsResponse {
  items: AuthAccountItem[];
  total: number;
  admins: number;
  pending: number;
  blocked: number;
}

export interface RegisterResponse {
  verification_required: boolean;
  email: string;
  email_sent?: boolean;
  dev_code?: string;
  message?: string;
  access_token?: string;
  user?: CampusUser;
  token_type?: string;
}

export interface MqttStatus {
  connected: boolean;
  broker: string;
  client_id: string;
  qos: number;
  published: number;
  received: number;
  errors: number;
  reconnects: number;
  last_error: string | null;
}

export interface DatabaseStatus {
  host: string;
  name: string;
  user: string;
}

export interface SystemStatus {
  app: string;
  mqtt: MqttStatus;
  database: DatabaseStatus;
  uptime_seconds: number;
  started_at: string;
  counts: Record<string, number>;
  nodes_online: number;
  nodes_total: number;
  dashboards_connected: number;
  server_time: string;
}

export interface CampusNode {
  node_id: string;
  name: string;
  role: string;
  location: string;
  firmware: string;
  ip_address: string;
  mac_address: string;
  rssi: number | null;
  status: string;
  uptime_seconds: number;
  free_heap: number | null;
  last_seen: string | null;
}

export interface NodesResponse {
  items: CampusNode[];
}

export interface AlertItem {
  id: string | number;
  code?: string;
  level: string;
  subsystem: string;
  node_id: string;
  message: string;
  acknowledged: boolean;
  created_at: string;
  acknowledged_at?: string | null;
  acknowledged_by?: string | null;
}

export interface AlertsResponse {
  counts: { total: number; unacknowledged: number; critical: number; warning: number };
  /** Tong so canh bao khop bo loc hien tai (dung cho phan trang) */
  filtered?: number;
  items: AlertItem[];
}

export interface ControlLogItem {
  id: string | number;
  node_id: string;
  command: string;
  payload: string | Record<string, unknown> | null;
  source: string;
  result: string;
  issued_at: string;
}

export interface ControlLogResponse {
  items: ControlLogItem[];
}

export interface ParkingNodeInfo {
  node_id: string;
  name: string;
  status: string | null;
  firmware: string | null;
  ip_address: string | null;
  mac_address: string | null;
  rssi: number | null;
  last_seen: string | null;
}

export interface ParkingFireStatus {
  status: 'alarm' | 'safe' | 'unknown';
  code: string | null;
  message: string | null;
  created_at: string | null;
  acknowledged?: boolean | null;
}

export interface ParkingCardItem {
  uid: string;
  plate: string;
  inside: boolean;
}

export interface ParkingCardsResponse {
  node_id: string;
  pending_uid: string | null;
  max_cards: number;
  cards: ParkingCardItem[];
  updated_at?: string | null;
}

export interface ParkingLcdState {
  node_id?: string;
  page?: number;
  lines?: string[];
  light_pct?: number | null;
  light_ok?: number | null;
  light_level?: string | null;
  occupied?: number | null;
  available?: number | null;
  led_xanh?: number | null;
  led_do?: number | null;
  coi?: number | null;
  ir_vao?: number | null;
  ir_ra?: number | null;
  registered_cards?: number | null;
  updated_at?: string | null;
}

export interface ParkingConfigState {
  nguong_sang?: number | null;
  nguong_doi?: number | null;
  tg_hien_sang?: number | null;
  tg_giu_bai?: number | null;
  coi_dem?: boolean | null;
}

export interface Parking02Telemetry {
  temp?: number | null;
  hum?: number | null;
  temp_ok?: boolean | null;
  hum_ok?: boolean | null;
  gas?: number | null;
  gas_threshold?: number | null;
  gas_detected?: boolean | null;
  flame?: boolean | null;
  alarm?: boolean | null;
  led_red?: boolean | null;
  led_green?: boolean | null;
  buzzer?: boolean | null;
  updated_at?: string | null;
}

export interface ParkingSummary {
  parking02?: Parking02Telemetry | null;
  config?: ParkingConfigState | null;
  lcd?: ParkingLcdState | null;
  nodes?: ParkingNodeInfo[];
  fire?: ParkingFireStatus;
  inside_now: number;
  capacity: number;
  occupancy_pct: number;
  entries_today: number;
  exits_today: number;
  denied_today: number;
  revenue_today: number;
  by_user_type: Record<string, number>;
}

export interface ParkingLog {
  id: string | number;
  recorded_at?: string;
  event_time: string;
  entry_time?: string | null;
  exit_time?: string | null;
  duration_minutes?: number | null;
  fee?: number | null;
  note?: string | null;
  event: string;
  user_id?: string | null;
  user_code?: string | null;
  full_name?: string | null;
  department?: string | null;
  plate_number?: string | null;
  rfid_uid?: string | null;
  face_recognized?: boolean | string | null;
  auth_result?: string | null;
  barrier_status?: string | null;
}

export interface ParkingLogsResponse {
  total: number;
  items: ParkingLog[];
}

export interface OccupiedVehicle {
  id: string | number;
  plate_number: string;
  full_name?: string | null;
  user_code?: string | null;
  entry_time?: string | null;
  department?: string | null;
}

export interface OccupiedResponse {
  total: number;
  items: OccupiedVehicle[];
}

export interface ParkingUsersResponse {
  items: Array<{
    id: string | number;
    user_code: string;
    full_name: string;
    user_type: string;
    department?: string | null;
    plate_number?: string | null;
  }>;
}

export interface PoolSummary {
  node_id: string;
  gate_status: string;
  sprayer_state: string;
  mode?: string;
  person_detected: boolean;
  last_height_cm: number | null;
  last_pool_type: string | null;
  entries_today: number;
  granted_today: number;
  denied_today: number;
  small_today: number;
  large_today: number;
}

export interface PoolEntry {
  id: string | number;
  user_id?: string | number | null;
  full_name?: string | null;
  height_cm: number;
  pool_type: string;
  min_required_cm: number;
  access_result: string;
  gate_status: string;
  note?: string | null;
  recorded_at: string;
}

export interface ShowerLog {
  id: string | number;
  person_detected: boolean;
  sprayer_state: string;
  trigger_mode: string;
  recorded_at: string;
}

export interface PoolLogsResponse {
  total: number;
  entries: PoolEntry[];
  showers: ShowerLog[];
}

export interface GardenLatest {
  soil_moisture: number | null;
  temperature: number | null;
  humidity: number | null;
  light_intensity: number | null;
  water_level: number | null;
  pump_state: string;
  ir_detected?: boolean | null;
  fan_state?: string | null;
  fan_reason?: string | null;
  lcd_line1?: string | null;
  lcd_line2?: string | null;
  lcd_page?: number | null;
  recorded_at: string | null;
}

export interface GardenZone {
  node_id: string;
  zone_name: string;
  mode: string;
  pump_state: string;
  soil_threshold: number | null;
  last_watered_at: string | null;
  latest: GardenLatest | null;
}

export interface GardenSummary {
  zones: GardenZone[];
  thresholds: Record<string, number>;
}

export interface GardenHistoryItem {
  id: string | number;
  node_id: string;
  soil_moisture: number | null;
  temperature: number | null;
  humidity: number | null;
  light_intensity: number | null;
  water_level: number | null;
  pump_state?: string | null;
  ir_detected?: boolean | null;
  fan_state?: string | null;
  fan_reason?: string | null;
  lcd_line1?: string | null;
  lcd_line2?: string | null;
  lcd_page?: number | null;
  recorded_at: string;
}

export interface GardenHistoryResponse {
  items: GardenHistoryItem[];
}

export interface GardenLogItem {
  id: string | number;
  node_id: string;
  action: string;
  detail?: string | null;
  recorded_at: string;
}

export interface GardenLogsResponse {
  items: GardenLogItem[];
}

export interface CampusUserRecord {
  id: string | number;
  user_code: string;
  full_name: string;
  user_type: string;
  department: string | null;
  rfid_uid: string | null;
  plate_number: string | null;
  face_image: string | null;
  email: string | null;
  phone: string | null;
  status: string;
}

export interface UsersResponse {
  items: CampusUserRecord[];
}

export interface CampusSettings {
  pool_small_min_cm: number;
  pool_large_min_cm: number;
  garden_soil_min: number;
  garden_soil_max: number;
  garden_water_low: number;
  garden_water_high: number;
  garden_temp_high: number;
  garden_pump_max_seconds: number;
  garden_pump_cooldown: number;
  parking_warn_occupancy_pct: number;
}

export interface ClassroomState {
  room_id: string;
  node_id: string;
  room: string;
  room_name: string | null;
  status: string | null;
  subject: string | null;
  teacher: string | null;
  students: string | null;
  temp: number | null;
  humidity: number | null;
  light_state: string | null;
  fan_state: string | null;
  device_mode: string | null;
  air_quality: number | null;
  distance_cm: number | null;
  person_near: boolean | null;
  presence: boolean | null;
  flame_detected: boolean | null;
  door_state: string | null;
  node_status: string | null;
  last_seen: string | null;
  updated_at: string | null;
  topic?: string;
  delivered?: boolean;
}

export interface ClassroomListResponse {
  items: ClassroomState[];
}

export type ClassroomStateResponse = ClassroomState;

export interface ClassroomCommandResult {
  room_id: string;
  node_id?: string;
  command?: Record<string, unknown>;
  topic?: string;
  delivered: boolean;
}

export type ClassroomControlBody = Partial<
  Pick<
    ClassroomState,
    'status' | 'subject' | 'teacher' | 'students' | 'room_name'
  >
>;

export interface ClassroomDeviceBody {
  device: 'light' | 'fan' | 'door' | 'mode';
  state: 'on' | 'off' | 'open' | 'close' | 'closed' | 'auto' | 'manual';
  mode?: 'auto' | 'manual';
}
