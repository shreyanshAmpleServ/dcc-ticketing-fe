import axiosInstance from 'configs/axios';
import toast from 'react-hot-toast';
import { EmailConfiguration } from 'types';
import withToast from 'utils/withToast';

// export const NotificationSetting = async ({
//   page,
//   limit,
//   search
// }: {
//   page: number;
//   limit: number;
//   search?: string;
// }) => {
//   const res = await axiosInstance.get('/notification-setting', {
//     params: { page, limit, search }
//   });
//   return res.data;
// };

// services/EmailConfiguration/index.ts
export const notificationSetting = async ({}: // page,
// limit,
// search
{
  // page: number;
  // limit: number;
  // search?: string;
}) => {
  const res = await axiosInstance.get('/notification-setting', {
    // params: { page, limit, search }
  });
  return res.data;
};

export const createNotificationSetting = async (payload: any) => {
  const res = await withToast(() => axiosInstance.post('/notification-setting', payload));
  // console.log('Response from createNotificationSetting:', res);
  toast.success('Notification setting updated successfully');
  return res.data;
};

export const updateNotificationSetting = async ({
  id,
  payload
}: {
  id: number;
  payload: Partial<EmailConfiguration>;
}) => {
  const res = await axiosInstance.put(`/notification-setting/${id}`, payload);
  return res.data;
};
export const upsertNotificationSetting = async (payload: Partial<EmailConfiguration>) => {
  const res = await axiosInstance.post('/notification-setting/upsert', payload);
  return res.data;
};

export const deleteNotificationSetting = async (id: number) => {
  const res = await axiosInstance.delete(`/notification-setting/${id}`);
  return res.data;
};
