import { apiClient } from './client';

export interface FunctionPermission {
  code: string;
  name: string;
  description: string | null;
  isRequiredForAdmin: boolean;
}

export interface RolePermissions {
  id: string;
  code: string;
  name: string;
  description: string | null;
  permissionCodes: string[];
  isProtected: boolean;
}

/** Vai trò có thể gán cho tài khoản nội bộ. */
export interface RoleOption {
  code: string;
  name: string;
}

export const rolePermissionsApi = {
  async getPermissions() {
    const { data } = await apiClient.get<FunctionPermission[]>('/permissions');
    return data;
  },
  async getRoles() {
    const { data } = await apiClient.get<RolePermissions[]>('/roles');
    return data;
  },
  async options() {
    const { data } = await apiClient.get<RoleOption[]>('/roles/options');
    return data;
  },
  async create(input: { name: string; description: string | null }) {
    const { data } = await apiClient.post<RolePermissions>('/roles', input);
    return data;
  },
  async update(roleId: string, permissionCodes: string[], expectedPermissionCodes: string[]) {
    const { data } = await apiClient.put<RolePermissions>(`/roles/${roleId}/permissions`, { permissionCodes, expectedPermissionCodes });
    return data;
  },
};
