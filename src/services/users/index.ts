import axiosInstance from 'configs/axios';
import { User } from 'types/index';
import withToast from 'utils/withToast';

export const usersFn = async (params: { page?: number; limit?: number; search?: string; role_id?: string }) => {
  try {
    const response = await axiosInstance.get('/users', { params });
    return response.data;
  } catch (error) {
    throw error;
  }
};
export const usersOptionFn = async (params: { page?: number; limit?: number; search?: string; role_id?: string }) => {
  try {
    const response = await axiosInstance.get('/users-option', { params });
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const userFn = async (params: User) => {
  try {
    const response = await axiosInstance.get(`/users/${params.id}`);
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const userReportFn = async (
  userId: number,
  params?: { year?: number | string }
) => {
  const response = await axiosInstance.get(`/users/${userId}/report`, { params });
  return response.data;
};

export const createUserFn = async (body: User) => {
  const reqBody = new FormData();
  reqBody.append('first_name', body.first_name);
  reqBody.append('last_name', body.last_name);
  reqBody.append('email', body.email);
  reqBody.append('password_hash', body.password_hash);
  reqBody.append('role_id', body.role_id !== undefined ? String(body.role_id) : '');
  reqBody.append('manager_id', body?.manager_id !== undefined ? String(body.manager_id) : '');
  reqBody.append('department_id', body?.department_id || '');
  reqBody.append('is_active', body.is_active ? 'true' : 'false');
  reqBody.append('avatar', body.avatar || '');
  reqBody.append('phone', body.phone || '');
  if (body.signature !== undefined) {
    reqBody.append('signature', body.signature || '');
  }
  try {
    const response = await withToast(() => axiosInstance.post('/users', reqBody));
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const updateUserFn = async (body: Partial<User>) => {
  const reqBody = new FormData();
  if (body.avatar instanceof File) {
    reqBody.append('avatar', body.avatar);
  }
  reqBody.append('id', body?.id !== undefined ? String(body.id) : '');
  if (body.first_name !== undefined) reqBody.append('first_name', body.first_name || '');
  if (body.last_name !== undefined) reqBody.append('last_name', body.last_name || '');
  if (body.email !== undefined) reqBody.append('email', body.email || '');
  if (body.password_hash) reqBody.append('password_hash', body.password_hash);
  if (body.role_id !== undefined && String(body.role_id) !== '') {
    reqBody.append('role_id', String(body.role_id));
  }
  if (body.department_id !== undefined && String(body.department_id) !== '') {
    reqBody.append('department_id', String(body.department_id));
  }
  if (body.manager_id !== undefined && String(body.manager_id) !== '') {
    reqBody.append('manager_id', String(body.manager_id));
  }
  if (body.is_active !== undefined) {
    reqBody.append('is_active', body.is_active === true || String(body.is_active) === 'true' ? 'true' : 'false');
  }
  if (body.phone !== undefined) reqBody.append('phone', body.phone || '');
  if (body.signature !== undefined) {
    reqBody.append('signature', body.signature || '');
  }
  try {
    const response = await withToast(() => axiosInstance.put(`/users/${body.id}`, reqBody));
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const updateProfileFn = async (body: Partial<User>) => {
  const reqBody = new FormData();
  if (body.avatar instanceof File) {
    reqBody.append('avatar', body.avatar);
  }
  if (body.first_name !== undefined) reqBody.append('first_name', body.first_name || '');
  if (body.last_name !== undefined) reqBody.append('last_name', body.last_name || '');
  if (body.email !== undefined) reqBody.append('email', body.email || '');
  if (body.phone !== undefined) reqBody.append('phone', body.phone || '');
  if (body.department_id !== undefined && String(body.department_id) !== '') {
    reqBody.append('department_id', String(body.department_id));
  }
  if (body.signature !== undefined) {
    reqBody.append('signature', body.signature || '');
  }
  const response = await withToast(() => axiosInstance.put('/auth/profile', reqBody));
  return response.data;
};
export const changeUserPasswordFn = async (body: Partial<User>) => {
  const reqBody = new FormData();
  reqBody.append('id', body?.id !== undefined ? String(body.id) : '');
  reqBody.append('password_hash', body.password_hash || '');
  try {
    const response = await withToast(() => axiosInstance.put(`/users/${body.id}`, reqBody));
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const deleteUserFn = async (data: { ids: number[] }) => {
  try {
    const response = await withToast(() => axiosInstance.delete(`/users`, { data }));
    return response.data;
  } catch (error) {
    throw error;
  }
};
