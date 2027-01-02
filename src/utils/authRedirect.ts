import type { Location } from 'react-router-dom';

const PUBLIC_PATHS = [
  '/login',
  '/forgot-password',
  '/reset-password',
  '/forgot-password-otp',
  '/verify-otp',
  '/reset-password-otp'
];

export function isSafeInternalRedirect(candidate?: string | null): candidate is string {
  if (!candidate || typeof candidate !== 'string') return false;
  const trimmed = candidate.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return false;
  }
  try {
    const parsed = new URL(trimmed, 'http://localhost');
    if (parsed.origin !== 'http://localhost') return false;
    const pathname = parsed.pathname;
    if (PUBLIC_PATHS.some(p => pathname === p || pathname.startsWith('/reset-password'))) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function buildLoginRedirectUrl(location: Pick<Location, 'pathname' | 'search' | 'hash'>): string {
  const target = `${location.pathname || ''}${location.search || ''}${location.hash || ''}`;
  if (!isSafeInternalRedirect(target)) {
    return '/login';
  }
  return `/login?redirect=${encodeURIComponent(target)}`;
}

export function resolvePostLoginRedirect(location: Location, fallback = '/dashboard'): string {
  const searchParams = new URLSearchParams(location.search || '');
  const queryRedirect = searchParams.get('redirect');
  if (isSafeInternalRedirect(queryRedirect)) {
    return queryRedirect;
  }

  const stateFrom = (location.state as { from?: Pick<Location, 'pathname' | 'search' | 'hash'> } | null)?.from;
  if (stateFrom) {
    const fromPath = `${stateFrom.pathname || ''}${stateFrom.search || ''}${stateFrom.hash || ''}`;
    if (isSafeInternalRedirect(fromPath)) {
      return fromPath;
    }
  }

  return fallback;
}
