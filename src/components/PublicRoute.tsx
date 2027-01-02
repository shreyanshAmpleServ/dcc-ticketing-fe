import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { resolvePostLoginRedirect } from '../utils/authRedirect';
import { getAuthToken } from '../utils/authStorage';
import { PageLoader } from './Loader';

interface PublicRouteProps {
  children: React.ReactNode;
  redirectTo?: string;
}

const PublicRoute: React.FC<PublicRouteProps> = ({ children, redirectTo = '/dashboard' }) => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  const hasToken = !!getAuthToken();

  if (isLoading && hasToken) {
    return <PageLoader mode="minimal" statusText="Checking authentication..." />;
  }

  if (isAuthenticated) {
    return <Navigate to={resolvePostLoginRedirect(location, redirectTo)} replace />;
  }

  return <>{children}</>;
};

export default PublicRoute;
