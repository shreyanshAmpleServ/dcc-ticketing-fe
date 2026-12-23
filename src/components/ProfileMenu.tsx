// ProfileMenu.tsx
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Eye, EyeOff, Lock, LogOut, Settings, Sparkles, UserCircle } from 'lucide-react';
import {
  Button,
  DialogContent,
  DialogTitle,
  FormControl,
  FormLabel,
  Input,
  List,
  ListItemButton,
  Modal,
  ModalDialog,
  Stack
} from '@mui/joy';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { useAuth } from 'context/AuthContext'; // adjust path
import { changeUserPasswordFn } from 'services/users'; // adjust path
import { QuestionMarkRounded } from '@mui/icons-material';

export default function ProfileMenu() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [avatarError, setAvatarError] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const { user, logout, isLoading } = useAuth();

  const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(' ').trim() || 'User';
  const roleName = user?.user_role?.name || (user as { role_name?: string } | null)?.role_name || '';

  useEffect(() => {
    setAvatarError(false);
  }, [user?.avatar]);
  const initials =
    fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s: string) => s[0]?.toUpperCase())
      .join('') || 'U';

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const { mutate: changePassword, isPending: isUpdatingUser } = useMutation({
    mutationFn: changeUserPasswordFn,
    onSuccess: (res: any) => {
      toast.success(res?.message || 'Password updated');
      setPassword('');
      setConfirmPassword('');
      setShowPasswordModal(false);
      setIsOpen(false);
    },
    onError: () => toast.error('Failed to update profile')
  });

  const handleChangePassword = () => {
    setError('');

    if (!password || !confirmPassword) {
      setError('Please fill in all fields');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    changePassword({ id: user?.id, password_hash: password });
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // AuthContext logoutMutation.onError handles session cleanup and redirect
    } finally {
      setShowLogoutModal(false);
      setIsOpen(false);
    }
  };

  const openPasswordModal = () => {
    setError('');
    setPassword('');
    setConfirmPassword('');
    setShowPasswordModal(true);
    setIsOpen(false);
  };

  const openLogoutModal = () => {
    setShowLogoutModal(true);
    setIsOpen(false);
  };

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="flex items-center gap-2.5 cursor-pointer py-1 px-1.5 rounded-full hover:bg-slate-100/90 dark:hover:bg-white/[0.07] transition-colors text-left"
      >
        {user?.avatar && !avatarError ? (
          <img
            className="h-10 w-10 rounded-full object-cover border-2 border-white dark:border-indigo-200/25 shadow-[0_3px_12px_rgba(30,41,82,0.12)] shrink-0"
            src={user.avatar}
            alt={fullName}
            onError={() => setAvatarError(true)}
          />
        ) : (
          <div className="h-10 w-10 rounded-full bg-gradient-to-br from-[#e11d48] to-[#be123c] border-2 border-white dark:border-indigo-200/25 shadow-[0_3px_12px_rgba(225,29,72,0.22)] text-white flex items-center justify-center text-xs font-bold shrink-0">
            {initials}
          </div>
        )}
        <div className="hidden md:block leading-tight">
          <p className="dash-text-primary text-[13px] font-bold capitalize text-slate-900 max-w-[155px] truncate">
            {fullName}
          </p>
          {roleName && (
            <p className="dash-text-secondary text-[11px] font-medium text-slate-500 capitalize mt-0.5">
              {roleName}
            </p>
          )}
        </div>
        <ChevronDown
          size={16}
          strokeWidth={2.2}
          className={`hidden sm:block text-slate-600 dash-text-secondary ml-0.5 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-60 bg-white rounded-xl shadow-xl border border-slate-200 z-[60] overflow-hidden"
        >
          {/* User Identity Header */}
          <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-100">
            <p className="text-sm font-semibold text-slate-900 capitalize truncate">{fullName}</p>
            {user?.email && <p className="text-xs text-slate-500 truncate">{user.email}</p>}
          </div>

          <div className="max-h-80 overflow-y-auto p-1">
            <List sx={{ '--List-padding': '2px', '--ListItem-radius': '8px' } as any}>
              <ListItemButton
                sx={{ gap: 1.5, fontSize: '0.875rem' } as any}
                onClick={() => {
                  navigate('/profile');
                  setIsOpen(false);
                }}
              >
                <UserCircle size={17} />
                Profile
              </ListItemButton>
              <ListItemButton
                sx={{ gap: 1.5, fontSize: '0.875rem' } as any}
                onClick={() => {
                  navigate('/ai-assistant');
                  setIsOpen(false);
                }}
              >
                <Sparkles size={17} />
                Aiva Assistant
              </ListItemButton>
              <ListItemButton
                sx={{ gap: 1.5, fontSize: '0.875rem' } as any}
                onClick={() => {
                  navigate('/settings');
                  setIsOpen(false);
                }}
              >
                <Settings size={17} />
                Settings
              </ListItemButton>
              <ListItemButton onClick={openPasswordModal} sx={{ gap: 1.5, fontSize: '0.875rem' } as any}>
                <Lock size={17} />
                Change Password
              </ListItemButton>
              <div className="my-1 border-t border-slate-100" />
              <ListItemButton
                onClick={openLogoutModal}
                sx={
                  {
                    gap: 1.5,
                    fontSize: '0.875rem',
                    color: 'danger.500',
                    '&:hover': { bgcolor: 'danger.50' }
                  } as any
                }
              >
                <LogOut size={17} />
                Logout
              </ListItemButton>
            </List>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      <Modal open={showPasswordModal} onClose={() => setShowPasswordModal(false)}>
        <ModalDialog sx={{ maxWidth: 600, minWidth: 450, borderRadius: 'xl', p: 0, overflow: 'hidden' }}>
          <div className="bg-gradient-to-br from-blue-400 via-blue-200 to-purple-300 p-6 text-slate-900 dark:text-white">
            <DialogTitle sx={{ color: 'inherit', fontSize: '1.25rem', fontWeight: 600 } as any}>
              <Lock className="inline !font-bold mr-2 mb-1" size={24} />
              Change Password
            </DialogTitle>
            <p className="text-sm text-slate-800 dark:text-indigo-100 mt-1">Enter your new password below</p>
          </div>

          <DialogContent sx={{ p: 3 } as any}>
            <Stack spacing={3}>
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>
              )}

              <FormControl>
                <FormLabel sx={{ fontWeight: 600, color: 'text.primary' } as any}>New Password</FormLabel>
                <div className="relative">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Enter new password"
                    size="lg"
                    sx={{ pr: 5 } as any}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </FormControl>

              <FormControl>
                <FormLabel sx={{ fontWeight: 600, color: 'text.primary' } as any}>Confirm Password</FormLabel>
                <div className="relative">
                  <Input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    size="lg"
                    sx={{ pr: 5 } as any}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </FormControl>

              <div className="flex gap-2 !mt-8">
                <Button
                  variant="outlined"
                  color="neutral"
                  onClick={() => setShowPasswordModal(false)}
                  fullWidth
                  size="lg"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleChangePassword}
                  fullWidth
                  loading={isUpdatingUser}
                  size="lg"
                  className="whitespace-nowrap"
                  sx={
                    {
                      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                      '&:hover': {
                        background: 'linear-gradient(135deg, #5568d3 0%, #633d8f 100%)'
                      }
                    } as any
                  }
                >
                  Change
                </Button>
              </div>
            </Stack>
          </DialogContent>
        </ModalDialog>
      </Modal>

      {/* Logout Confirmation Modal */}
      <Modal open={showLogoutModal} onClose={() => setShowLogoutModal(false)}>
        <ModalDialog sx={{ maxWidth: 400, borderRadius: 'xl', p: 0, overflow: 'hidden' }}>
          <div className="p-6 flex flex-col items-center">
            <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
              <QuestionMarkRounded className="text-red-600 !font-extrabold" fontSize="large" />
            </div>

            <DialogTitle sx={{ textAlign: 'center', fontSize: '1.5rem', fontWeight: 600, mb: 1 } as any}>
              Logout Confirmation
            </DialogTitle>

            <DialogContent sx={{ textAlign: 'center', px: 2 } as any}>
              <p className="text-gray-600 mb-6">
                Are you sure you want to logout? You'll need to sign in again to access your account.
              </p>

              <div className="flex gap-3">
                <Button
                  variant="outlined"
                  color="neutral"
                  onClick={() => setShowLogoutModal(false)}
                  fullWidth
                  size="lg"
                >
                  Cancel
                </Button>
                <Button
                  color="danger"
                  onClick={handleLogout}
                  loading={isLoading}
                  fullWidth
                  size="lg"
                  sx={
                    {
                      background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
                      '&:hover': {
                        background: 'linear-gradient(135deg, #e082ea 0%, #e4465b 100%)'
                      }
                    } as any
                  }
                >
                  <LogOut className="!text-white !font-extrabold mr-2" size={20} />
                  Logout
                </Button>
              </div>
            </DialogContent>
          </div>
        </ModalDialog>
      </Modal>
    </div>
  );
}
