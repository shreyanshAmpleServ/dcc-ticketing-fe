import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Building2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Home,
  Layers,
  Lock,
  LogOut,
  LucideIcon,
  Settings,
  Shield,
  ShieldAlert,
  Sparkles,
  Ticket,
  Trash2,
  User2,
  Users,
  X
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
import { useMutation, useQuery } from '@tanstack/react-query';
import { useAuth } from 'context/AuthContext';
import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useLocation } from 'react-router-dom';
import { changeUserPasswordFn } from 'services/users';
import { deletedTicketsFn, suspendedTicketsFn } from 'services/Ticket';
import ticketingLogo from '../assets/ticketing_logo.jpg';
import sidebarPromoBg from '../assets/sidebar-promo-bg.jpg';

interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  sectionKey?: string;
  hasChevron?: boolean;
}

const navigation: NavItem[] = [
  { name: 'Dashboard', href: '/dashboard', icon: Home, sectionKey: 'dashboard' },
  { name: 'Ticket', href: '/tickets', icon: Ticket, sectionKey: 'tickets', hasChevron: true },
  { name: 'Analytics', href: '/analytics', icon: BarChart3, sectionKey: 'analytics' },
  { name: 'AI Assistant', href: '/ai-assistant', icon: Sparkles },
  { name: 'Users', href: '/users', icon: User2, sectionKey: 'users' },
  { name: 'Customers', href: '/customers', icon: Users, sectionKey: 'customers' },
  { name: 'Settings', href: '/settings', icon: Settings, sectionKey: 'settings' },
  { name: 'SLA Rules', href: '/sla-rules', icon: Clock, sectionKey: 'sla-rules' },
  { name: 'Roles', href: '/roles', icon: Shield, sectionKey: 'roles' },
  { name: 'Department', href: '/department', icon: Building2, sectionKey: 'department' },
  { name: 'Support Type', href: '/support-type', icon: Layers, sectionKey: 'support-type' },
  { name: 'Company', href: '/companies', icon: Briefcase, sectionKey: 'company' },
  { name: 'Group By', href: '/group-by', icon: Layers, sectionKey: 'group-by' },
  { name: 'Suspended Tickets', href: '/suspended-tickets', icon: ShieldAlert, sectionKey: 'suspended-tickets' },
  { name: 'Deleted Tickets', href: '/deleted-tickets', icon: Trash2, sectionKey: 'deleted-tickets' }
];

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  isCollapsed: boolean;
  onToggleCollapse?: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose, isCollapsed, onToggleCollapse }) => {
  const location = useLocation();
  const { user, hasSectionPermission, logout, isLoading } = useAuth();
  const canViewSuspendedTickets = hasSectionPermission('suspended-tickets');
  const canViewDeletedTickets = hasSectionPermission('deleted-tickets');
  const visibleDesktopNavigation = navigation.filter(item => hasSectionPermission(item.sectionKey));
  const visibleMobileNavigation = visibleDesktopNavigation;

  const { data: suspendedCountData } = useQuery({
    queryKey: ['suspended-tickets-count'],
    queryFn: () => suspendedTicketsFn({ page: 1, limit: 1 }),
    enabled: canViewSuspendedTickets,
    staleTime: 30_000
  });
  const suspendedTicketsCount: number = suspendedCountData?.pagination?.total_count ?? 0;

  const { data: deletedCountData } = useQuery({
    queryKey: ['deleted-tickets-count'],
    queryFn: () => deletedTicketsFn({ page: 1, limit: 1 }),
    enabled: canViewDeletedTickets,
    staleTime: 30_000
  });
  const deletedTicketsCount: number = deletedCountData?.pagination?.total_count ?? 0;

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [user?.avatar]);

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

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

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

  const isNavItemActive = (href: string) => {
    if (href === '/dashboard') {
      return location.pathname === '/dashboard' || location.pathname === '/';
    }
    if (href === '/settings') {
      return (
        location.pathname === '/settings' ||
        location.pathname === '/email-configuration' ||
        location.pathname === '/system-setting'
      );
    }
    return location.pathname === href || location.pathname.startsWith(`${href}/`);
  };

  return (
    <>
      {/* Desktop Full-Height Dark Navy Sidebar */}
      <aside
        className={`dash-sidebar hidden md:flex flex-col fixed left-0 top-0 bottom-0 z-40 border-r border-indigo-200/10 transition-all duration-300 select-none ${
          isCollapsed ? 'w-[76px]' : 'w-[228px]'
        }`}
      >
        {/* Always-visible edge collapse/expand toggle aligned with header separator */}
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title={isCollapsed ? 'Expand sidebar' : 'Minimize sidebar'}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Minimize sidebar'}
            className="absolute -right-3.5 top-[56px] h-7 w-7 rounded-full bg-[#1e2650] hover:bg-[#5b4be7] border border-indigo-300/35 hover:border-indigo-300/60 text-indigo-100 hover:text-white flex items-center justify-center shadow-[0_4px_12px_rgba(2,6,23,0.45)] transition-all hover:scale-105 active:scale-95 z-50"
          >
            {isCollapsed ? <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.4} /> : <ChevronLeft className="h-3.5 w-3.5" strokeWidth={2.4} />}
          </button>
        )}

        {/* Top Brand Block aligned with Header height (70px) and separator */}
        <Link
          to="/dashboard"
          title="DoubleClick IT Support"
          className={`shrink-0 h-[70px] border-b border-white/[0.08] flex items-center gap-3 no-underline group transition-colors ${
            isCollapsed ? 'justify-center px-2' : 'px-4'
          }`}
        >
          <div className="h-10 w-10 rounded-[11px] overflow-hidden shrink-0 bg-[#d8165e] ring-1 ring-white/20 shadow-[0_6px_18px_-2px_rgba(216,22,94,0.48)] transition-transform duration-200 group-hover:scale-[1.04]">
            <img
              src={ticketingLogo}
              alt="DoubleClick IT Support"
              className="h-full w-full object-cover object-[47%_46%] scale-[1.13]"
            />
          </div>
          {!isCollapsed && (
            <div className="min-w-0 leading-tight">
              <div className="text-[14px] font-bold text-white tracking-[-0.015em] leading-[1.15] truncate">
                DoubleClick
              </div>
              <div className="text-[12px] font-semibold text-indigo-100/90 leading-[1.2] truncate">
                IT Support
              </div>
              <div className="text-[9.5px] font-medium text-[#95a2cf] uppercase tracking-[0.07em] mt-0.5 truncate">
                Ticketing System
              </div>
            </div>
          )}
        </Link>

        {/* Scrollable Navigation Links */}
        <nav className={`flex-1 overflow-y-auto sidebar-scroll ${isCollapsed ? 'px-2.5 py-3' : 'px-3.5 py-3'}`}>
          <ul className="space-y-0.5">
            {visibleDesktopNavigation.map(item => {
              const isActive = isNavItemActive(item.href);
              const Icon = item.icon;

              return (
                <li key={item.name}>
                  <Link
                    title={item.name}
                    to={item.href}
                    className={`group flex items-center rounded-[12px] text-[13px] transition-all duration-150 no-underline ${
                      isCollapsed ? 'justify-center h-9 w-full px-0' : 'px-3 py-[7.5px] gap-3'
                    } ${
                      isActive
                        ? 'dash-nav-active text-white font-semibold'
                        : 'text-[#c3cbe6] font-medium hover:bg-white/[0.07] hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`h-[17px] w-[17px] shrink-0 transition-colors ${
                        isActive ? 'text-white' : 'text-[#9ea9d1] group-hover:text-white'
                      }`}
                      strokeWidth={isActive ? 2.15 : 1.9}
                    />
                    {!isCollapsed && (
                      <>
                        <span className="truncate flex-1">{item.name}</span>
                        {item.href === '/suspended-tickets' && suspendedTicketsCount > 0 && (
                          <span className="px-1.5 py-[1px] rounded-full text-[10px] font-bold bg-amber-500/25 text-amber-200 border border-amber-400/30 tabular-nums shrink-0">
                            {suspendedTicketsCount}
                          </span>
                        )}
                        {item.href === '/deleted-tickets' && deletedTicketsCount > 0 && (
                          <span className="px-1.5 py-[1px] rounded-full text-[10px] font-bold bg-rose-500/25 text-rose-200 border border-rose-400/30 tabular-nums shrink-0">
                            {deletedTicketsCount}
                          </span>
                        )}
                        {item.hasChevron && (
                          <ChevronRight
                            className={`h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                              isActive ? 'text-white/90' : 'text-[#7e8bb8]'
                            }`}
                            strokeWidth={2.2}
                          />
                        )}
                      </>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Bottom Promo Card: Support Made Simple */}
        {!isCollapsed && (
          <div className="shrink-0 p-3 pt-1.5">
            <div className="relative rounded-[16px] overflow-hidden min-h-[118px] border border-indigo-400/20 shadow-[0_10px_28px_-6px_rgba(0,0,0,0.45)]">
              <img
                src={sidebarPromoBg}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover object-[72%_38%] scale-[1.06]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#13193b]/80 via-[#13193b]/35 to-transparent"
              />
              <div className="relative z-10 p-3.5 flex flex-col justify-between min-h-[118px]">
                <div>
                  <h4 className="text-[13px] font-bold text-white leading-[1.22] tracking-tight">
                    Support
                    <br />
                    Made Simple
                  </h4>
                  <p className="text-[9.5px] font-medium text-indigo-100/80 mt-1">
                    Faster. Smarter. Better.
                  </p>
                </div>

                <Link
                  to="/ai-assistant"
                  className="mt-2.5 w-fit inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] text-[10.5px] font-semibold text-white no-underline transition-transform hover:scale-[1.03] active:scale-[0.98]"
                  style={{
                    background: 'linear-gradient(90deg, #6355f6 0%, #8662ff 100%)',
                    boxShadow: '0 4px 12px rgba(105, 85, 255, 0.45)'
                  }}
                >
                  Learn More
                  <ArrowRight className="h-3 w-3" strokeWidth={2.4} />
                </Link>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Desktop Spacer */}
      <div
        className={`hidden md:block shrink-0 transition-all duration-300 ${
          isCollapsed ? 'w-[76px]' : 'w-[228px]'
        }`}
        aria-hidden="true"
      />

      {/* Mobile Sidebar Overlay */}
      <div
        className={`fixed inset-0 z-[60] md:hidden transition-opacity duration-300 ${
          isOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        aria-hidden={!isOpen}
      >
        <div
          className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
          onClick={onClose}
        />

        <aside
          className={`dash-sidebar absolute left-0 top-0 bottom-0 w-[82vw] max-w-[290px] shadow-2xl rounded-r-2xl flex flex-col overflow-hidden transform transition-transform duration-300 ease-out ${
            isOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          {/* Mobile Brand & Close */}
          <div className="shrink-0 flex items-center justify-between px-4 pt-5 pb-3 border-b border-white/10">
            <Link to="/dashboard" onClick={onClose} className="flex items-center gap-3 no-underline min-w-0">
              <div className="h-10 w-10 rounded-[11px] overflow-hidden shrink-0 bg-[#d8165e] ring-1 ring-white/20 shadow-[0_4px_14px_-2px_rgba(216,22,94,0.45)]">
                <img
                  src={ticketingLogo}
                  alt="DoubleClick IT Support"
                  className="h-full w-full object-cover object-[47%_46%] scale-[1.13]"
                />
              </div>
              <div className="min-w-0 leading-tight">
                <div className="text-[13.5px] font-bold text-white leading-[1.15] truncate">DoubleClick</div>
                <div className="text-[11.5px] font-semibold text-indigo-100/90 leading-[1.2] truncate">IT Support</div>
                <div className="text-[9px] font-medium text-[#95a2cf] uppercase tracking-[0.07em] mt-0.5 truncate">Ticketing System</div>
              </div>
            </Link>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sidebar"
              className="p-1.5 rounded-lg text-indigo-200 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X size={18} />
            </button>
          </div>

          {/* Mobile User Strip */}
          <Link
            to="/profile"
            onClick={onClose}
            className="shrink-0 flex items-center gap-3 px-4 py-3 border-b border-white/10 bg-white/[0.03] no-underline"
          >
            {user?.avatar && !avatarError ? (
              <img
                className="h-10 w-10 rounded-full object-cover border border-white/25 shrink-0"
                src={user.avatar}
                alt={fullName}
                onError={() => setAvatarError(true)}
              />
            ) : (
              <div className="h-10 w-10 rounded-full bg-gradient-to-br from-[#e11d48] to-[#be123c] text-white flex items-center justify-center text-sm font-bold shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-white capitalize truncate">{fullName}</h3>
              {user?.email && <p className="text-[11px] text-[#9aa5cc] truncate">{user.email}</p>}
            </div>
          </Link>

          {/* Mobile Navigation */}
          <div className="flex-1 overflow-y-auto overscroll-contain sidebar-scroll px-3 py-3 space-y-3">
            <ul className="space-y-1">
              {visibleMobileNavigation.map(item => {
                const isActive = isNavItemActive(item.href);
                const Icon = item.icon;
                return (
                  <li key={item.name}>
                    <Link
                      to={item.href}
                      onClick={onClose}
                      className={`flex items-center px-3 py-2.5 rounded-[12px] text-[13px] transition-all no-underline gap-3 ${
                        isActive
                          ? 'dash-nav-active text-white font-semibold'
                          : 'font-medium text-[#c3cbe6] hover:bg-white/[0.07] hover:text-white'
                      }`}
                    >
                      <Icon className="h-[17px] w-[17px] shrink-0" strokeWidth={isActive ? 2.15 : 1.9} />
                      <span className="truncate flex-1">{item.name}</span>
                      {item.href === '/suspended-tickets' && suspendedTicketsCount > 0 && (
                        <span className="px-1.5 py-[1px] rounded-full text-[10px] font-bold bg-amber-500/25 text-amber-200 border border-amber-400/30 tabular-nums shrink-0">
                          {suspendedTicketsCount}
                        </span>
                      )}
                      {item.href === '/deleted-tickets' && deletedTicketsCount > 0 && (
                        <span className="px-1.5 py-[1px] rounded-full text-[10px] font-bold bg-rose-500/25 text-rose-200 border border-rose-400/30 tabular-nums shrink-0">
                          {deletedTicketsCount}
                        </span>
                      )}
                      {item.hasChevron && <ChevronRight className="h-3.5 w-3.5 opacity-70" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Mobile Pinned Account Actions */}
          <div className="shrink-0 border-t border-white/10 bg-black/15 px-3 py-3 space-y-1">
            <button
              type="button"
              onClick={openPasswordModal}
              className="w-full flex items-center px-3 py-2 rounded-xl text-[13px] font-medium text-[#c3cbe6] hover:bg-white/[0.08] hover:text-white transition-all"
            >
              <Lock className="mr-3 h-4 w-4 shrink-0" />
              <span>Change Password</span>
            </button>
            <button
              type="button"
              onClick={openLogoutModal}
              className="w-full flex items-center px-3 py-2 rounded-xl text-[13px] font-medium text-rose-300 hover:bg-rose-500/15 hover:text-rose-200 transition-all"
            >
              <LogOut className="mr-3 h-4 w-4 shrink-0" />
              <span>Logout</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Change Password Modal */}
      <Modal open={showPasswordModal} onClose={() => setShowPasswordModal(false)}>
        <ModalDialog sx={{ maxWidth: 600, width: '92vw', borderRadius: 'xl', p: 0, overflow: 'hidden' }}>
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
