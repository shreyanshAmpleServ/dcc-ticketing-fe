// ProfileMenu.tsx
import { useState } from 'react';
import { UserIcon, Lock, LogOut, Settings, UserCircle, Eye, EyeOff } from 'lucide-react';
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
  const { user } = useAuth();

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

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
    setShowLogoutModal(false);
    setIsOpen(false);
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
    <div className="relative">
      <div
        style={{ borderRadius: '10px' }}
        className="flex items-center space-x-3 cursor-pointer p-1 px-2 hover:bg-slate-100"
        onClick={() => setIsOpen(!isOpen)}
      >
        {user?.avatar ? (
          <img className="h-8 w-8 rounded-full" src={user.avatar} alt={user.first_name + ' ' + user.last_name} />
        ) : (
          <div className="h-8 w-8 rounded-full bg-gray-300 flex items-center justify-center">
            <UserIcon className="h-5 w-5 text-gray-600" />
          </div>
        )}
        <div className="hidden md:block">
          <p className="text-sm font-medium capitalize text-gray-900">{user?.first_name + ' ' + user?.last_name}</p>
          <p className="text-xs text-gray-500 capitalize">{user?.user_role?.name}</p>
        </div>
      </div>

      {/* Menu */}
      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute -right-5 mt-3.5 w-56 bg-white rounded-lg shadow-lg border border-gray-200 z-50 max-h-96 overflow-hidden">
            <div className="max-h-80 overflow-y-auto">
              <List sx={{ '--List-padding': '5px', '--ListItem-radius': '8px' } as any}>
                <ListItemButton
                  sx={{ gap: 1.5 } as any}
                  onClick={() => {
                    navigate('/profile');
                    setIsOpen(false);
                  }}
                >
                  <UserCircle size={18} />
                  Profile
                </ListItemButton>
                <ListItemButton
                  sx={{ gap: 1.5 } as any}
                  onClick={() => {
                    navigate('/settings');
                    setIsOpen(false);
                  }}
                >
                  <Settings size={18} />
                  Settings
                </ListItemButton>
                <ListItemButton onClick={openPasswordModal} sx={{ gap: 1.5 } as any}>
                  <Lock size={18} />
                  Change Password
                </ListItemButton>
                <ListItemButton
                  onClick={openLogoutModal}
                  sx={
                    {
                      gap: 1.5,
                      color: 'danger.500',
                      '&:hover': { bgcolor: 'danger.50' }
                    } as any
                  }
                >
                  <LogOut size={18} />
                  Logout
                </ListItemButton>
              </List>
            </div>
          </div>
        </>
      )}

      {/* Change Password Modal */}
      <Modal open={showPasswordModal} onClose={() => setShowPasswordModal(false)}>
        <ModalDialog sx={{ maxWidth: 600, minWidth: 450, borderRadius: 'xl', p: 0, overflow: 'hidden' }}>
          <div className="bg-gradient-to-br from-blue-400 via-blue-200 to-purple-300 p-6 text-black">
            <DialogTitle sx={{ color: 'black', fontSize: '1.25rem', fontWeight: 600 } as any}>
              <Lock className="inline !font-bold mr-2 mb-1" size={24} />
              Change Password
            </DialogTitle>
            <p className="text-sm text-black mt-1">Enter your new password below</p>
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
