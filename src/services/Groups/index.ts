import axiosInstance from 'configs/axios';
import { GroupPurposeOption, NotificationGroup } from 'types/Groups';
import withToast from 'utils/withToast';

export const groupPurposesFn = async (): Promise<{
  success: boolean;
  message: string;
  data: GroupPurposeOption[];
}> => {
  const response = await axiosInstance.get('/groups/purposes');
  return response.data;
};

export const groupsFn = async (params?: {
  page?: number;
  limit?: number;
  search?: string;
  purpose?: string;
  activeOnly?: string;
}) => {
  const response = await axiosInstance.get('/groups', { params });
  return response.data;
};

export const groupFn = async (id: number): Promise<{ success: boolean; data: NotificationGroup }> => {
  const response = await axiosInstance.get(`/groups/${id}`);
  return response.data;
};

export const createGroupFn = async (body: {
  group_name: string;
  purpose: string;
  description?: string;
  is_active?: boolean;
  user_ids: number[];
}) => {
  const response = await withToast(() => axiosInstance.post('/groups', body));
  return response.data;
};

export const updateGroupFn = async (body: {
  id: number;
  group_name?: string;
  purpose?: string;
  description?: string;
  is_active?: boolean;
  user_ids?: number[];
}) => {
  const { id, ...payload } = body;
  const response = await withToast(() => axiosInstance.put(`/groups/${id}`, payload));
  return response.data;
};

export const deleteGroupFn = async (payload: number | { ids: number[] }) => {
  if (typeof payload === 'number') {
    const response = await withToast(() => axiosInstance.delete(`/groups/${payload}`));
    return response.data;
  }
  const response = await withToast(() => axiosInstance.delete('/groups', { data: payload }));
  return response.data;
};
