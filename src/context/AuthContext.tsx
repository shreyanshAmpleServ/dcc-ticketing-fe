import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { createContext, ReactNode, useContext, useEffect } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { getCurrentUserFn, loginFn, logoutFn, type LoginCredentials } from 'services/authentication';
import { myPermissionsFn } from 'services/Roles';
import { User } from 'types/index';
import { isAdminUser } from 'utils/isAdminUser';

const ALL_DEFAULT_SECTIONS = [
  'dashboard',
  'tickets',
  'analytics',
  'users',
  'customers',
  'settings',
  'sla-rules',
  'roles',
  'department',
  'support-type',
  'company'
];
const STANDARD_DEFAULT_SECTIONS = ['dashboard', 'tickets', 'analytics', 'customers'];

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  permissions: string[];
  permissionsLoading: boolean;
  hasSectionPermission: (sectionKey?: string) => boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => Promise<void>;
  refetchUser: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

const authKeys = {
  all: ['auth'] as const,
  user: () => [...authKeys.all, 'user'] as const
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const hasToken = !!localStorage.getItem('auth_token');

  const {
    data: user = null,
    isLoading,
    refetch: refetchUser,
    error
  } = useQuery({
    queryKey: authKeys.user(),
    queryFn: getCurrentUserFn,
    enabled: hasToken,
    staleTime: Infinity,
    retry: false
  });

  useEffect(() => {
    if (error && hasToken) {
      localStorage.removeItem('auth_token');
      queryClient.clear();
      navigate('/login', { replace: true });
    }
  }, [error, hasToken, queryClient, navigate]);

  const loginMutation = useMutation({
    mutationFn: loginFn,
    onSuccess: data => {
      localStorage.setItem('auth_token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      queryClient.setQueryData(authKeys.user(), { user: data.user });
      navigate('/dashboard', { replace: true });
    },
    onError: error => {
      console.error('Login failed:', error);
      throw error;
    }
  });

  const logoutMutation = useMutation({
    mutationFn: logoutFn,
    onSuccess: () => {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('user');
      queryClient.clear();
      navigate('/login', { replace: true });
    },
    onError: error => {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('user');
      queryClient.clear();
      navigate('/login', { replace: true });
      console.error('Logout error:', error);
    }
  });

  const login = async (credentials: LoginCredentials) => {
    await loginMutation.mutateAsync(credentials);
  };

  const logout = async () => {
    await logoutMutation.mutateAsync();
  };

  const currentUser = user?.user || null;

  const { data: myPermsData, isLoading: permissionsLoading } = useQuery({
    queryKey: ['my-permissions', currentUser?.id],
    queryFn: myPermissionsFn,
    enabled: hasToken && !!currentUser?.id,
    staleTime: 60 * 1000,
    retry: false
  });

  const permissions =
    myPermsData?.data?.permissions ??
    (isAdminUser(currentUser) ? ALL_DEFAULT_SECTIONS : STANDARD_DEFAULT_SECTIONS);

  const hasSectionPermission = (sectionKey?: string): boolean => {
    if (!sectionKey) return true;
    return permissions.includes(sectionKey);
  };

  const contextValue: AuthContextType = {
    user: currentUser,
    isAuthenticated: !!user && hasToken,
    isLoading: isLoading || loginMutation.isPending || logoutMutation.isPending,
    permissions,
    permissionsLoading,
    hasSectionPermission,
    login,
    logout,
    refetchUser
  };

  const PUBLIC_ROUTES = [
    '/login',
    '/forgot-password',
    '/reset-password',
    '/forgot-password-otp',
    '/verify-otp',
    '/reset-password-otp'
  ];

  const isPublicRoute = PUBLIC_ROUTES.includes(pathname) || pathname.startsWith('/reset-password');

  if (!hasToken && !isPublicRoute) {
    return <Navigate to="/login" replace />;
  }
  // if (!hasToken && pathname !== '/login') {
  //   return <Navigate to="/login" />;
  // }

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
