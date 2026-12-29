import { Avatar, Button, Chip, Modal, ModalClose, ModalDialog, Option, Select, Sheet } from '@mui/joy';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Info, Layers, Search, Users, X } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { createGroupFn, updateGroupFn } from 'services/Groups';
import { usersFn } from 'services/users';
import { GroupPurposeOption, NotificationGroup } from 'types/Groups';

interface ManageGroupModalProps {
  open: boolean;
  onClose: () => void;
  selected: NotificationGroup | null;
  purposes: GroupPurposeOption[];
  initialPurpose?: string;
  isLoadingPurposes?: boolean;
  purposesError?: string;
  onRetryPurposes?: () => void;
}

interface SystemUserItem {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  avatar?: string;
  is_active?: boolean;
  user_role?: { id?: number; name?: string };
  user_department?: { id?: number; department_name?: string };
}

const ManageGroupModal: React.FC<ManageGroupModalProps> = ({
  open,
  onClose,
  selected,
  purposes,
  initialPurpose = '',
  isLoadingPurposes = false,
  purposesError = '',
  onRetryPurposes
}) => {
  const isEdit = Boolean(selected?.id);
  const queryClient = useQueryClient();

  const [groupName, setGroupName] = useState('');
  const [purpose, setPurpose] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [selectedUserIds, setSelectedUserIds] = useState<number[]>([]);
  const [userSearch, setUserSearch] = useState('');

  const { data: usersData, isLoading: isLoadingUsers } = useQuery({
    queryKey: ['users', 'group-by-options'],
    queryFn: () => usersFn({ page: 1, limit: 1000 }),
    enabled: open
  });

  const allUsers: SystemUserItem[] = useMemo(() => {
    const raw: SystemUserItem[] = usersData?.data || [];
    return raw.filter(u => u && u.is_active !== false);
  }, [usersData]);

  useEffect(() => {
    if (!open) return;
    if (selected) {
      setGroupName(selected.group_name || '');
      setPurpose(selected.purpose || '');
      setDescription(selected.description || '');
      setIsActive(selected.is_active ?? true);
      setSelectedUserIds(
        Array.isArray(selected.user_ids)
          ? selected.user_ids.map(Number).filter(Boolean)
          : (selected.users || []).map(u => Number(u.id)).filter(Boolean)
      );
    } else {
      const firstAvailable = purposes.find(p => !p.is_assigned)?.key || '';
      const validInitial =
        initialPurpose && !purposes.find(p => p.key === initialPurpose)?.is_assigned
          ? initialPurpose
          : firstAvailable;
      setGroupName('');
      setPurpose(validInitial);
      setDescription('');
      setIsActive(true);
      setSelectedUserIds([]);
    }
    setUserSearch('');
  }, [open, selected, initialPurpose]);

  useEffect(() => {
    if (!open || selected || purpose || purposes.length === 0) return;
    const validInitial =
      initialPurpose && !purposes.find(p => p.key === initialPurpose)?.is_assigned
        ? initialPurpose
        : purposes.find(p => !p.is_assigned)?.key || '';
    if (validInitial) {
      setPurpose(validInitial);
    }
  }, [open, selected, initialPurpose, purpose, purposes]);

  const selectedPurposeMeta = useMemo(
    () => purposes.find(p => p.key === purpose) || null,
    [purposes, purpose]
  );

  const selectedUsers = useMemo(() => {
    const map = new Map(allUsers.map(u => [u.id, u]));
    return selectedUserIds
      .map(id => {
        const fromList = map.get(id);
        if (fromList) return fromList;
        const fromSelected = selected?.users?.find(u => u.id === id);
        if (fromSelected) {
          return {
            id: fromSelected.id,
            first_name: fromSelected.first_name,
            last_name: fromSelected.last_name,
            email: fromSelected.email,
            avatar: fromSelected.avatar || undefined,
            user_role: { name: fromSelected.role }
          };
        }
        return null;
      })
      .filter((u): u is SystemUserItem => Boolean(u));
  }, [allUsers, selectedUserIds, selected]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return allUsers;
    return allUsers.filter(u => {
      const fullName = `${u.first_name || ''} ${u.last_name || ''}`.toLowerCase();
      return (
        fullName.includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.user_role?.name || '').toLowerCase().includes(q) ||
        (u.user_department?.department_name || '').toLowerCase().includes(q)
      );
    });
  }, [allUsers, userSearch]);

  const toggleUser = (userId: number) => {
    setSelectedUserIds(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const selectAllFiltered = () => {
    const filteredIds = filteredUsers.map(u => u.id);
    setSelectedUserIds(prev => Array.from(new Set([...prev, ...filteredIds])));
  };

  const invalidateGroupQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['groups'] }),
      queryClient.invalidateQueries({ queryKey: ['group-purposes'] })
    ]);
  };

  const { mutate: createGroup, isPending: isCreating } = useMutation({
    mutationFn: createGroupFn,
    onSuccess: async () => {
      await invalidateGroupQueries();
      onClose();
    }
  });

  const { mutate: updateGroup, isPending: isUpdating } = useMutation({
    mutationFn: updateGroupFn,
    onSuccess: async () => {
      await invalidateGroupQueries();
      onClose();
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const cleanName = groupName.trim();
    if (!cleanName) {
      toast.error('Please enter a group name');
      return;
    }

    if (!purpose) {
      toast.error('Please select a purpose for this group');
      return;
    }

    const chosenPurpose = purposes.find(p => p.key === purpose);
    if (chosenPurpose?.is_assigned && chosenPurpose.assigned_group_id !== selected?.id) {
      toast.error(`Purpose "${chosenPurpose.label}" is already assigned to "${chosenPurpose.assigned_group_name}".`);
      return;
    }

    if (selectedUserIds.length === 0) {
      toast.error('Please select at least one user to add to this group');
      return;
    }

    if (isEdit && selected) {
      updateGroup({
        id: selected.id,
        group_name: cleanName,
        purpose,
        description: description.trim(),
        is_active: isActive,
        user_ids: selectedUserIds
      });
    } else {
      createGroup({
        group_name: cleanName,
        purpose,
        description: description.trim(),
        is_active: isActive,
        user_ids: selectedUserIds
      });
    }
  };

  const isSaving = isCreating || isUpdating;

  return (
    <Modal open={open} onClose={onClose}>
      <ModalDialog
        size="lg"
        component={Sheet}
        className="!w-[94vw] md:!w-[680px] max-h-[92vh] overflow-hidden flex flex-col"
        sx={{ p: 0 }}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
              <Layers size={18} />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-semibold text-slate-900">
                {isEdit ? 'Edit Group By' : 'Create Group By'}
              </h3>
              <p className="text-xs text-slate-500">
                Group users together so every member receives an email for the selected operation. Only one group is allowed per purpose.
              </p>
            </div>
          </div>
          <ModalClose onClick={onClose} />
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-5 overflow-y-auto flex-1 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Group Name */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Group Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={groupName}
                  onChange={e => setGroupName(e.target.value)}
                  placeholder="e.g., New Ticket Alert Team"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              {/* Purpose Dropdown */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Group Purpose (Operation) <span className="text-red-500">*</span>
                </label>
                <Select
                  value={purpose || null}
                  onChange={(_, val) => setPurpose(val || '')}
                  placeholder={
                    isLoadingPurposes && purposes.length === 0
                      ? 'Loading operation purposes...'
                      : 'Select operation purpose...'
                  }
                  renderValue={selectedOption => {
                    const matched = purposes.find(p => p.key === selectedOption?.value);
                    return matched ? matched.label : selectedOption?.label || 'Select operation purpose...';
                  }}
                  sx={{ width: '100%', minHeight: '38px' }}
                >
                  {purposes.length === 0 ? (
                    <Option value="__empty__" disabled>
                      {isLoadingPurposes
                        ? 'Loading operation purposes...'
                        : purposesError
                          ? 'Failed to load operation purposes'
                          : 'No operation purposes available'}
                    </Option>
                  ) : (
                    purposes.map(p => {
                      const takenByOther = p.is_assigned && p.assigned_group_id !== selected?.id;
                      return (
                        <Option key={p.key} value={p.key} disabled={takenByOther}>
                          <div className="flex items-center justify-between gap-2 w-full">
                            <span className="truncate">{p.label}</span>
                            {takenByOther ? (
                              <span className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded shrink-0">
                                Used ({p.assigned_group_name})
                              </span>
                            ) : (
                              <span className="text-[11px] text-slate-400 shrink-0">{p.category}</span>
                            )}
                          </div>
                        </Option>
                      );
                    })
                  )}
                </Select>
                {purposesError && purposes.length === 0 && (
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs text-red-600">
                    <span className="truncate" title={purposesError}>
                      {purposesError}
                    </span>
                    {onRetryPurposes && (
                      <button
                        type="button"
                        onClick={onRetryPurposes}
                        className="font-semibold text-blue-600 hover:underline shrink-0"
                      >
                        Retry
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Selected Purpose Details Info Banner */}
            {selectedPurposeMeta && (
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-blue-50/70 border border-blue-200 text-xs text-blue-900">
                <Info className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">{selectedPurposeMeta.label}: </span>
                  <span className="text-blue-800">{selectedPurposeMeta.description}</span>
                </div>
              </div>
            )}

            {/* Description (Optional) */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Description <span className="text-xs text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Notes about why these users are grouped for this operation..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* User Multi-Selector */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-sm font-medium text-slate-700 flex items-center gap-2">
                  <Users className="h-4 w-4 text-slate-500" />
                  <span>
                    Select Users <span className="text-red-500">*</span>
                  </span>
                  {selectedUserIds.length > 0 && (
                    <Chip size="sm" variant="soft" color="primary">
                      {selectedUserIds.length} selected
                    </Chip>
                  )}
                </label>
                <div className="flex items-center gap-2">
                  {filteredUsers.length > 0 && (
                    <button
                      type="button"
                      onClick={selectAllFiltered}
                      className="text-xs font-medium text-blue-600 hover:text-blue-700"
                    >
                      Select {userSearch ? 'matching' : 'all'}
                    </button>
                  )}
                  {selectedUserIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedUserIds([])}
                      className="text-xs font-medium text-red-600 hover:text-red-700"
                    >
                      Clear all
                    </button>
                  )}
                </div>
              </div>

              {/* Selected Users Chips */}
              {selectedUsers.length > 0 && (
                <div className="flex flex-wrap gap-1.5 p-2.5 bg-slate-50 border border-slate-200 rounded-lg max-h-28 overflow-y-auto">
                  {selectedUsers.map(u => {
                    const name = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email;
                    return (
                      <span
                        key={u.id}
                        className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-800 border border-blue-200"
                      >
                        <span className="h-4 w-4 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px] font-bold">
                          {(name[0] || 'U').toUpperCase()}
                        </span>
                        <span className="truncate max-w-[160px]">{name}</span>
                        <button
                          type="button"
                          onClick={() => toggleUser(u.id)}
                          className="text-blue-500 hover:text-blue-800 rounded-full p-0.5"
                          aria-label={`Remove ${name}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}

              {/* Search Users */}
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={e => setUserSearch(e.target.value)}
                  placeholder="Search users by name, email, role, or department..."
                  className="w-full pl-9 pr-8 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                {userSearch && (
                  <button
                    type="button"
                    onClick={() => setUserSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Scrollable User Checklist */}
              <div className="border border-slate-200 rounded-lg overflow-y-auto max-h-56 divide-y divide-slate-100 bg-white">
                {isLoadingUsers ? (
                  <div className="px-4 py-6 text-center text-sm text-slate-500">Loading users...</div>
                ) : filteredUsers.length === 0 ? (
                  <div className="px-4 py-6 text-center text-sm text-slate-500">
                    {userSearch ? `No users matching "${userSearch}"` : 'No active users available'}
                  </div>
                ) : (
                  filteredUsers.map(u => {
                    const checked = selectedUserIds.includes(u.id);
                    const fullName = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => toggleUser(u.id)}
                        className={`w-full px-3.5 py-2.5 flex items-center gap-3 text-left transition-colors ${
                          checked ? 'bg-blue-50/70 hover:bg-blue-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                            checked
                              ? 'bg-blue-600 border-blue-600 text-white'
                              : 'bg-white border-slate-300'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        <Avatar
                          alt={fullName}
                          src={u.avatar}
                          size="sm"
                          sx={{ '--Avatar-size': '32px' }}
                        >
                          {!u.avatar && (fullName[0] || 'U').toUpperCase()}
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate capitalize">{fullName}</p>
                          <p className="text-xs text-slate-500 truncate">{u.email}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {u.user_department?.department_name && (
                            <span className="hidden sm:inline-block text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                              {u.user_department.department_name}
                            </span>
                          )}
                          {u.user_role?.name && (
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                              {u.user_role.name}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Active Status */}
            <label className="inline-flex items-center gap-2 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={isActive}
                onChange={e => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-sm font-medium text-slate-700">
                Active (send email notifications to group users when this operation occurs)
              </span>
            </label>
          </div>

          {/* Footer */}
          <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2.5">
            <Button variant="outlined" color="neutral" onClick={onClose} disabled={isSaving}>
              Cancel
            </Button>
            <Button type="submit" loading={isSaving}>
              {isEdit ? 'Update Group' : 'Create Group'}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </Modal>
  );
};

export default ManageGroupModal;
