import { LogOut, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { authApi } from '../../api/auth';
import { useAuthStore } from '../../stores/authStore';
import { NotificationBell } from './NotificationBell';

interface HeaderProps {
  title: string;
}

export function Header({ title }: HeaderProps) {
  const navigate = useNavigate();
  const { user, clearAuth } = useAuthStore();

  const logout = useMutation({
    mutationFn: () => {
      const refresh = localStorage.getItem('refresh_token') ?? '';
      return authApi.logout(refresh);
    },
    onSettled: () => {
      clearAuth();
      localStorage.removeItem('refresh_token');
      navigate('/login');
    },
    onError: () => toast.error('Logout failed'),
  });

  return (
    <header className="h-14 bg-white border-b border-gray-100 flex items-center justify-between px-6 shrink-0">
      <h1 className="text-sm font-semibold text-gray-900">{title}</h1>

      <div className="flex items-center gap-2">
        <NotificationBell />

        <button
          onClick={() => navigate('/profile')}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors text-xs font-medium"
        >
          <User size={14} />
          {user?.full_name}
        </button>

        <button
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
          className="p-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
          aria-label="Logout"
        >
          <LogOut size={16} />
        </button>
      </div>
    </header>
  );
}
