'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/providers/AuthProvider';
import { loginSchema, registerSchema, type LoginInput, type RegisterInput } from '@/lib/validations/auth.schema';

type AuthMode = 'login' | 'register';

function AuthShell({ children, mode, onSwitch }: { children: ReactNode; mode: AuthMode; onSwitch: (mode: AuthMode) => void }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-[#FFFFFF]">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#111111] text-sm font-bold text-white">
            SC
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#111111]">
              Smart Campus AIoT OS
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Hệ sinh thái Quản trị Trường Đại học Thông minh
            </p>
          </div>
        </div>

        <div className="mb-6 inline-flex w-full rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-[#FFFFFF]">
          {([
            ['login', 'Đăng nhập'],
            ['register', 'Tạo tài khoản'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onSwitch(id)}
              aria-pressed={mode === id}
              className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === id
                  ? 'bg-[#111111] text-white'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {children}
      </div>
    </main>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="mb-4 flex items-start gap-2 rounded-lg border border-[#8A2B1B]/40 bg-[#8A2B1B]/10 p-3 text-sm text-[#8A2B1B]">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function LoginPanel({ urlError, onSuccess }: { urlError: string | null; onSuccess: () => void }) {
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    try {
      await login(values.email, values.password);
      onSuccess();
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Không thể đăng nhập.');
    }
  };

  return (
    <>
      {(serverError || urlError) && <ErrorBanner message={serverError ?? urlError ?? ''} />}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <Label htmlFor="login-email">Email</Label>
          <Input id="login-email" type="email" autoComplete="email" placeholder="you@example.com" className="mt-1.5" {...register('email')} />
          {errors.email && <p className="mt-1 text-xs text-[#8A2B1B]">{errors.email.message}</p>}
        </div>
        <div>
          <Label htmlFor="login-password">Mật khẩu</Label>
          <div className="relative mt-1.5">
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              className="pr-11"
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              aria-pressed={showPassword}
              className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-[#8A8371] hover:bg-[#FBF8F0] hover:text-[#111111]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && <p className="mt-1 text-xs text-[#8A2B1B]">{errors.password.message}</p>}
        </div>
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Đăng nhập
        </Button>
      </form>

      {process.env.NEXT_PUBLIC_DEMO_MODE === '1' && (
        <>
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[rgba(17,17,17,.14)]" />
            <span className="text-xs text-[#8A8371]">HOẶC</span>
            <div className="h-px flex-1 bg-[rgba(17,17,17,.14)]" />
          </div>

          <Button type="button" variant="outline" className="w-full cursor-default text-xs" title="Chỉ hiện khi bật NEXT_PUBLIC_DEMO_MODE=1">
            <ShieldCheck className="h-4 w-4 text-[#111111]" />
            Tài khoản admin: admin@campus.edu.vn / admin123
          </Button>
        </>
      )}
    </>
  );
}

function RegisterPanel({ onSuccess }: { onSuccess: () => void }) {
  const { register: registerAccount } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (values: RegisterInput) => {
    setServerError(null);
    setSuccessMessage(null);
    try {
      await registerAccount(values.fullName, values.email, values.password);
      setSuccessMessage('Đã tạo tài khoản sinh viên. Chào mừng đến với Smart Campus AIoT OS!');
      onSuccess();
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Không thể tạo tài khoản.');
    }
  };

  return (
    <>
      {serverError && <ErrorBanner message={serverError} />}
      {successMessage && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-[#111111]/40 bg-[#111111]/10 p-3 text-sm text-[#111111]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <Label htmlFor="register-name">Họ tên</Label>
          <Input id="register-name" autoComplete="name" placeholder="Nguyễn Văn A" className="mt-1.5" {...register('fullName')} />
          {errors.fullName && <p className="mt-1 text-xs text-[#8A2B1B]">{errors.fullName.message}</p>}
        </div>
        <div>
          <Label htmlFor="register-email">Email</Label>
          <Input id="register-email" type="email" autoComplete="email" placeholder="you@example.com" className="mt-1.5" {...register('email')} />
          {errors.email && <p className="mt-1 text-xs text-[#8A2B1B]">{errors.email.message}</p>}
        </div>
        <div>
          <Label htmlFor="register-password">Mật khẩu</Label>
          <Input id="register-password" type="password" autoComplete="new-password" placeholder="••••••••" className="mt-1.5" {...register('password')} />
          {errors.password && <p className="mt-1 text-xs text-[#8A2B1B]">{errors.password.message}</p>}
        </div>
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Tạo tài khoản
        </Button>
      </form>
    </>
  );
}

export function UnifiedAuth() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [urlError, setUrlError] = useState<string | null>(null);

  useEffect(() => {
    const error = new URLSearchParams(window.location.search).get('error');
    setUrlError(error ? 'Xác thực không thành công. Vui lòng thử lại.' : null);
  }, []);

  return (
    <AuthShell mode={mode} onSwitch={setMode}>
      {mode === 'login' ? (
        <LoginPanel urlError={urlError} onSuccess={() => undefined} />
      ) : (
        <RegisterPanel onSuccess={() => undefined} />
      )}
    </AuthShell>
  );
}
