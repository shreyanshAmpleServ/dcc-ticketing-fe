import {
  ArrowRightToLine,
  BarChart3,
  Building,
  Building2,
  Clock,
  Eye,
  EyeOff,
  FolderTree,
  LayoutDashboard,
  Lock,
  LogOut,
  Settings,
  Sparkles,
  Ticket,
  User2,
  UserCog,
  Users
} from 'lucide-react';
import {
  Button,
  DialogContent,
  DialogTitle,
  FormControl,
  FormLabel,
  Input,
  Modal,
  ModalDialog,
  Stack
} from '@mui/joy';
import { QuestionMarkRounded } from '@mui/icons-material';
import { useMutation } from '@tanstack/react-query';
import { useAuth } from 'context/AuthContext';
import QuickStats from 'pages/Quick Stats';
import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useLocation } from 'react-router-dom';
import { changeUserPasswordFn } from 'services/users';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, sectionKey: 'dashboard' },
  { name: 'Ticket', href: '/tickets', icon: Ticket, sectionKey: 'tickets' },
  { name: 'Analytics', href: '/analytics', icon: BarChart3, sectionKey: 'analytics' },
  { name: 'Users', href: '/users', icon: User2, sectionKey: 'users' },
  { name: 'Customers', href: '/customers', icon: Users, sectionKey: 'customers' },
  { name: 'Settings', href: '/settings', icon: Settings, sectionKey: 'settings' },
  { name: 'SLA Rules', href: '/sla-rules', icon: Clock, sectionKey: 'sla-rules' },
  { name: 'Roles', href: '/roles', icon: UserCog, sectionKey: 'roles' },
  { name: 'Department', href: '/department', icon: Building, sectionKey: 'department' },
  { name: 'Support Type', href: '/support-type', icon: FolderTree, sectionKey: 'support-type' },
  { name: 'Company', href: '/companies', icon: Building2, sectionKey: 'company' },
  { name: 'AI Assistant', href: '/ai-assistant', icon: Sparkles }
];
interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  isCollapsed: boolean;
}
const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose, isCollapsed }) => {
  const location = useLocation();
  const { user, hasSectionPermission, logout, isLoading } = useAuth();
  const visibleNavigation = navigation.filter(item => hasSectionPermission(item.sectionKey));

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');

  const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(' ').trim() || 'User';
  const initials =
    fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s: string) => s[0]?.toUpperCase())
      .join('') || 'U';

  const { mutate: changePassword, isPending: isUpdatingUser } = useMutation({
    mutationFn: changeUserPasswordFn,
    onSuccess: (res: any) => {
      toast.success(res?.message || 'Password updated');
      setPassword('');
      setConfirmPassword('');
      setShowPasswordModal(false);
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
      onClose();
    }
  };

  const openPasswordModal = () => {
    setError('');
    setPassword('');
    setConfirmPassword('');
    onClose();
    setShowPasswordModal(true);
  };

  const openLogoutModal = () => {
    onClose();
    setShowLogoutModal(true);
  };
  return (
    <>
      <nav
        className={`hidden md:block h-[calc(100vh-64px)] overflow-auto border-r border-gray-200 fixed left-0 top-16 z-40
    bg-white shadow-sm transition-all duration-300
    ${isCollapsed ? 'w-16' : 'w-64'}
  `}
      >
        <div className={isCollapsed ? 'py-4 px-3' : 'p-4'}>
          <ul className="space-y-3">
            {visibleNavigation.map(item => {
              const isActive = location.pathname === item.href;
              const Icon = item.icon;

              return (
                <li key={item.name}>
                  <Link
                    title={item.name}
                    to={item.href}
                    className={`flex items-center px-3 py-2 rounded-md text-sm font-medium
                transition-colors no-underline
                ${isActive
                        ? '!bg-primary-50 !text-primary-700 border-r-2 !border-primary-500'
                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                      }
                ${isCollapsed && isActive ? ' !bg-primary-600 !text-white' : ''}
                ${isCollapsed ? ' !p-2' : 'px-3 py-2'}
              `}
                  >
                    <Icon className={isCollapsed ? '!h-5 !w-5' : 'h-5 w-5'} />

                    {/* hide text when collapsed */}
                    {!isCollapsed && <span className="ml-3">{item.name}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Hide bottom stats when minimized */}
        {!isCollapsed && <QuickStats />}
      </nav>

      {/* Mobile sidebar overlay */}
      <div
        className={`fixed inset-0 z-[60] transition-opacity ${isOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
        aria-hidden={!isOpen}
      >
        <div
          className={`absolute inset-0 bg-black/30 transition-opacity ${isOpen ? 'opacity-100' : 'opacity-0'}`}
          onClick={onClose}
        />

        <aside
          className={`absolute left-0 top-0 bottom-0 w-64 bg-white shadow-lg transform transition-transform overflow-y-auto ${isOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
          role="dialog"
          aria-modal="true"
        >
          {/* Mobile Drawer User Header */}
          <div className="relative bg-gradient-to-br from-slate-50 to-blue-50/70 border-b border-gray-100 px-4 pt-6 pb-5 flex flex-col items-center text-center">
            <button
              onClick={onClose}
              aria-label="Close sidebar"
              className="absolute right-3 top-3 p-2 rounded-md text-gray-600 hover:bg-white/70"
            >
              <ArrowRightToLine size={20} className="!font-bold" />
            </button>

            <Link
              to="/profile"
              onClick={onClose}
              className="flex flex-col items-center text-center w-full no-underline group cursor-pointer"
            >
              {user?.avatar ? (
                <img
                  className="h-16 w-16 rounded-full object-cover border-2 border-white shadow-sm mb-3 group-hover:ring-2 group-hover:ring-blue-400 transition-all"
                  src={user.avatar}
                  alt={fullName}
                />
              ) : (
                <div className="h-16 w-16 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center text-lg font-bold shadow-sm mb-3 group-hover:ring-2 group-hover:ring-blue-400 transition-all">
                  {initials}
                </div>
              )}

              <h3 className="text-sm font-semibold text-gray-900 capitalize truncate max-w-full group-hover:text-blue-600 transition-colors">
                {fullName}
              </h3>
              {user?.email && <p className="text-xs text-gray-500 truncate max-w-full mt-0.5">{user.email}</p>}
            </Link>
          </div>

          <div className="p-4">
            <ul className="space-y-1.5">
              {visibleNavigation.map(item => {
                const isActive = location.pathname === item.href;
                const Icon = item.icon;
                return (
                  <li key={item.name}>
                    <Link
                      to={item.href}
                      onClick={onClose}
                      className={`flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors no-underline ${isActive
                          ? '!bg-primary-50 !text-primary-700 border-r-2 !border-primary-500'
                          : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                        }`}
                    >
                      <Icon className="mr-3 h-5 w-5 shrink-0" />
                      <span>{item.name}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Mobile Change Password & Logout Section */}
          <div className="border-t border-gray-100 px-4 py-3">
            <ul className="space-y-1.5">
              <li>
                <button
                  type="button"
                  onClick={openPasswordModal}
                  className="w-full flex items-center px-3 py-2 rounded-md text-sm font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors"
                >
                  <Lock className="mr-3 h-5 w-5 shrink-0" />
                  <span>Change Password</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={openLogoutModal}
                  className="w-full flex items-center px-3 py-2 rounded-md text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
                >
                  <LogOut className="mr-3 h-5 w-5 shrink-0" />
                  <span>Logout</span>
                </button>
              </li>
            </ul>
          </div>

          <div className="border-t border-gray-100 mt-2">
            <QuickStats />
          </div>
        </aside>
      </div>

      {/* spacer to push content on desktop (so main content doesn't overlap) */}
      <div className={`hidden md:block ${isCollapsed ? 'w-16' : 'w-64'}`} aria-hidden="true" />

      {/* Change Password Modal */}
      <Modal open={showPasswordModal} onClose={() => setShowPasswordModal(false)}>
        <ModalDialog sx={{ maxWidth: 600, width: '92vw', borderRadius: 'xl', p: 0, overflow: 'hidden' }}>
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
                    endDecorator={
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="text-gray-500 hover:text-gray-700 p-1"
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    }
                    sx={{ '--Input-focusedThickness': '2px', borderRadius: 'lg' } as any}
                  />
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
                    endDecorator={
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="text-gray-500 hover:text-gray-700 p-1"
                      >
                        {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    }
                    sx={{ '--Input-focusedThickness': '2px', borderRadius: 'lg' } as any}
                  />
                </div>
              </FormControl>

              <div className="flex gap-3 justify-end pt-2">
                <Button variant="outlined" color="neutral" onClick={() => setShowPasswordModal(false)}>
                  Cancel
                </Button>
                <Button loading={isUpdatingUser} onClick={handleChangePassword}>
                  Update Password
                </Button>
              </div>
            </Stack>
          </DialogContent>
        </ModalDialog>
      </Modal>

      {/* Logout Confirmation Modal */}
      <Modal open={showLogoutModal} onClose={() => setShowLogoutModal(false)}>
        <ModalDialog sx={{ maxWidth: 400, width: '92vw', borderRadius: 'xl', p: 0, overflow: 'hidden' }}>
          <DialogContent sx={{ p: 3, textAlign: 'center' } as any}>
            <div className="mb-4 flex justify-center">
              <div className="bg-red-100 h-20 w-20 flex items-center justify-center rounded-full">
                <QuestionMarkRounded className="text-red-500 !text-[50px]" />
              </div>
            </div>
            <DialogTitle sx={{ fontSize: '1.25rem', fontWeight: 600, mb: 1, justifyContent: 'center' } as any}>
              Confirm Logout
            </DialogTitle>
            <p className="text-gray-600 mb-6">
              Are you sure you want to logout? You will need to sign in again to access your account.
            </p>
            <div className="flex gap-3 justify-center">
              <Button variant="outlined" color="neutral" onClick={() => setShowLogoutModal(false)}>
                Cancel
              </Button>
              <Button color="danger" onClick={handleLogout} loading={isLoading} startDecorator={<LogOut size={18} />}>
                Logout
              </Button>
            </div>
          </DialogContent>
        </ModalDialog>
      </Modal>
    </>
  );
};

export default Sidebar;
// import {
//   AlertTriangle,
//   BarChart3,
//   Eye,
//   LayoutDashboard,
//   Settings,
//   Ticket,
//   Users,
//   User,
//   ChevronDown,
//   ChevronRight
// } from 'lucide-react';
// import React, { useState } from 'react';
// import { Link, useLocation } from 'react-router-dom';
// import { useTickets } from '../context/TicketContext';

// const navigation = [
//   { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
//   { name: 'Tickets', href: '/tickets', icon: Ticket },
//   { name: 'Analytics', href: '/analytics', icon: BarChart3 },
//   { name: 'Users', href: '/users', icon: User },
//   { name: 'Customers', href: '/customers', icon: Users },
//   { name: 'Team Views', href: '/team-views', icon: Eye },
//   { name: 'Escalations', href: '/escalations', icon: AlertTriangle },
//   {
//     name: 'Settings',
//     icon: Settings,
//     children: [
//       { name: 'System Settings', href: '/system-setting' },
//       { name: 'Email Configuration', href: '/settings/email' }
//     ]
//   }
// ];

// const Sidebar: React.FC = () => {
//   const { state } = useTickets();
//   const location = useLocation();
//   const [openMenu, setOpenMenu] = useState<string | null>(null);

//   const toggleMenu = (name: string) => {
//     setOpenMenu(openMenu === name ? null : name);
//   };

//   return (
//     <nav className="w-64 bg-white shadow-sm h-[calc(100vh-64px)] border-r border-gray-200">
//       <div className="p-4">
//         <ul className="space-y-2">
//           {navigation.map(item => {
//             const isActive = location.pathname === item.href;

//             if (item.children) {
//               const isExpanded = openMenu === item.name;
//               return (
//                 <li key={item.name}>
//                   <button
//                     onClick={() => toggleMenu(item.name)}
//                     className={`flex items-center w-full px-3 py-2 rounded-md text-sm font-medium transition-colors ${
//                       isExpanded
//                         ? 'bg-primary-50 text-primary-700'
//                         : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
//                     }`}
//                   >
//                     <item.icon className="mr-3 h-5 w-5" />
//                     <span className="flex-1 text-left">{item.name}</span>
//                     {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
//                   </button>

//                   {isExpanded && (
//                     <ul className="mt-2 ml-8 space-y-1">
//                       {item.children.map(sub => {
//                         const isSubActive = location.pathname === sub.href;
//                         return (
//                           <li key={sub.name}>
//                             <Link
//                               to={sub.href}
//                               className={`block px-3 py-1 rounded-md text-sm ${
//                                 isSubActive
//                                   ? 'bg-primary-100 text-primary-700'
//                                   : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
//                               }`}
//                             >
//                               {sub.name}
//                             </Link>
//                           </li>
//                         );
//                       })}
//                     </ul>
//                   )}
//                 </li>
//               );
//             }

//             return (
//               <li key={item.name}>
//                 <Link
//                   to={item.href}
//                   className={`flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors ${
//                     isActive
//                       ? 'bg-primary-50 text-primary-700 border-r-2 border-primary-500'
//                       : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
//                   }`}
//                 >
//                   <item.icon className="mr-3 h-5 w-5" />
//                   {item.name}
//                 </Link>
//               </li>
//             );
//           })}
//         </ul>
//       </div>

//       {/* Quick Stats */}
//       <div className="p-4 border-t border-gray-200 mt-8">
//         <h3 className="text-sm font-medium text-gray-900 mb-3">Quick Stats</h3>
//         <div className="space-y-2">
//           <div className="flex justify-between text-sm">
//             <span className="text-gray-600">Open Tickets</span>
//             <span className="font-medium text-blue-600">{state.stats.open_tickets || 0}</span>
//           </div>
//           <div className="flex justify-between text-sm">
//             <span className="text-gray-600">In Progress</span>
//             <span className="font-medium text-orange-600">{state.stats.in_progress_tickets || 0}</span>
//           </div>
//           <div className="flex justify-between text-sm">
//             <span className="text-gray-600">SLA Breached</span>
//             <span className="font-medium text-red-600">{state.stats.sla_breached || 0}</span>
//           </div>
//         </div>
//       </div>
//     </nav>
//   );
// };

// export default Sidebar;
