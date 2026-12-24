'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, clearToken, getToken, setToken, toErrorMessage, USER_STORAGE_KEY } from '@/lib/api';
import type { AuthResponse, CampusUser, RegisterResponse } from '@/types/campus';

interface AuthContextValue {
  user: CampusUser | null;
  token: string | null;
  ready: boolean;
  canControl: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string) => Promise<RegisterResponse>;
  verifyEmail: (email: string, code: string) => Promise<AuthResponse>;
  resendOtp: (email: string) => Promise<RegisterResponse>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredUser(): CampusUser | null {
  try {
    const raw = window.localStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CampusUser) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setTokenState] = useState<string | null>(null);
  const [user, setUser] = useState<CampusUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const storedToken = getToken();
    if (!storedToken) {
      clearToken();
      setReady(true);
      return;
    }

    setTokenState(storedToken);
    setUser(readStoredUser());
    setReady(true);

    api
      .get<CampusUser>('/api/auth/me')
      .then((current) => {
        setUser(current);
        window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(current));
      })
      .catch(() => {
        clearToken();
        setTokenState(null);
        setUser(null);
      });
  }, []);

  const persistSession = useCallback((response: AuthResponse) => {
    setToken(response.access_token);
    window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(response.user));
    setTokenState(response.access_token);
    setUser(response.user);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      try {
        const response = await api.post<AuthResponse>('/api/auth/login', { email, password });
        persistSession(response);
      } catch (error) {
        throw new Error(toErrorMessage(error));
      }
    },
    [persistSession]
  );

  const register = useCallback(
    async (fullName: string, email: string, password: string): Promise<RegisterResponse> => {
      try {
        const response = await api.post<RegisterResponse>('/api/auth/register', {
          full_name: fullName,
          email,
          password,
        });
        if (response.access_token && response.user) {
          persistSession(response as AuthResponse);
        }
        return response;
      } catch (error) {
        throw new Error(toErrorMessage(error));
      }
    },
    [persistSession]
  );

  const verifyEmail = useCallback(
    async (email: string, code: string): Promise<AuthResponse> => {
      try {
        const response = await api.post<AuthResponse>('/api/auth/verify', { email, code });
        persistSession(response);
        return response;
      } catch (error) {
        throw new Error(toErrorMessage(error));
      }
    },
    [persistSession]
  );

  const resendOtp = useCallback(async (email: string): Promise<RegisterResponse> => {
    try {
      return await api.post<RegisterResponse>('/api/auth/resend', { email });
    } catch (error) {
      throw new Error(toErrorMessage(error));
    }
  }, []);

  const logout = useCallback(() => {
    clearToken();
    setTokenState(null);
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      ready,
      canControl: user?.role === 'admin' || user?.role === 'staff',
      login,
      register,
      verifyEmail,
      resendOtp,
      logout,
    }),
    [user, token, ready, login, register, verifyEmail, resendOtp, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
