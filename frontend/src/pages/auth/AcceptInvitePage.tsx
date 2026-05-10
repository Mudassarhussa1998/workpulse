import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, Zap, CheckCircle, AlertCircle, Loader } from 'lucide-react';
import toast from 'react-hot-toast';
import { authApi } from '../../api/auth';
import { Spinner } from '../../components/ui/Spinner';
import { getApiMessage } from '../../lib/utils';
import type { AxiosError } from 'axios';
import type { ApiResponse } from '../../types/api';

const schema = z
  .object({
    password: z.string().min(8, 'Minimum 8 characters'),
    confirm_password: z.string(),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  });
type FormData = z.infer<typeof schema>;

// Password strength checker
function PasswordStrength({ password }: { password: string }) {
  const checks = [
    { label: 'At least 8 characters', ok: password.length >= 8 },
    { label: 'Contains uppercase', ok: /[A-Z]/.test(password) },
    { label: 'Contains number', ok: /\d/.test(password) },
    { label: 'Contains special character', ok: /[^A-Za-z0-9]/.test(password) },
  ];
  const score = checks.filter((c) => c.ok).length;
  const bar = ['bg-red-400', 'bg-orange-400', 'bg-yellow-400', 'bg-green-400'][score - 1] ?? 'bg-gray-200';

  if (!password) return null;

  return (
    <div className="space-y-2 mt-2">
      <div className="flex gap-1">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`h-1 flex-1 rounded-full transition-colors ${i < score ? bar : 'bg-gray-200'}`}
          />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1">
        {checks.map((c) => (
          <div key={c.label} className={`flex items-center gap-1 text-[10px] ${c.ok ? 'text-green-600' : 'text-gray-400'}`}>
            <CheckCircle size={9} className={c.ok ? 'text-green-500' : 'text-gray-300'} />
            {c.label}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AcceptInvitePage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') ?? '';

  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [tokenValid, setTokenValid] = useState<'checking' | 'valid' | 'invalid'>('checking');
  const [inviteInfo, setInviteInfo] = useState<{ full_name: string; email: string; role: string } | null>(null);
  const [success, setSuccess] = useState(false);

  // Validate token on mount — try to decode basic info from it
  // The backend will validate fully on submit; we just check it exists
  useEffect(() => {
    if (!token) {
      setTokenValid('invalid');
      return;
    }
    // Optimistically mark valid — backend will reject on submit if expired
    setTokenValid('valid');
    // Try to extract invite info from token (JWT decode without verify)
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      if (payload.full_name || payload.email) {
        setInviteInfo({
          full_name: payload.full_name ?? '',
          email: payload.email ?? '',
          role: payload.role ?? '',
        });
      }
    } catch {
      // Token isn't a JWT or has no readable payload — that's fine
    }
  }, [token]);

  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const passwordValue = watch('password', '');

  const onSubmit = async (values: FormData) => {
    try {
      await authApi.acceptInviteNew(token, values.password, values.confirm_password);
      setSuccess(true);
      toast.success('Account activated! You can now sign in.');
    } catch (err) {
      const e = err as AxiosError<ApiResponse<unknown>>;
      const msg = getApiMessage(e);
      const lower = msg.toLowerCase();
      if (lower.includes('expired')) {
        setError('root', { message: 'This invite link has expired. Ask your manager to resend it.' });
      } else if (lower.includes('used') || lower.includes('already')) {
        setError('root', { message: 'This invite link has already been used. Try signing in.' });
      } else if (lower.includes('invalid') || lower.includes('token')) {
        setError('root', { message: 'Invalid invite link. Please request a new one.' });
      } else {
        setError('root', { message: msg });
      }
    }
  };

  // ── No token ──────────────────────────────────────────────────────────────
  if (!token) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="w-full max-w-sm card p-8 text-center space-y-3">
          <AlertCircle size={32} className="text-red-400 mx-auto" />
          <p className="text-sm font-semibold text-gray-900">Invalid invite link</p>
          <p className="text-xs text-gray-500">No token found in the URL. Check your email for the correct link.</p>
          <Link to="/login" className="btn-secondary w-full justify-center mt-2">Back to sign in</Link>
        </div>
      </div>
    );
  }

  // ── Checking ──────────────────────────────────────────────────────────────
  if (tokenValid === 'checking') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader size={24} className="text-primary-500 animate-spin" />
      </div>
    );
  }

  // ── Success ───────────────────────────────────────────────────────────────
  if (success) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="w-full max-w-sm card p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mx-auto">
            <CheckCircle size={28} className="text-green-500" />
          </div>
          <div>
            <p className="text-base font-semibold text-gray-900">Account activated!</p>
            {inviteInfo?.full_name && (
              <p className="text-sm text-gray-500 mt-1">Welcome, {inviteInfo.full_name}.</p>
            )}
            <p className="text-xs text-gray-400 mt-1">You can now sign in with your email and new password.</p>
          </div>
          <button onClick={() => navigate('/login')} className="btn-primary w-full justify-center">
            Go to sign in
          </button>
        </div>
      </div>
    );
  }

  // ── Main form ─────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="w-8 h-8 rounded-lg bg-primary-500 flex items-center justify-center">
            <Zap size={16} className="text-white" />
          </div>
          <span className="text-lg font-semibold text-gray-900">WorkPulse</span>
        </div>

        <div className="card p-6">
          <h2 className="text-base font-semibold text-gray-900 mb-1">Set your password</h2>
          <p className="text-xs text-gray-500 mb-5">
            You've been invited to WorkPulse. Create a password to activate your account.
          </p>

          {/* Pre-filled invite info (if decodable from token) */}
          {inviteInfo && (inviteInfo.full_name || inviteInfo.email) && (
            <div className="mb-5 p-3 bg-primary-50 border border-primary-100 rounded-lg space-y-1">
              {inviteInfo.full_name && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500">Name</span>
                  <span className="font-medium text-gray-800">{inviteInfo.full_name}</span>
                </div>
              )}
              {inviteInfo.email && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500">Email</span>
                  <span className="font-medium text-gray-800">{inviteInfo.email}</span>
                </div>
              )}
              {inviteInfo.role && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500">Role</span>
                  <span className="font-medium text-gray-800 capitalize">{inviteInfo.role.replace('_', ' ')}</span>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            {errors.root && (
              <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2.5 flex items-start gap-2 text-xs text-red-600">
                <AlertCircle size={13} className="shrink-0 mt-0.5" />
                {errors.root.message}
              </div>
            )}

            {/* Password */}
            <div>
              <label className="label">Password *</label>
              <div className="relative">
                <input
                  {...register('password')}
                  type={showPw ? 'text' : 'password'}
                  className="input pr-10"
                  placeholder="Create a strong password"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                >
                  {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              {errors.password && <p className="error-text">{errors.password.message}</p>}
              <PasswordStrength password={passwordValue} />
            </div>

            {/* Confirm password */}
            <div>
              <label className="label">Confirm password *</label>
              <div className="relative">
                <input
                  {...register('confirm_password')}
                  type={showConfirm ? 'text' : 'password'}
                  className="input pr-10"
                  placeholder="Repeat your password"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  aria-label={showConfirm ? 'Hide password' : 'Show password'}
                >
                  {showConfirm ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              {errors.confirm_password && <p className="error-text">{errors.confirm_password.message}</p>}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary w-full justify-center py-2.5"
            >
              {isSubmitting ? <Spinner size="sm" /> : 'Activate Account'}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-gray-400 mt-4">
          Already have an account?{' '}
          <Link to="/login" className="text-primary-600 hover:text-primary-700 font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
