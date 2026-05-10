import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import { authApi } from '../../api/auth';
import { Spinner } from '../../components/ui/Spinner';
import { getApiMessage } from '../../lib/utils';
import type { AxiosError } from 'axios';
import type { ApiResponse } from '../../types/api';

const schema = z
  .object({
    password: z.string().min(8, 'Minimum 8 characters'),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, {
    message: 'Passwords do not match',
    path: ['confirm'],
  });
type FormData = z.infer<typeof schema>;

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') ?? '';
  const [showPw, setShowPw] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormData) => {
    try {
      await authApi.resetPassword(token, values.password);
      toast.success('Password reset successfully');
      navigate('/login');
    } catch (err) {
      const e = err as AxiosError<ApiResponse<unknown>>;
      const msg = getApiMessage(e);
      if (msg.toLowerCase().includes('expired')) {
        setError('root', { message: 'Link expired. Please request a new one.' });
      } else if (msg.toLowerCase().includes('used')) {
        setError('root', { message: 'Link already used.' });
      } else {
        setError('root', { message: msg });
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="w-8 h-8 rounded-lg bg-primary-500 flex items-center justify-center">
            <Zap size={16} className="text-white" />
          </div>
          <span className="text-lg font-semibold text-gray-900">WorkPulse</span>
        </div>

        <div className="card p-6">
          <h2 className="text-base font-semibold text-gray-900 mb-1">Set new password</h2>
          <p className="text-xs text-gray-500 mb-5">Choose a strong password</p>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            {errors.root && (
              <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-xs text-red-600">
                {errors.root.message}
              </div>
            )}
            <div>
              <label className="label">New password</label>
              <div className="relative">
                <input
                  {...register('password')}
                  type={showPw ? 'text' : 'password'}
                  className="input pr-10"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                >
                  {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              {errors.password && <p className="error-text">{errors.password.message}</p>}
            </div>
            <div>
              <label className="label">Confirm password</label>
              <input
                {...register('confirm')}
                type="password"
                className="input"
                placeholder="••••••••"
              />
              {errors.confirm && <p className="error-text">{errors.confirm.message}</p>}
            </div>
            <button type="submit" disabled={isSubmitting} className="btn-primary w-full justify-center">
              {isSubmitting ? <Spinner size="sm" /> : 'Reset password'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
