import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getAuthToken } from '../utils/authStorage';
import { PageLoader } from './Loader';

interface ProtectedRouteProps {
  children: React.ReactNode;
  sectionKey?: string;
}

const SECTION_FALLBACK_ROUTES: Array<{ key: string; path: string }> = [
  { key: 'dashboard', path: '/dashboard' },
  { key: 'tickets', path: '/tickets' },
  { key: 'analytics', path: '/analytics' },
  { key: 'customers', path: '/customers' },
  { key: 'users', path: '/users' },
  { key: 'settings', path: '/settings' },
  { key: 'sla-rules', path: '/sla-rules' },
  { key: 'roles', path: '/roles' },
  { key: 'department', path: '/department' },
  { key: 'support-type', path: '/support-type' },
  { key: 'company', path: '/companies' },
  { key: 'group-by', path: '/group-by' },
  { key: 'suspended-tickets', path: '/suspended-tickets' },
  { key: 'deleted-tickets', path: '/deleted-tickets' }
];

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, sectionKey }) => {
  const { isAuthenticated, isLoading, hasSectionPermission, permissionsLoading } = useAuth();
  const location = useLocation();

  const hasToken = !!getAuthToken();

  if (isLoading && hasToken) {
    return <PageLoader mode="workspace" />;
  }

  if (!hasToken || !isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (sectionKey && !permissionsLoading && !hasSectionPermission(sectionKey)) {
    const fallback = SECTION_FALLBACK_ROUTES.find(item => hasSectionPermission(item.key));
    if (fallback && fallback.path !== location.pathname) {
      return <Navigate to={fallback.path} replace />;
    }
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-8 max-w-md w-full text-center space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">Access Restricted</h2>
          <p className="text-sm text-slate-500">
            Your role does not currently have permission to view this section. Please contact an administrator.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export default ProtectedRoute;
