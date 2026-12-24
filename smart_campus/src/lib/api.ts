import type {
  ClassroomCommandResult,
  ClassroomControlBody,
  ClassroomDeviceBody,
  ClassroomListResponse,
  ClassroomStateResponse,
} from '@/types/campus';

const DEFAULT_API_URL = 'http://127.0.0.1:8000';
export const TOKEN_STORAGE_KEY = 'smart-campus-token';
export const USER_STORAGE_KEY = 'smart-campus-user';

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL;

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setToken(token: string): void {
  window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearToken(): void {
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  window.localStorage.removeItem(USER_STORAGE_KEY);
}

function buildUrl(path: string, params?: Record<string, string | number | boolean | undefined | null>): string {
  const url = new URL(`${API_BASE_URL.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`);
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
  }
  return url.toString();
}

async function request<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH',
  path: string,
  options: { params?: Record<string, string | number | boolean | undefined | null>; body?: unknown } = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.params), {
      method,
      headers,
      cache: 'no-store',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError('Không thể kết nối tới máy chủ API. Vui lòng kiểm tra BACKEND.', 0);
  }

  if (!response.ok) {
    let message = `Yêu cầu thất bại (${response.status}).`;
    let hasDetail = false;
    try {
      const payload: unknown = await response.json();
      if (payload && typeof payload === 'object') {
        const detail = (payload as { detail?: unknown }).detail;
        if (typeof detail === 'string') {
          message = detail;
          hasDetail = true;
        } else if (Array.isArray(detail)) {
          message = detail
            .map((item) => (item && typeof item === 'object' ? String((item as { msg?: unknown }).msg ?? '') : String(item)))
            .filter(Boolean)
            .join('; ');
        }
      }
    } catch {
      // keep the status-based fallback message
    }
    if (!hasDetail && response.status === 401) message = 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.';
    if (!hasDetail && response.status === 403) message = 'Bạn không có quyền thực hiện thao tác này.';
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  get: <T>(path: string, params?: Record<string, string | number | boolean | undefined | null>) =>
    request<T>('GET', path, { params }),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, { body }),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, { body }),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, { body }),
  delete: <T>(path: string) => request<T>('DELETE', path),
  classroom: {
    list: () => request<ClassroomListResponse>('GET', '/api/classroom'),
    get: (roomId: string) =>
      request<ClassroomStateResponse>('GET', `/api/classroom/${encodeURIComponent(roomId)}`),
    control: (roomId: string, body: ClassroomControlBody) =>
      request<ClassroomCommandResult>('POST', `/api/classroom/${encodeURIComponent(roomId)}/control`, { body }),
    device: (roomId: string, body: ClassroomDeviceBody) =>
      request<ClassroomCommandResult>('POST', `/api/classroom/${encodeURIComponent(roomId)}/device`, { body }),
  },
};

export function toErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Lỗi không xác định.';
}
