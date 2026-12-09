/**
 * Service for interacting with customers API
 */
import axiosInstance from 'configs/axios';
import { Customer } from 'types/Customers';
import withToast from 'utils/withToast';

/**
 * Fetch customers list
 * @param {Object} params - request parameters
 * @param {number} [params.page=1] - page number
 * @param {number} [params.limit=10] - limit of records per page
 * @param {string} [params.search] - search query
 * @param {string} [params.role] - customer role
 * @returns {Promise<Object>} - response data
 */
export const customersFn = async (params: { page?: number; limit?: number; search?: string; role?: string }) => {
  try {
    const response = await axiosInstance.get('/customers', { params });
    return response.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Fetch customer by id
 * @param {Customer} params - customer data
 * @returns {Promise<Customer>} - response data
 */
export const customerFn = async (params: Customer): Promise<Customer> => {
  try {
    const response = await axiosInstance.get(`/customers/${params.id}`);
    return response.data;
  } catch (error) {
    throw error;
  }
};
export const customerOptionsFn = async (params: { page?: number; limit?: number; search?: string; role?: string }) => {
  try {
    const response = await axiosInstance.get(`/customers-options`, { params });
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const customerTicketsFn = async (
  customerId: number,
  params?: { status?: string; page?: number; limit?: number }
) => {
  const response = await axiosInstance.get(`/customers/${customerId}/tickets`, { params });
  return response.data;
};

export const customerReportFn = async (
  customerId: number,
  params?: { year?: number | string }
) => {
  const response = await axiosInstance.get(`/customers/${customerId}/report`, { params });
  return response.data;
};

/**
 * Create customer
 * @param {Customer} body - customer data
 * @returns {Promise<Customer>} - response data
 */
export const createCustomerFn = async (body: Customer) => {
  try {
    const response = await withToast(() => axiosInstance.post('/customers', body));
    return response.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Update customer
 * @param {Customer} body - customer data
 * @returns {Promise<Customer>} - response data
 */
export const updateCustomerFn = async (body: Customer) => {
  const { id, ...rest } = body;
  const response = await withToast(() => axiosInstance.put(`/customers/${id}`, rest));
  return response.data;
};

/**
 * Delete customer
 * @param {Object} data - request data
 * @param {number[]} data.ids - customer ids
 * @returns {Promise<Object>} - response data
 */
export const deleteCustomerFn = async (data: { ids: number[] }) => {
  try {
    const response = await withToast(() => axiosInstance.delete(`/customers`, { data }));
    return response.data;
  } catch (error) {
    throw error;
  }
};

export type CustomerExportType = 'only_customer' | 'not_customer' | 'all';

export const exportCustomersFn = async (type: CustomerExportType): Promise<Blob> => {
  const response = await axiosInstance.get('/customers-export', {
    params: { type },
    responseType: 'blob'
  });
  return response.data;
};

export const importCustomersFn = async (file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await axiosInstance.post('/customers-import', formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
  return response.data;
};

export const downloadCustomerImportSampleFn = async (): Promise<Blob> => {
  const response = await axiosInstance.get('/customers-import-sample', {
    responseType: 'blob'
  });
  return response.data;
};
