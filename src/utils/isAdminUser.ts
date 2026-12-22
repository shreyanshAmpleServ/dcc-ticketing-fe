/**
 * Safely parse the serialized user profile from localStorage.
 */
export function getStoredUser(): Record<string, any> | null {
  try {
    const raw = localStorage.getItem('user') || sessionStorage.getItem('user');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Determine whether a role name has admin-equivalent default privileges
 * (Admin, Support Head, Head, HR).
 */
export function isPrivilegedRoleName(roleName?: string | null): boolean {
  const normalized = (roleName || '').trim().toLowerCase();
  if (!normalized) return false;
  if (normalized.includes('admin')) return true;
  if (normalized === 'support head' || normalized.includes('support head') || normalized.includes('head support')) return true;
  if (normalized === 'head') return true;
  if (
    normalized === 'hr' ||
    normalized === 'human resources' ||
    normalized.startsWith('hr ') ||
    normalized.endsWith(' hr')
  ) {
    return true;
  }
  return false;
}

/**
 * Determine whether the active user holds an admin or privileged head/HR role.
 */
export function isAdminUser(authUser?: any): boolean {
  const userObj = authUser || getStoredUser();
  const roleName = userObj?.role_name || userObj?.user_role?.name || '';
  return typeof roleName === 'string' && isPrivilegedRoleName(roleName);
}
