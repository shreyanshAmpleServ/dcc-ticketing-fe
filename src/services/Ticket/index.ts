/**
 * Service for interacting with tickets API
 */
import axiosInstance from 'configs/axios';
import { Ticket, TicketAttachment } from 'types/Tickets';
import withToast from 'utils/withToast';

/**
 * Fetch tickets list
 * @param {Object} params - request parameters
 * @param {number} [params.page=1] - page number
 * @param {number} [params.limit=10] - number of records per page
 * @param {string} [params.search] - search query
 * @returns {Promise<Object>} - response data
 */
export const ticketsCustomerFn = async (params: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string; // <-- optional banaya
  reopen_count?: string;
  priority?: string; // <-- optional banaya
  assigned_agent_id?: number; // <-- optional banaya
  customer_id?: number; // <-- optional banaya
  support_level_id?: string;
  start_date?: any;
  end_date?: any;
}) => {
  try {
    const response = await axiosInstance.get('/ticket-for-customer', { params });
    return response.data;
  } catch (error) {
    throw error;
  }
};
export const ticketsFn = async (params: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string; // supports single or comma-separated statuses
  reopen_count?: string;
  priority?: string; // supports single or comma-separated priorities
  sla_status?: string; // supports single or comma-separated SLA statuses
  assigned_agent_id?: number;
  assigned_to?: string; // e.g., 'unassigned' | 'assigned'
  customer_id?: number;
  support_level_id?: string;
  tags?: string; // supports single or comma-separated tags (e.g., 'Spam')
  isSpam?: string; // 'Y' (spam only) | 'N' (non-spam only)
  start_date?: any;
  end_date?: any;
  sort_by?: string;
  sort_order?: 'asc' | 'desc' | '';
}) => {
  try {
    const response = await axiosInstance.get('/ticket', { params });
    return response.data;
  } catch (error) {
    throw error;
  }
};
export const ticketsListFn = async (params: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string; // <-- optional banaya
  priority?: string; // <-- optional banaya
  assigned_agent_id?: number; // <-- optional banaya
}) => {
  try {
    const response = await axiosInstance.get('/ticket-list', { params });
    return response.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Fetch ticket by id
 * @param {number} id - ticket id
 * @returns {Promise<Ticket>} - response data
 */
export const ticketFn = async (id: number): Promise<any> => {
  try {
    const response = await axiosInstance.get(`/ticket/${id}`);
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const ticketAttachmentFn = async (id: number): Promise<any[]> => {
  try {
    const response = await axiosInstance.get(`/ticket-attachment/${id}`);

    if (response.status === 200 && response.data) {
      // Extract ticket_attachments array
      return response.data.data?.ticket_attachments || [];
    }

    throw new Error(response.data?.message || 'Failed to fetch ticket attachments');
  } catch (error: any) {
    if (error.response?.data?.message) {
      throw new Error(error.response.data.message);
    }
    throw new Error(error.message || 'Something went wrong while fetching attachments');
  }
};
/**
 * Create ticket
 * @param {Ticket} body - ticket data
 * @returns {Promise<Ticket>} - response data
 */
export const createTicketFn = async (body: Partial<Ticket>) => {
  try {
    const response = await withToast(() => axiosInstance.post('/ticket', body));
    return response.data;
  } catch (error) {
    throw error;
  }
};
export const createTicketAttachmentFn = async (body: Partial<TicketAttachment>) => {
  const formData = new FormData();
  formData.append('ticket_id', String(body.ticket_id));
  formData.append('file_name', String(body.file_name));
  formData.append('file_path', body?.file_path);
  formData.append('is_public', body?.is_public);
  try {
    const response = await withToast(() => axiosInstance.post('/ticket-attachment', formData));
    return response.data;
  } catch (error) {
    throw error;
  }
};
export const deleteTicketAttachmentFn = async (id: number) => {
  try {
    const response = await withToast(() => axiosInstance.delete(`/ticket-attachment/${id}`));
    return response.data;
  } catch (error) {
    throw error;
  }
};
export const createCommentFn = async (body: any, options?: { silent?: boolean }) => {
  try {
    const req = () => axiosInstance.post('/ticket-comment', body);
    const response = options?.silent ? await req() : await withToast(req);
    return response.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Update ticket
 * @param {Ticket} body - ticket data
 * @returns {Promise<Ticket>} - response data
 */
export const updateTicketFn = async (
  body: Partial<Ticket> & { from_reply?: boolean },
  options?: { silent?: boolean }
) => {
  try {
    const { id, ...datas } = body;
    const hasFile = (datas as any).attachment_urls instanceof File;
    if (hasFile) {
      const formData = new FormData();
      Object.entries(datas).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          formData.append(key, value as any);
        }
      });
      const req = () =>
        axiosInstance.put(`/ticket/${id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      const response = options?.silent ? await req() : await withToast(req);
      return response.data;
    }
    const req = () => axiosInstance.put(`/ticket/${id}`, { ...datas });
    const response = options?.silent ? await req() : await withToast(req);
    return response.data;
  } catch (error) {
    throw error;
  }
};
export const updateTicketActionFn = async (body: Partial<Ticket>) => {
  try {
    const { id, ...datas } = body;
    const response = await withToast(() => axiosInstance.put(`/ticket-action/${id}`, { ...datas }));
    return response.data;
  } catch (error) {
    throw error;
  }
};
export const mergeTicketFn = async (body: Partial<Ticket>) => {
  try {
    const { id, ...datas } = body;
    const response = await withToast(() => axiosInstance.put(`/ticket-merge/${id}`, { ...datas }));
    return response.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Delete tickets
 * @param {Object} data - request data
 * @param {number[]} data.ids - ticket ids
 * @returns {Promise<Object>} - response data
 */
export const deleteTicketFn = async (data: { ids: number[] }) => {
  try {
    const response = await withToast(() => axiosInstance.delete(`/ticket`, { data }));
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const suspendedTicketsFn = async (params: {
  page?: number;
  limit?: number;
  search?: string;
  sort_by?: string;
  sort_order?: 'asc' | 'desc' | '';
}) => {
  const response = await axiosInstance.get('/suspended-tickets', { params });
  return response.data;
};

export const recoverSuspendedTicketsFn = async (data: { id?: number; ids?: number[] }) => {
  const response = await withToast(() =>
    axiosInstance.post('/suspended-tickets/recover', data)
  );
  return response.data;
};

export const permanentlyDeleteSuspendedTicketsFn = async (data: { id?: number; ids?: number[] }) => {
  const response = await withToast(() =>
    axiosInstance.delete('/suspended-tickets/permanent', { data })
  );
  return response.data;
};

export const deletedTicketsFn = async (params: {
  page?: number;
  limit?: number;
  search?: string;
  tags?: string;
  isSpam?: string; // 'Y' | 'N'
  sort_by?: string;
  sort_order?: 'asc' | 'desc' | '';
}) => {
  const response = await axiosInstance.get('/deleted-tickets', { params });
  return response.data;
};

export const unspamTicketFn = async (id: number) => {
  const response = await withToast(() =>
    axiosInstance.put(`/ticket/${id}/unspam`)
  );
  return response.data;
};

export const restoreTicketFn = async (data: { id?: number; ids?: number[] }) => {
  const response = await withToast(() =>
    axiosInstance.post('/deleted-tickets/restore', data)
  );
  return response.data;
};

export const permanentlyDeleteTicketFn = async (data: { id?: number; ids?: number[] }) => {
  const response = await withToast(() =>
    axiosInstance.delete('/deleted-tickets/permanent', { data })
  );
  return response.data;
};

export interface ZendeskEmailJobStatus {
  status: 'idle' | 'running' | 'completed' | 'failed';
  startedAt?: string;
  finishedAt?: string;
  totalEligible: number;
  sent: number;
  skipped: number;
  failed: number;
  includeHistory: 'latest' | 'full';
  error?: string;
}

export interface ZendeskImportStatus {
  isImporting: boolean;
  isSendingEmails?: boolean;
  status: 'idle' | 'running' | 'completed' | 'failed';
  startedAt?: string;
  finishedAt?: string;
  imported: number;
  updatedExisting?: number;
  skipped: number;
  failed: number;
  totalScanned: number;
  totalExpected?: number | null;
  commentsImported?: number;
  attachmentsUploaded?: number;
  attachmentsFailed?: number;
  emailsSent?: number;
  emailsSkipped?: number;
  emailsFailed?: number;
  createdFrom?: string | null;
  excludedStatuses?: string[];
  syncExistingNumbers?: boolean;
  sendCustomerEmail?: boolean;
  emailIncludeHistory?: 'latest' | 'full';
  emailJob?: ZendeskEmailJobStatus;
  error?: string;
}

export interface ZendeskContinuationSummary {
  totalZendeskTickets: number;
  legacyNumberCount: number;
  activeZendeskTickets: number;
  alreadyNotifiedCount: number;
  eligibleCount: number;
  skippedNoOrInvalidEmailCount: number;
  skippedBlockedByWhitelistCount: number;
  customerEmailsDisabled: boolean;
  whitelistActive: boolean;
  whitelistCount: number;
  supportEmail: string;
  sampleEligible: Array<{
    id: number;
    ticket_number: string;
    zendesk_ticket_id: number;
    subject: string;
    customer_email: string;
    status: string;
  }>;
}

export const importZendeskTicketsFn = async (options?: {
  createdFrom?: string | null;
  excludedStatuses?: string[];
  syncExistingNumbers?: boolean;
  sendCustomerEmail?: boolean;
  emailIncludeHistory?: 'latest' | 'full';
  customEmailMessage?: string | null;
}) => {
  const response = await withToast(() =>
    axiosInstance.post('/import-zendesk-tickets', {
      createdFrom: options?.createdFrom || null,
      excludedStatuses: options?.excludedStatuses,
      syncExistingNumbers: options?.syncExistingNumbers ?? true,
      sendCustomerEmail: options?.sendCustomerEmail ?? false,
      emailIncludeHistory: options?.emailIncludeHistory ?? 'latest',
      customEmailMessage: options?.customEmailMessage || null
    })
  );
  return response.data;
};

export const zendeskImportStatusFn = async (): Promise<{
  success: boolean;
  data: ZendeskImportStatus;
}> => {
  const response = await axiosInstance.get('/import-zendesk-tickets/status');
  return response.data;
};

export const zendeskContinuationSummaryFn = async (): Promise<{
  success: boolean;
  data: ZendeskContinuationSummary;
}> => {
  const response = await axiosInstance.get('/import-zendesk-tickets/continuation-summary');
  return response.data;
};

export const sendZendeskContinuationEmailsFn = async (options?: {
  includeHistory?: 'latest' | 'full';
  customMessage?: string | null;
  ticketIds?: number[];
}) => {
  const response = await withToast(() =>
    axiosInstance.post('/import-zendesk-tickets/send-continuation-emails', {
      includeHistory: options?.includeHistory ?? 'latest',
      customMessage: options?.customMessage || null,
      ticketIds: options?.ticketIds
    })
  );
  return response.data;
};

export const backfillZendeskTicketNumbersFn = async () => {
  const response = await withToast(() =>
    axiosInstance.post('/import-zendesk-tickets/backfill-numbers')
  );
  return response.data;
};

export interface UnsolvedTicketItem {
  id: number;
  ticket_number: string;
  subject: string;
  status: string;
  sla_status: string;
  tags?: string | null;
  isSpam?: string | null;
  priority: string;
  customer_name: string;
  customer_email: string;
  created_at: string;
  updated_at: string;
  is_unassigned: boolean;
  has_customer_reply?: boolean;
  last_customer_reply_at?: string | null;
}

export interface UnsolvedUserGroup {
  user: {
    id: number;
    name: string;
    email: string;
    role: string;
    department: string;
    isSupportHead: boolean;
  };
  totalUnsolved: number;
  newCount?: number;
  openCount: number;
  inProgressCount: number;
  breachedCount: number;
  unassignedCount: number;
  tickets: UnsolvedTicketItem[];
}

export interface UnsolvedTicketsByUserResponse {
  success: boolean;
  data: {
    summary: {
      totalUnsolved: number;
      assignedCount: number;
      unassignedToHeadCount: number;
      breachedCount: number;
      userCount: number;
    };
    supportHeadUser: {
      id: number;
      name: string;
      email: string;
      role: string;
      department: string;
    };
    groups: UnsolvedUserGroup[];
  };
}

export const unsolvedTicketsByUserFn = async (): Promise<UnsolvedTicketsByUserResponse> => {
  const response = await axiosInstance.get('/ticket-unsolved-by-user');
  return response.data;
};
