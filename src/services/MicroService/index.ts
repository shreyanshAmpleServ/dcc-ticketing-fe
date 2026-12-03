import axiosInstance from 'configs/axios';
import { MicroService } from 'types';
import withToast from 'utils/withToast';

export const microServicesFn = async (params: {
  page?: number;
  limit?: number;
  search?: string;
  activeOnly?: boolean;
}) => {
  const response = await axiosInstance.get('/micro-services', {
    params: {
      ...params,
      ...(params.activeOnly !== undefined ? { activeOnly: String(params.activeOnly) } : {})
    }
  });
  return response.data;
};

export const microServiceFn = async (id: number) => {
  const response = await axiosInstance.get(`/micro-services/${id}`);
  return response.data;
};

export const createMicroServiceFn = async (
  body: Pick<MicroService, 'service_name' | 'description'> &
    Partial<Pick<MicroService, 'category' | 'is_active'>>
) => {
  const response = await withToast(() => axiosInstance.post('/micro-services', body));
  return response.data;
};

export const updateMicroServiceFn = async (
  body: { id: number } & Partial<Pick<MicroService, 'service_name' | 'category' | 'description' | 'is_active'>>
) => {
  const { id, ...payload } = body;
  const response = await withToast(() => axiosInstance.put(`/micro-services/${id}`, payload));
  return response.data;
};

export const deleteMicroServiceFn = async (id: number) => {
  const response = await withToast(() => axiosInstance.delete(`/micro-services/${id}`));
  return response.data;
};
