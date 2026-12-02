import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Sparkles, ArrowLeft } from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';
import { FloatingDecorations } from '@/components/common/FloatingDecorations';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { useUIStore } from '@/store/uiStore';
import type { AuthUser } from '@/types';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional(),
});

const registerSchema = z
  .object({
    fullName: z.string().min(2, 'Please enter your full name'),
    email: z.string().email('Please enter a valid email'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#FFF5F8] px-4 py-10">
      <FloatingDecorations />
      <Link
        to="/"
        className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-[#927A87] hover:text-[#D94F89] z-10"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to MySpace ୨୧
      </Link>

      <Card className="relative z-10 w-full max-w-md p-6 sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FCE4ED] text-[#D94F89] font-display text-xl font-bold border border-[#F2D7E2]">
            ୨୧
          </div>
          <h1 className="font-display text-2xl font-bold text-[#493641]">{title}</h1>
          <p className="mt-1 text-sm text-[#927A87]">{subtitle}</p>
        </div>
        {children}
      </Card>
    </div>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const addToast = useUIStore((s) => s.addToast);
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    setServerError('');
    try {
      const res = await api.post<{ token: string; user: AuthUser }>('/auth/login', {
        email: values.email,
        password: values.password,
      });
      setAuth(res.user, res.token);
      addToast({ title: 'Welcome back ୨୧', description: `Lovely to see you, ${res.user.fullName}!` });
      navigate('/dashboard');
    } catch (err) {
      setServerError((err as Error).message);
    }
  };

  return (
    <AuthShell title="Welcome back ୨୧" subtitle="Sign in to step back into your little world.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {serverError}
          </div>
        )}

        <Input
          label="Email"
          type="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register('email')}
        />

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          placeholder="••••••••"
          error={errors.password?.message}
          rightElement={
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="text-[#927A87] hover:text-[#D94F89]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
          {...register('password')}
        />

        <div className="flex items-center justify-between text-xs">
          <label className="flex items-center gap-2 text-[#927A87] cursor-pointer">
            <input
              type="checkbox"
              className="rounded border-[#F2D7E2] text-[#D94F89] focus:ring-[#D94F89]"
              {...register('rememberMe')}
            />
            Remember me
          </label>
          <Link to="/forgot-password" className="font-medium text-[#D94F89] hover:underline">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" className="w-full" isLoading={isSubmitting}>
          Sign In ୨୧
        </Button>

        <p className="text-center text-xs text-[#927A87] pt-2">
          New to MySpace?{' '}
          <Link to="/register" className="font-semibold text-[#D94F89] hover:underline">
            Create an account
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const addToast = useUIStore((s) => s.addToast);
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: z.infer<typeof registerSchema>) => {
    setServerError('');
    try {
      const res = await api.post<{ token: string; user: AuthUser }>('/auth/register', {
        fullName: values.fullName,
        email: values.email,
        password: values.password,
      });
      setAuth(res.user, res.token);
      addToast({ title: 'Account created ୨୧', description: 'Welcome to your personal sanctuary!' });
      navigate('/dashboard');
    } catch (err) {
      setServerError((err as Error).message);
    }
  };

  return (
    <AuthShell
      title="Create your MySpace ୨୧"
      subtitle="Your life, your goals, your little world."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {serverError}
          </div>
        )}

        <Input
          label="Full Name"
          placeholder="Aria Kapoor"
          error={errors.fullName?.message}
          {...register('fullName')}
        />

        <Input
          label="Email"
          type="email"
          placeholder="aria@example.com"
          error={errors.email?.message}
          {...register('email')}
        />

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          placeholder="Minimum 8 characters"
          error={errors.password?.message}
          rightElement={
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label="Toggle password"
              className="text-[#927A87] hover:text-[#D94F89]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
          {...register('password')}
        />

        <Input
          label="Confirm Password"
          type={showPassword ? 'text' : 'password'}
          placeholder="Re-enter your password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <Button type="submit" className="w-full" isLoading={isSubmitting}>
          <Sparkles className="h-4 w-4" />
          Create Account
        </Button>

        <p className="text-center text-xs text-[#927A87] pt-2">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#D94F89] hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [devToken, setDevToken] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post<{ message: string; devResetToken?: string }>(
        '/auth/forgot-password',
        { email },
      );
      setMessage(res.message);
      if (res.devResetToken) setDevToken(res.devResetToken);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Forgot Password" subtitle="We'll help you get back into MySpace.">
      <form onSubmit={handleRequest} className="space-y-4">
        <Input
          label="Registered Email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Button type="submit" className="w-full" isLoading={loading}>
          Request Reset Link
        </Button>
        {message && (
          <div className="rounded-xl bg-[#FCE4ED] p-3 text-xs text-[#493641] space-y-2">
            <p>{message}</p>
            {devToken && (
              <Link
                to={`/reset-password?token=${devToken}`}
                className="inline-block font-semibold text-[#D94F89] underline"
              >
                Continue to Reset Password →
              </Link>
            )}
          </div>
        )}
        <p className="text-center text-xs">
          <Link to="/login" className="text-[#D94F89] hover:underline">
            Back to login
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const params = new URLSearchParams(window.location.search);
  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const addToast = useUIStore((s) => s.addToast);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api.post('/auth/reset-password', { token, newPassword });
      addToast({ title: 'Password updated', description: 'Please sign in with your new password.' });
      navigate('/login');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Reset Password" subtitle="Choose a fresh secure password.">
      <form onSubmit={handleReset} className="space-y-4">
        {error && <p className="text-xs text-rose-600">{error}</p>}
        <Input
          label="Reset Token"
          required
          value={token}
          onChange={(e) => setToken(e.target.value)}
        />
        <Input
          label="New Password"
          type="password"
          required
          minLength={8}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
        <Button type="submit" className="w-full" isLoading={loading}>
          Update Password
        </Button>
      </form>
    </AuthShell>
  );
}
