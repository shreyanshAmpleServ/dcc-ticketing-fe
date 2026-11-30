// services/CCTicket.ts
import axiosInstance from 'configs/axios';
import withToast from 'utils/withToast';

export interface AddCcParams {
  ticket_id: number;
  add_user_id: any;
  delete_user_ids: any;
  other_emails: any;
}

export const addCcToTicket = async (params: AddCcParams) => {
  const { ticket_id, add_user_id, delete_user_ids, other_emails } = params;

  try {
    const response = await withToast(() =>
      axiosInstance.put(`/ticket-cc-add/${ticket_id}`, {
        add_user_id,
        delete_user_ids,
        other_emails
      })
    );
    return response.data;
  } catch (error: any) {
    console.error('Error adding CC:', error.response?.data || error.message);
    throw error;
  }
};

// services/CCTicket.ts
