/**
 * Service for interacting with roles API
 */
import axiosInstance from 'configs/axios';
import toast from 'react-hot-toast';
import { Role } from 'types/Roles';
import withToast from 'utils/withToast';

/**
 * Fetch roles list
 * @param {Object} params - request parameters
 * @param {number} [params.page=1] - page number
 * @param {number} [params.limit=10] - of records per page
 * @param {string} [params.search] - search query
 * @returns {Promise<Object>} - response data
 */
export const rolesFn = async (params: { page?: number; limit?: number; search?: string }) => {
  try {
    const response = await axiosInstance.get('/role', { params });
    return response.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Fetch role by id
 * @param {number} id - role id
 * @returns {Promise<Role>} - response data
 */
export const roleFn = async (id: number): Promise<Role> => {
  try {
    const response = await axiosInstance.get(`/role/${id}`);
    return response.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Create role
 * @param {Role} body - role data
 * @returns {Promise<Role>} - response data
 */
export const createRoleFn = async (body: Role) => {
  try {
    const response = await withToast(() => axiosInstance.post('/role', body));
    return response.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Update role
 * @param {Role} body - role data
 * @returns {Promise<Role>} - response data
 */
export const updateRoleFn = async (body: Role) => {
  try {
    // destructure karke id ko alag kar lo
    const { id, ...updateData } = body;

    // id URL me bhejo, body me mat bhejo
    const response = await withToast(() => axiosInstance.put(`/role/${id}`, updateData));
    return response.data;
  } catch (error) {
    throw error;
  }
};

/**
 * Delete roles
 * @param {Object} data - request data
 * @param {number[]} data.ids - role ids
 * @returns {Promise<Object>} - response data
 */
export const deleteRoleFn = async (data: { ids: number[] }) => {
  try {
    if (data.ids.length >= 1) {
      const response = await withToast(async () => {
        const results = await Promise.all(data.ids.map(id => axiosInstance.delete(`/role/${id}`)));
        return results[results.length - 1];
      });
      return response.data;
    } else {
      toast.error('Please select at least one role to delete.');
      throw new Error('Please select at least one role to delete.');
    }
  } catch (error) {
    throw error;
  }
};

export interface AppSectionDefinition {
  key: string;
  label: string;
  description: string;
  routes: string[];
}

export interface RolePermissionItem {
  role_id: number;
  role_name: string;
  is_active: boolean;
  is_admin: boolean;
  is_default_full_access: boolean;
  is_customized: boolean;
  permissions: string[];
}

export const rolePermissionsFn = async (): Promise<{
  success: boolean;
  data: {
    sections: AppSectionDefinition[];
    roles: RolePermissionItem[];
  };
}> => {
  const response = await axiosInstance.get('/role-permissions');
  return response.data;
};

export const myPermissionsFn = async (): Promise<{
  success: boolean;
  data: {
    role_id: number;
    role_name: string;
    is_admin_equivalent: boolean;
    permissions: string[];
    sections: AppSectionDefinition[];
  };
}> => {
  const response = await axiosInstance.get('/my-permissions');
  return response.data;
};

export const updateRolePermissionsFn = async (payload: {
  roleId: number;
  permissions?: string[];
  resetToDefault?: boolean;
}) => {
  const response = await withToast(() =>
    axiosInstance.put(`/role-permissions/${payload.roleId}`, {
      permissions: payload.permissions,
      resetToDefault: payload.resetToDefault
    })
  );
  return response.data;
};
