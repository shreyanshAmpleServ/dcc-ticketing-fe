import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { createContext, ReactNode, useContext, useEffect } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { getCurrentUserFn, loginFn, logoutFn, type LoginCredentials } from 'services/authentication';
import { myPermissionsFn } from 'services/Roles';
import { User } from 'types/index';
import { buildLoginRedirectUrl, resolvePostLoginRedirect } from 'utils/authRedirect';
import { clearAuthSession, getAuthToken, setAuthSession, updateStoredUser } from 'utils/authStorage';
import { isAdminUser } from 'utils/isAdminUser';
import { unregisterWebPushToken } from 'utils/webPush';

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
  'company',
  'group-by',
  'suspended-tickets'
];
const STANDARD_DEFAULT_SECTIONS = ['dashboard', 'tickets', 'analytics', 'customers'];

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  permissions: string[];
  permissionsLoading: boolean;
  hasSectionPermission: (sectionKey?: string) => boolean;
  login: (credentials: LoginCredentials, rememberMe?: boolean) => Promise<void>;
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
  const location = useLocation();
  const { pathname, search, hash } = location;
  const navigate = useNavigate();

  const hasToken = !!getAuthToken();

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
    if (error && hasToken && (error as any)?.status === 401) {
      clearAuthSession();
      queryClient.clear();
      const loginUrl = buildLoginRedirectUrl({ pathname, search, hash });
      navigate(loginUrl, {
        replace: true,
        state: { from: { pathname, search, hash } }
      });
    }
  }, [error, hasToken, queryClient, navigate, pathname, search, hash]);

  const loginMutation = useMutation({
    mutationFn: ({ credentials }: { credentials: LoginCredentials; rememberMe: boolean }) => loginFn(credentials),
    onSuccess: (data, variables) => {
      setAuthSession(data.token, data.user, variables.rememberMe);
      queryClient.setQueryData(authKeys.user(), { user: data.user });
      queryClient.invalidateQueries({ queryKey: authKeys.user() });
      const redirectTarget = resolvePostLoginRedirect(location, '/dashboard');
      navigate(redirectTarget, { replace: true });
    },
    onError: error => {
      console.error('Login failed:', error);
      throw error;
    }
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await unregisterWebPushToken();
      return logoutFn();
    },
    onSuccess: () => {
      clearAuthSession();
      queryClient.clear();
      navigate('/login', { replace: true });
    },
    onError: error => {
      clearAuthSession();
      queryClient.clear();
      navigate('/login', { replace: true });
      console.error('Logout error:', error);
    }
  });

  const login = async (credentials: LoginCredentials, rememberMe = true) => {
    await loginMutation.mutateAsync({ credentials, rememberMe });
  };

  const logout = async () => {
    await logoutMutation.mutateAsync();
  };

  const currentUser = user?.user || null;

  useEffect(() => {
    if (hasToken && currentUser) {
      updateStoredUser(currentUser);
    }
  }, [hasToken, currentUser]);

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
    const loginUrl = buildLoginRedirectUrl({ pathname, search, hash });
    return (
      <Navigate
        to={loginUrl}
        state={{ from: { pathname, search, hash } }}
        replace
      />
    );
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
