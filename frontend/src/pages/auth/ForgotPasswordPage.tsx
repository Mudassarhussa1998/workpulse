import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import { Zap, ArrowLeft } from 'lucide-react';
import { authApi } from '../../api/auth';
import { Spinner } from '../../components/ui/Spinner';

const schema = z.object({ email: z.string().email('Invalid email address') });
type FormData = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormData) => {
    try {
      await authApi.forgotPassword(values.email);
    } catch {
      // Always show success (anti-enumeration)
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
          <h2 className="text-base font-semibold text-gray-900 mb-1">Reset password</h2>
          <p className="text-xs text-gray-500 mb-5">
            Enter your email and we'll send a reset link
          </p>

          {isSubmitSuccessful ? (
            <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-3 text-sm text-green-700">
              Check your email for a reset link.
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
              <div>
                <label className="label">Email</label>
                <input
                  {...register('email')}
                  type="email"
                  className="input"
                  placeholder="you@company.com"
                />
                {errors.email && <p className="error-text">{errors.email.message}</p>}
              </div>
              <button type="submit" disabled={isSubmitting} className="btn-primary w-full justify-center">
                {isSubmitting ? <Spinner size="sm" /> : 'Send reset link'}
              </button>
            </form>
          )}
        </div>

        <Link to="/login" className="flex items-center justify-center gap-1 text-xs text-gray-500 hover:text-gray-700 mt-4">
          <ArrowLeft size={12} /> Back to sign in
        </Link>
      </div>
    </div>
  );
}
