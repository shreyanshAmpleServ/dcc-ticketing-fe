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
  console.log('Payload : ', body);
  const reqBody = new FormData();
  // if (body.avatar) {
  //   reqBody.append('avatar', body.avatar.File);
  // }
  if (body.avatar instanceof File) {
    reqBody.append('avatar', body.avatar);
  }
  reqBody.append('id', body?.id !== undefined ? String(body.id) : '');
  reqBody.append('first_name', body?.first_name || '');
  reqBody.append('last_name', body.last_name || '');
  reqBody.append('email', body.email || '');
  body.password_hash && reqBody.append('password_hash', body.password_hash || '');
  reqBody.append('role_id', body.role_id !== undefined ? String(body.role_id) : '');
  reqBody.append('department_id', body?.department_id !== undefined ? String(body.department_id) : '');
  reqBody.append('manager_id', body?.manager_id !== undefined ? String(body.manager_id) : '');
  reqBody.append('is_active', body.is_active ? 'true' : 'false');
  reqBody.append('phone', body.phone || '');
  if (body.signature !== undefined) {
    reqBody.append('signature', body.signature || '');
  }
  console.log('Req Body : ', reqBody.get('avatar'));
  try {
    const response = await withToast(() => axiosInstance.put(`/users/${body.id}`, reqBody));
    return response.data;
  } catch (error) {
    throw error;
  }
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
