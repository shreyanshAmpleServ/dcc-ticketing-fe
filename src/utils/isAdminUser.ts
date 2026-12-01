/**
 * Safely parse the serialized user profile from localStorage.
 */
export function getStoredUser(): Record<string, any> | null {
  try {
    const raw = localStorage.getItem('user');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Determine whether the active user holds an admin role.
 */
export function isAdminUser(authUser?: any): boolean {
  const userObj = authUser || getStoredUser();
  const roleName = userObj?.role_name || userObj?.user_role?.name || '';
  return typeof roleName === 'string' && roleName.toLowerCase().includes('admin');
}
