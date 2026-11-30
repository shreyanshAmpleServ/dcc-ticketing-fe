import axiosInstance from 'configs/axios';
import withToast from 'utils/withToast';

export const slaFn = async () => {
  const { data } = await axiosInstance.get('/SLA');
  return data;
};

export const upsertSLAFn = async (payload: any) => {
  const { data } = await withToast(() => axiosInstance.post('/SLA', payload));
  return data;
};

export const deleteSLAFn = async (id: number) => {
  const { data } = await axiosInstance.delete(`/SLA/${id}`);
  return data;
};
