import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import { usersApi } from '../../api/users';
import { authApi } from '../../api/auth';
import { useAuthStore } from '../../stores/authStore';
import { QUERY_KEYS } from '../../lib/queryClient';
import { Spinner } from '../../components/ui/Spinner';
import { extractApiErrors, getApiMessage } from '../../lib/utils';
import type { AxiosError } from 'axios';
import type { ApiResponse } from '../../types/api';

const profileSchema = z.object({
  full_name: z.string().min(1, 'Required'),
  phone: z.string().optional(),
  profile_picture: z
    .string()
    .optional()
    .refine((v) => !v || v.startsWith('http'), { message: 'Must be a valid URL' }),
  employment_start_date: z.string().optional(),
});
type ProfileForm = z.infer<typeof profileSchema>;

const pwSchema = z
  .object({
    old_password: z.string().min(1, 'Required'),
    new_password: z.string().min(8, 'Minimum 8 characters'),
    confirm: z.string(),
  })
  .refine((d) => d.new_password === d.confirm, {
    message: 'Passwords do not match',
    path: ['confirm'],
  });
type PwForm = z.infer<typeof pwSchema>;

export default function ProfilePage() {
  const qc = useQueryClient();
  const { setUser } = useAuthStore();
  const [showPw, setShowPw] = useState(false);

  const { data: user, isLoading } = useQuery({
    queryKey: QUERY_KEYS.me,
    queryFn: async () => (await usersApi.me()).data.data,
  });

  const {
    register: regProfile,
    handleSubmit: handleProfile,
    reset: resetProfile,
    setError: setProfileError,
    formState: { errors: profileErrors, isSubmitting: profileSubmitting },
  } = useForm<ProfileForm>({ resolver: zodResolver(profileSchema) });

  useEffect(() => {
    if (user) {
      resetProfile({
        full_name: user.full_name,
        phone: user.phone ?? '',
        profile_picture: user.profile_picture ?? '',
        employment_start_date: user.employment_start_date ?? '',
      });
    }
  }, [user, resetProfile]);

  const updateProfile = useMutation({
    mutationFn: (data: ProfileForm) => {
      // Strip empty strings — send undefined so the backend ignores unchanged optional fields
      const payload: Record<string, unknown> = { full_name: data.full_name };
      if (data.phone?.trim()) payload.phone = data.phone.trim();
      if (data.profile_picture?.trim()) payload.profile_picture = data.profile_picture.trim();
      if (data.employment_start_date?.trim()) payload.employment_start_date = data.employment_start_date.trim();
      return usersApi.updateMe(payload as Parameters<typeof usersApi.updateMe>[0]);
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.me });
      // Update persisted auth store so sidebar name refreshes immediately
      if (res.data.data) setUser(res.data.data);
      toast.success('Profile updated');
    },
    onError: (err: AxiosError<ApiResponse<unknown>>) => {
      const fieldErrors = extractApiErrors(err);
      if (Object.keys(fieldErrors).length) {
        Object.entries(fieldErrors).forEach(([k, v]) =>
          setProfileError(k as keyof ProfileForm, { message: v })
        );
      } else {
        toast.error(getApiMessage(err));
      }
    },
  });

  const {
    register: regPw,
    handleSubmit: handlePw,
    reset: resetPw,
    setError: setPwError,
    formState: { errors: pwErrors, isSubmitting: pwSubmitting },
  } = useForm<PwForm>({ resolver: zodResolver(pwSchema) });

  const changePw = useMutation({
    mutationFn: ({ old_password, new_password }: { old_password: string; new_password: string }) =>
      authApi.changePassword(old_password, new_password),
    onSuccess: () => {
      toast.success('Password changed');
      resetPw();
    },
    onError: (err: AxiosError<ApiResponse<unknown>>) => {
      const msg = getApiMessage(err);
      setPwError('old_password', { message: msg });
    },
  });

  if (isLoading) return <div className="flex justify-center py-12"><Spinner /></div>;

  return (
    <div className="max-w-lg space-y-6">
      {/* Profile */}
      <div className="card p-5">
        <h2 className="text-sm font-semibold text-gray-900 mb-4">Profile Information</h2>
        <form onSubmit={handleProfile((d) => updateProfile.mutate(d))} noValidate className="space-y-4">
          <div>
            <label className="label">Full Name *</label>
            <input {...regProfile('full_name')} className="input" />
            {profileErrors.full_name && <p className="error-text">{profileErrors.full_name.message}</p>}
          </div>
          <div>
            <label className="label">Phone</label>
            <input {...regProfile('phone')} className="input" placeholder="+1 555 000 0000" />
          </div>
          <div>
            <label className="label">Profile Picture URL</label>
            <input {...regProfile('profile_picture')} className="input" placeholder="https://..." />
            {profileErrors.profile_picture && <p className="error-text">{profileErrors.profile_picture.message}</p>}
          </div>
          <div>
            <label className="label">Employment Start Date</label>
            <input {...regProfile('employment_start_date')} type="date" className="input" />
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={profileSubmitting} className="btn-primary">
              {profileSubmitting ? <Spinner size="sm" /> : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>

      {/* Change Password */}
      <div className="card p-5">
        <h2 className="text-sm font-semibold text-gray-900 mb-4">Change Password</h2>
        <form onSubmit={handlePw((d) => changePw.mutate(d))} noValidate className="space-y-4">
          <div>
            <label className="label">Current Password *</label>
            <input {...regPw('old_password')} type="password" className="input" placeholder="••••••••" />
            {pwErrors.old_password && <p className="error-text">{pwErrors.old_password.message}</p>}
          </div>
          <div>
            <label className="label">New Password *</label>
            <div className="relative">
              <input {...regPw('new_password')} type={showPw ? 'text' : 'password'} className="input pr-10" placeholder="••••••••" />
              <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
            {pwErrors.new_password && <p className="error-text">{pwErrors.new_password.message}</p>}
          </div>
          <div>
            <label className="label">Confirm New Password *</label>
            <input {...regPw('confirm')} type="password" className="input" placeholder="••••••••" />
            {pwErrors.confirm && <p className="error-text">{pwErrors.confirm.message}</p>}
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={pwSubmitting} className="btn-primary">
              {pwSubmitting ? <Spinner size="sm" /> : 'Change Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
