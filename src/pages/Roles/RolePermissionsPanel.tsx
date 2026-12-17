import { Button, Checkbox, Chip } from '@mui/joy';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCheck, RotateCcw, Save, Shield, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import Loader from 'components/Loader';
import {
  rolePermissionsFn,
  RolePermissionItem,
  updateRolePermissionsFn
} from 'services/Roles';

interface RolePermissionsPanelProps {
  initialRoleId?: number | null;
}

const RolePermissionsPanel = ({ initialRoleId = null }: RolePermissionsPanelProps) => {
  const queryClient = useQueryClient();
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(initialRoleId);
  const [draftPermissions, setDraftPermissions] = useState<string[]>([]);

  const { data, isLoading } = useQuery({
    queryKey: ['role-permissions'],
    queryFn: rolePermissionsFn
  });

  const sections = data?.data?.sections || [];
  const roles = data?.data?.roles || [];

  useEffect(() => {
    if (initialRoleId) {
      setSelectedRoleId(initialRoleId);
    }
  }, [initialRoleId]);

  useEffect(() => {
    if (!roles.length) return;
    const exists = roles.some(r => r.role_id === selectedRoleId);
    if (!selectedRoleId || !exists) {
      setSelectedRoleId(roles[0].role_id);
    }
  }, [roles, selectedRoleId]);

  const selectedRole: RolePermissionItem | undefined = useMemo(
    () => roles.find(r => r.role_id === selectedRoleId),
    [roles, selectedRoleId]
  );

  useEffect(() => {
    if (selectedRole) {
      setDraftPermissions(selectedRole.permissions || []);
    }
  }, [selectedRole]);

  const hasChanges = useMemo(() => {
    if (!selectedRole) return false;
    const orig = [...(selectedRole.permissions || [])].sort();
    const curr = [...draftPermissions].sort();
    return orig.length !== curr.length || orig.some((v, idx) => v !== curr[idx]);
  }, [selectedRole, draftPermissions]);

  const { mutate: savePermissions, isPending: isSaving } = useMutation({
    mutationFn: updateRolePermissionsFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['role-permissions'] });
      queryClient.invalidateQueries({ queryKey: ['my-permissions'] });
    }
  });

  const toggleSection = (key: string) => {
    if (selectedRole?.is_admin && key === 'roles') return;
    setDraftPermissions(prev =>
      prev.includes(key) ? prev.filter(item => item !== key) : [...prev, key]
    );
  };

  const handleSelectAll = () => {
    setDraftPermissions(sections.map(s => s.key));
  };

  const handleClearAll = () => {
    setDraftPermissions(selectedRole?.is_admin ? ['roles'] : []);
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border border-slate-200">
        <Loader variant="orbital" size="md" text="Loading role permissions..." minHeight="py-14" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Left: Role Selector List */}
      <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
          <h2 className="text-sm font-semibold text-slate-900">Select Role</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Head, HR, Support Head &amp; Admin have all access by default and can be customized.
          </p>
        </div>

        <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
          {roles.map(role => {
            const isSelected = role.role_id === selectedRoleId;
            return (
              <button
                key={role.role_id}
                type="button"
                onClick={() => setSelectedRoleId(role.role_id)}
                className={`w-full text-left px-4 py-3 flex items-center justify-between gap-2 transition-colors ${
                  isSelected
                    ? 'bg-blue-50/80 border-l-4 border-l-blue-600'
                    : 'hover:bg-slate-50 border-l-4 border-l-transparent'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-900 capitalize truncate">
                      {role.role_name}
                    </span>
                    {role.is_default_full_access && (
                      <Chip size="sm" variant="soft" color="primary">
                        Default All
                      </Chip>
                    )}
                    {role.is_customized && (
                      <Chip size="sm" variant="soft" color="warning">
                        Custom
                      </Chip>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {role.permissions.length} of {sections.length} sections enabled
                  </p>
                </div>
                <Shield
                  className={`h-4 w-4 shrink-0 ${
                    isSelected ? 'text-blue-600' : 'text-slate-300'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Section Permissions Matrix */}
      <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {selectedRole ? (
          <>
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <ShieldCheck className="h-4 w-4 text-blue-600" />
                  <h2 className="text-base font-semibold text-slate-900 capitalize">
                    {selectedRole.role_name} Permissions
                  </h2>
                  {selectedRole.is_admin && (
                    <Chip size="sm" variant="soft" color="success">
                      Admin (Full Access)
                    </Chip>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedRole.is_admin
                    ? 'Admin has full access to all system sections.'
                    : selectedRole.is_default_full_access
                    ? 'This role has full access to all sections by default. Uncheck sections below to customize.'
                    : 'Choose which sections users with this role can see and access.'}
                </p>
              </div>

              {!selectedRole.is_admin && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outlined"
                    color="neutral"
                    startDecorator={<CheckCheck size={14} />}
                    onClick={handleSelectAll}
                  >
                    Select All
                  </Button>
                  <Button
                    size="sm"
                    variant="outlined"
                    color="neutral"
                    onClick={handleClearAll}
                  >
                    Clear
                  </Button>
                  {selectedRole.is_customized && (
                    <Button
                      size="sm"
                      variant="soft"
                      color="warning"
                      startDecorator={<RotateCcw size={14} />}
                      loading={isSaving}
                      onClick={() =>
                        savePermissions({
                          roleId: selectedRole.role_id,
                          resetToDefault: true
                        })
                      }
                    >
                      Reset Default
                    </Button>
                  )}
                  <Button
                    size="sm"
                    color="primary"
                    startDecorator={<Save size={14} />}
                    loading={isSaving}
                    disabled={!hasChanges}
                    onClick={() =>
                      savePermissions({
                        roleId: selectedRole.role_id,
                        permissions: draftPermissions
                      })
                    }
                  >
                    Save Permissions
                  </Button>
                </div>
              )}
            </div>

            <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {sections.map(section => {
                const checked = selectedRole.is_admin || draftPermissions.includes(section.key);
                const disabled = selectedRole.is_admin;

                return (
                  <label
                    key={section.key}
                    className={`flex items-start gap-3 p-3.5 rounded-xl border transition-all ${
                      disabled ? 'cursor-default' : 'cursor-pointer'
                    } ${
                      checked
                        ? 'bg-blue-50/50 border-blue-200 hover:border-blue-300'
                        : 'bg-slate-50/50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <Checkbox
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggleSection(section.key)}
                      sx={{ mt: 0.3 }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {section.label}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">
                          {section.routes[0]}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        {section.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </>
        ) : (
          <div className="p-8 text-center text-sm text-slate-500">
            Select a role on the left to manage its permissions.
          </div>
        )}
      </div>
    </div>
  );
};

export default RolePermissionsPanel;
