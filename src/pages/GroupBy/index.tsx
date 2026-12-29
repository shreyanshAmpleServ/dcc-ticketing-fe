import { Avatar, Button, Chip, IconButton, Input, Modal, ModalClose, ModalDialog, Option, Select, Sheet, Stack, Typography } from '@mui/joy';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import PopConfirm from 'components/PopConfirm';
import { AlertCircle, CheckCircle2, Edit, Eye, Layers, Mail, Plus, Search, Trash2, Users } from 'lucide-react';
import moment from 'moment';
import React, { useMemo, useState } from 'react';
import { deleteGroupFn, groupPurposesFn, groupsFn, updateGroupFn } from 'services/Groups';
import CustomTable, { CustomTableColumn } from 'shared/CustomTable';
import { GroupPurposeOption, NotificationGroup } from 'types/Groups';
import ManageGroupModal from './ManageGroupModal';

const GroupByManagement: React.FC = () => {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [purposeFilter, setPurposeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedKeys, setSelectedKeys] = useState<React.Key[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<NotificationGroup | null>(null);
  const [prefillPurpose, setPrefillPurpose] = useState('');
  const [membersModalGroup, setMembersModalGroup] = useState<NotificationGroup | null>(null);

  const {
    data: purposesRes,
    isLoading: isLoadingPurposes,
    isError: isPurposesError,
    error: purposesError,
    refetch: refetchPurposes
  } = useQuery({
    queryKey: ['group-purposes'],
    queryFn: groupPurposesFn
  });
  const purposes: GroupPurposeOption[] = Array.isArray(purposesRes?.data) ? purposesRes.data : [];
  const purposesErrorMessage = isPurposesError
    ? (purposesError as any)?.message || 'Failed to load operation purposes.'
    : '';

  const {
    data: groupsRes,
    isLoading,
    isError: isGroupsError,
    error: groupsError,
    refetch: refetchGroups
  } = useQuery({
    queryKey: ['groups', currentPage, pageSize, search, purposeFilter, statusFilter],
    queryFn: () =>
      groupsFn({
        page: currentPage,
        limit: pageSize,
        search: search.trim() || undefined,
        purpose: purposeFilter !== 'all' ? purposeFilter : undefined,
        activeOnly:
          statusFilter === 'active' ? 'true' : statusFilter === 'inactive' ? 'false' : undefined
      })
  });

  const groups: NotificationGroup[] = Array.isArray(groupsRes?.data) ? groupsRes.data : [];
  const groupsErrorMessage = isGroupsError
    ? (groupsError as any)?.message || 'Failed to load groups.'
    : '';
  const pagination = groupsRes?.pagination;

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['groups'] }),
      queryClient.invalidateQueries({ queryKey: ['group-purposes'] })
    ]);
  };

  const { mutate: deleteGroup, isPending: isDeleting } = useMutation({
    mutationFn: deleteGroupFn,
    onSuccess: async () => {
      setSelectedKeys([]);
      await invalidateAll();
    }
  });

  const { mutate: toggleGroupStatus } = useMutation({
    mutationFn: (group: NotificationGroup) =>
      updateGroupFn({
        id: group.id,
        is_active: !group.is_active
      }),
    onSuccess: async () => {
      await invalidateAll();
    }
  });

  const availablePurposesCount = useMemo(
    () => purposes.filter(p => !p.is_assigned).length,
    [purposes]
  );

  const assignedPurposesCount = useMemo(
    () => purposes.filter(p => p.is_assigned).length,
    [purposes]
  );

  const openCreate = (purposeKey = '') => {
    setSelectedGroup(null);
    setPrefillPurpose(purposeKey);
    setModalOpen(true);
  };

  const openEdit = (group: NotificationGroup) => {
    setSelectedGroup(group);
    setPrefillPurpose('');
    setModalOpen(true);
  };

  const columns: CustomTableColumn<NotificationGroup>[] = [
    {
      key: 'group_name',
      dataIndex: 'group_name',
      title: 'GROUP NAME',
      sortable: true,
      width: 240,
      render: (_: any, record: NotificationGroup) => (
        <div className="space-y-0.5">
          <Typography level="body-sm" fontWeight="lg" sx={{ color: 'text.primary' }}>
            {record.group_name}
          </Typography>
          {record.description && (
            <p className="text-xs text-slate-500 truncate max-w-[220px]" title={record.description}>
              {record.description}
            </p>
          )}
        </div>
      )
    },
    {
      key: 'purpose',
      dataIndex: 'purpose',
      title: 'PURPOSE (OPERATION)',
      sortable: true,
      width: 260,
      render: (_: any, record: NotificationGroup) => (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Chip size="sm" variant="soft" color="primary">
              {record.purpose_label || record.purpose}
            </Chip>
            {record.purpose_category && (
              <span className="text-[11px] text-slate-400 font-medium">{record.purpose_category}</span>
            )}
          </div>
          {record.purpose_description && (
            <p className="text-xs text-slate-500 truncate max-w-[250px]" title={record.purpose_description}>
              {record.purpose_description}
            </p>
          )}
        </div>
      )
    },
    {
      key: 'users',
      dataIndex: 'users',
      title: 'GROUP USERS',
      width: 280,
      render: (_: any, record: NotificationGroup) => {
        const members = record.users || [];
        const preview = members.slice(0, 3);
        const remaining = members.length - preview.length;

        return (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                setMembersModalGroup(record);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 hover:border-blue-200 text-xs font-semibold transition-colors"
              title="Click to view all group members"
            >
              <Users className="h-3.5 w-3.5" />
              <span>{members.length} {members.length === 1 ? 'User' : 'Users'}</span>
            </button>

            <div className="flex flex-wrap items-center gap-1">
              {preview.map(u => {
                const name = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email;
                return (
                  <span
                    key={u.id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200/80 text-[11px] font-medium"
                    title={u.email}
                  >
                    {name}
                  </span>
                );
              })}
              {remaining > 0 && (
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    setMembersModalGroup(record);
                  }}
                  className="text-[11px] font-semibold text-blue-600 hover:underline px-1"
                >
                  +{remaining} more
                </button>
              )}
            </div>
          </div>
        );
      }
    },
    {
      key: 'is_active',
      dataIndex: 'is_active',
      title: 'STATUS',
      align: 'center',
      sortable: true,
      render: (_: any, record: NotificationGroup) => (
        <button
          type="button"
          onClick={e => {
            e.stopPropagation();
            toggleGroupStatus(record);
          }}
          title="Click to toggle active status"
        >
          <Chip size="sm" variant="soft" color={record.is_active ? 'success' : 'danger'}>
            {record.is_active ? 'Active' : 'Inactive'}
          </Chip>
        </button>
      )
    },
    {
      key: 'created_at',
      dataIndex: 'created_at',
      title: 'CREATED AT',
      sortable: true,
      render: (createdAt: string) => (
        <Typography level="body-sm">{createdAt ? moment(createdAt).format('DD/MM/YYYY') : '—'}</Typography>
      )
    },
    {
      key: 'actions',
      fixed: 'right',
      dataIndex: 'id',
      title: 'ACTIONS',
      align: 'right',
      render: (_: any, record: NotificationGroup) => (
        <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end' }}>
          <IconButton
            size="sm"
            variant="plain"
            color="neutral"
            title="View Group Members"
            onClick={e => {
              e.stopPropagation();
              setMembersModalGroup(record);
            }}
          >
            <Eye size={16} />
          </IconButton>

          <IconButton
            size="sm"
            variant="plain"
            color="primary"
            title="Edit Group"
            onClick={e => {
              e.stopPropagation();
              openEdit(record);
            }}
          >
            <Edit size={16} />
          </IconButton>

          <PopConfirm
            title="Delete Group"
            description={`Are you sure you want to delete group "${record.group_name}" (${record.purpose_label})?`}
            okText="Delete"
            cancelText="Cancel"
            placement="top"
            onConfirm={() => deleteGroup(Number(record.id))}
          >
            <IconButton
              size="sm"
              variant="plain"
              color="danger"
              disabled={isDeleting}
              onClick={e => e.stopPropagation()}
            >
              <Trash2 size={16} />
            </IconButton>
          </PopConfirm>
        </Stack>
      )
    }
  ];

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Group By Management</h1>
          <p className="text-xs sm:text-sm text-gray-600">
            Create user groups per operation purpose so every member receives automated email alerts. Only one group can be created per purpose.
          </p>
        </div>
        <Button
          onClick={() => openCreate()}
          startDecorator={<Plus size={16} />}
          size="md"
          disabled={purposes.length > 0 && availablePurposesCount === 0}
          className="w-full sm:w-auto"
        >
          {purposes.length > 0 && availablePurposesCount === 0
            ? 'All Purposes Assigned'
            : 'Create Group By'}
        </Button>
      </div>

      {/* Error Banner */}
      {(isPurposesError || isGroupsError) && (
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm">
            <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              {isPurposesError && (
                <p>
                  <span className="font-semibold">Unable to load operation purposes:</span>{' '}
                  {purposesErrorMessage}
                </p>
              )}
              {isGroupsError && (
                <p>
                  <span className="font-semibold">Unable to load groups:</span>{' '}
                  {groupsErrorMessage}
                </p>
              )}
            </div>
          </div>
          <Button
            size="sm"
            variant="outlined"
            color="danger"
            onClick={() => {
              if (isPurposesError) refetchPurposes();
              if (isGroupsError) refetchGroups();
            }}
          >
            Retry
          </Button>
        </div>
      )}

      {/* Operation Purpose Coverage Strip */}
      {isLoadingPurposes && purposes.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 text-sm text-gray-500">
          Loading supported operations...
        </div>
      ) : purposes.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-blue-600" />
              <h2 className="text-sm font-semibold text-gray-900">
                Supported Operations ({assignedPurposesCount} / {purposes.length} configured)
              </h2>
            </div>
            <span className="text-xs text-gray-500">
              Click any unconfigured operation to create its group
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {purposes.map(p =>
              p.is_assigned ? (
                <span
                  key={p.key}
                  title={`Assigned to "${p.assigned_group_name}" (${p.assigned_group_active ? 'Active' : 'Inactive'})`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span>{p.label}</span>
                  <span className="text-[10px] text-emerald-700/80 font-semibold">
                    ({p.assigned_group_name})
                  </span>
                </span>
              ) : (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => openCreate(p.key)}
                  title={`Create group for ${p.label}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-blue-50 border border-dashed border-slate-300 hover:border-blue-300 text-slate-600 hover:text-blue-700 text-xs font-medium transition-colors"
                >
                  <Plus className="h-3 w-3 shrink-0" />
                  <span>{p.label}</span>
                </button>
              )
            )}
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3 sm:p-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <Input
            type="text"
            placeholder="Search groups, purposes, or users..."
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            startDecorator={<Search size={16} />}
            sx={{ width: { xs: '100%', sm: '320px' } }}
          />
          <Select
            value={purposeFilter}
            onChange={(_, val) => {
              setPurposeFilter(val || 'all');
              setCurrentPage(1);
            }}
            sx={{ width: { xs: '100%', sm: '240px' } }}
          >
            <Option value="all">All Purposes</Option>
            {purposes.map(p => (
              <Option key={p.key} value={p.key}>
                {p.label}
              </Option>
            ))}
          </Select>
          <Select
            value={statusFilter}
            onChange={(_, val) => {
              setStatusFilter(val || 'all');
              setCurrentPage(1);
            }}
            sx={{ width: { xs: '100%', sm: '160px' } }}
          >
            <Option value="all">All Status</Option>
            <Option value="active">Active Only</Option>
            <Option value="inactive">Inactive Only</Option>
          </Select>
        </div>
      </div>

      {/* Groups Table (Desktop + Responsive Mobile Cards + Pagination) */}
      <CustomTable
        columns={columns}
        dataSource={groups}
        rowKey="id"
        loading={isLoading}
        rowSelection={{
          type: 'checkbox',
          selectedRowKeys: selectedKeys,
          onChange: keys => setSelectedKeys(keys)
        }}
        toolbar={{
          title: `Groups (${pagination?.total_count || 0})`,
          showFilter: true,
          onDelete: keys => {
            const ids = keys.map(k => Number(k)).filter(Boolean);
            if (ids.length > 0) {
              deleteGroup({ ids });
            }
          }
        }}
        pagination={{
          current: pagination?.current_page || 1,
          pageSize,
          total: pagination?.total_count || 0,
          showSizeChanger: true,
          pageSizeOptions: [5, 10, 15, 20, 30, 50],
          onChange: (page, size) => {
            setCurrentPage(page);
            setPageSize(size);
          }
        }}
        size="md"
      />

      {/* Create / Edit Modal */}
      <ManageGroupModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setSelectedGroup(null);
          setPrefillPurpose('');
        }}
        selected={selectedGroup}
        purposes={purposes}
        initialPurpose={prefillPurpose}
        isLoadingPurposes={isLoadingPurposes}
        purposesError={purposesErrorMessage}
        onRetryPurposes={() => refetchPurposes()}
      />

      {/* Members Preview Modal */}
      <Modal open={Boolean(membersModalGroup)} onClose={() => setMembersModalGroup(null)}>
        <ModalDialog size="md" component={Sheet} className="!w-[92vw] sm:!w-[520px] max-h-[85vh] overflow-hidden flex flex-col" sx={{ p: 0 }}>
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <div className="flex items-center gap-2 min-w-0">
              <Layers className="h-4 w-4 text-blue-600 shrink-0" />
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-slate-900 truncate">
                  {membersModalGroup?.group_name}
                </h3>
                <p className="text-xs text-slate-500 truncate">
                  Purpose: {membersModalGroup?.purpose_label}
                </p>
              </div>
            </div>
            <ModalClose onClick={() => setMembersModalGroup(null)} />
          </div>

          <div className="p-4 overflow-y-auto flex-1 space-y-2">
            {(membersModalGroup?.users || []).length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-6">No users assigned to this group.</p>
            ) : (
              membersModalGroup?.users.map(u => {
                const name = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email;
                return (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-200 bg-white"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar alt={name} src={u.avatar || undefined} size="sm" sx={{ '--Avatar-size': '34px' }}>
                        {!u.avatar && (name[0] || 'U').toUpperCase()}
                      </Avatar>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate capitalize">{name}</p>
                        <p className="text-xs text-slate-500 truncate">{u.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {u.role && (
                        <Chip size="sm" variant="soft" color="primary">
                          {u.role}
                        </Chip>
                      )}
                      {!u.is_active && (
                        <Chip size="sm" variant="soft" color="danger">
                          Inactive
                        </Chip>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
            <Button
              variant="outlined"
              color="neutral"
              onClick={() => setMembersModalGroup(null)}
            >
              Close
            </Button>
            {membersModalGroup && (
              <Button
                onClick={() => {
                  const target = membersModalGroup;
                  setMembersModalGroup(null);
                  openEdit(target);
                }}
              >
                Edit Group
              </Button>
            )}
          </div>
        </ModalDialog>
      </Modal>
    </div>
  );
};

export default GroupByManagement;
