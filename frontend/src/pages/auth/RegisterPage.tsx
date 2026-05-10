import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import { companiesApi } from '../../api/companies';
import { Spinner } from '../../components/ui/Spinner';
import { extractApiErrors, getApiMessage } from '../../lib/utils';
import type { AxiosError } from 'axios';
import type { ApiResponse } from '../../types/api';

const schema = z
  .object({
    company_name: z.string().min(1, 'Required').max(150),
    full_name: z.string().min(1, 'Required').max(255),
    email: z.string().email('Invalid email'),
    password: z.string().min(8, 'Minimum 8 characters'),
    confirm_password: z.string(),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  });
type FormData = z.infer<typeof schema>;

export default function RegisterPage() {
  const navigate = useNavigate();
  const [showPw, setShowPw] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormData) => {
    try {
      await companiesApi.register({
        company_name: values.company_name,
        full_name: values.full_name,
        email: values.email,
        password: values.password,
      });
      toast.success('Company registered! Please sign in.');
      navigate('/login');
    } catch (err) {
      const e = err as AxiosError<ApiResponse<unknown>>;
      if (e.response?.status === 409) {
        const fieldErrors = extractApiErrors(e);
        if (fieldErrors.company_name) {
          setError('company_name', { message: 'A company with this name already exists' });
        }
        if (fieldErrors.email) {
          setError('email', { message: 'This email is already registered' });
        }
      } else {
        toast.error(getApiMessage(e));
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
          <h2 className="text-base font-semibold text-gray-900 mb-1">Register company</h2>
          <p className="text-xs text-gray-500 mb-5">Create your workspace</p>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <div>
              <label className="label">Company name</label>
              <input {...register('company_name')} className="input" placeholder="Acme Corp" />
              {errors.company_name && <p className="error-text">{errors.company_name.message}</p>}
            </div>
            <div>
              <label className="label">Your full name</label>
              <input {...register('full_name')} className="input" placeholder="John Doe" />
              {errors.full_name && <p className="error-text">{errors.full_name.message}</p>}
            </div>
            <div>
              <label className="label">Email</label>
              <input {...register('email')} type="email" className="input" placeholder="you@company.com" />
              {errors.email && <p className="error-text">{errors.email.message}</p>}
            </div>
            <div>
              <label className="label">Password</label>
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
              <input {...register('confirm_password')} type="password" className="input" placeholder="••••••••" />
              {errors.confirm_password && <p className="error-text">{errors.confirm_password.message}</p>}
            </div>
            <button type="submit" disabled={isSubmitting} className="btn-primary w-full justify-center">
              {isSubmitting ? <Spinner size="sm" /> : 'Create company'}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-gray-500 mt-4">
          Already have an account?{' '}
          <Link to="/login" className="text-primary-600 hover:text-primary-700 font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
