import { Avatar, Button, Chip, IconButton, Input, Option, Select, Stack, Typography } from '@mui/joy';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, Edit, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { deleteUserFn, usersFn } from 'services/users';
import { User } from 'types';
import CustomTable, { CustomTableColumn } from 'shared/CustomTable';
import ManageUsers from './ManageUsers';
import PopConfirm from 'components/PopConfirm';
import { rolesFn } from 'services/Roles';
import moment from 'moment';
import { useAuth } from 'context/AuthContext';
import { isAdminUser } from 'utils/isAdminUser';

const UserManagement = () => {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<User | null>(null);
  const [selectedUserKeys, setSelectedUserKeys] = useState<React.Key[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const { user: authUser } = useAuth();
  const isAdmin = isAdminUser(authUser);
  const navigate = useNavigate();
  const { data: usersData, isLoading } = useQuery({
    queryKey: ['users', currentPage, pageSize, search, roleFilter],
    queryFn: () =>
      usersFn({
        page: currentPage,
        limit: pageSize,
        search: search || undefined,
        role_id: roleFilter !== 'all' ? roleFilter : undefined
      })
  });

  const users = usersData?.data || [];
  const pagination = usersData?.pagination;

  const getRoleColorJoy = (role: string): 'primary' | 'neutral' | 'danger' | 'success' | 'warning' => {
    switch (role?.toLowerCase()) {
      case 'admin':
        return 'danger';
      case 'supervisor':
        return 'primary';
      case 'agent':
        return 'success';
      case 'customer':
        return 'neutral';
      default:
        return 'neutral';
    }
  };

  const client = useQueryClient();
  const [deletingIds, setDeletingIds] = useState<number[]>([]);
  const { mutate: deleteUser, isPending: deleting } = useMutation({
    mutationFn: deleteUserFn,
    onSuccess: response => {
      toast.success(response.message);
      setOpen(false);
      setSelected(null);
      client.refetchQueries({ queryKey: ['users'] });
    },
    onSettled: () => {
      setDeletingIds([]);
    }
  });

  const handleDeleteUser = (user: User) => {
    const id = Number(user.id);
    setDeletingIds([id]);
    deleteUser({ ids: [id] });
  };
  const { data: rolesData } = useQuery({ queryKey: ['roles'], queryFn: () => rolesFn({}) });

  const handleDeleteSelected = (selectedKeys: React.Key[]) => {
    const ids = selectedKeys.map(key => Number(key));
    setDeletingIds(ids);
    deleteUser({ ids });
    setSelectedUserKeys([]);
  };
  const roles = rolesData?.data || [];
  // const handleToggleUserStatus = async (user: User) => {
  //   try {
  //     //console.log('Toggle status for user:', user.id);
  //   } catch (error) {
  //     console.error('Error toggling user status:', error);
  //   }
  // };

  const columns: CustomTableColumn<User>[] = [
    {
      key: 'user',
      dataIndex: 'first_name',
      title: 'USER',
      width: 250,
      sortable: true,
      render: (_: any, record: User) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Avatar
            alt={`${record.first_name} ${record.last_name}`}
            src={record.avatar}
            size="md"
            sx={{ '--Avatar-size': '40px' }}
          >
            {!record.avatar && (record.first_name?.[0]?.toUpperCase() || 'U')}
          </Avatar>
          <div>
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                navigate(`/users/${record.id}`);
              }}
              className="text-left text-sm font-semibold text-blue-700 hover:text-blue-800 hover:underline capitalize block"
              title="View user details and ticket report"
            >
              {`${record.first_name || ''} ${record.last_name || ''}`.trim()}
            </button>
            <Typography level="body-xs" sx={{ color: 'text.tertiary' }}>
              {record.email}
            </Typography>
          </div>
        </div>
      )
    },
    {
      key: 'role',
      dataIndex: 'user_role',
      title: 'ROLE',
      sortable: true,
      render: text => (
        <Chip size="sm" variant="soft" color={getRoleColorJoy(text?.name)}>
          {text?.name}
        </Chip>
      )
    },
    {
      key: 'department',
      dataIndex: 'user_department',
      render: text => <Typography level="body-sm">{text?.department_name || '-'}</Typography>,
      title: 'DEPARTMENT',
      sortable: true
    },
    {
      key: 'phone',
      dataIndex: 'phone',
      title: 'PHONE',
      render: phone => (
        <Typography level="body-sm" sx={{ fontFamily: 'monospace' }}>
          {phone || '-'}
        </Typography>
      )
    },
    {
      key: 'status',
      dataIndex: 'is_active',
      title: 'STATUS',
      align: 'center',
      sortable: true,
      render: isActive => (
        <Chip size="sm" variant="soft" color={isActive ? 'success' : 'danger'}>
          {isActive ? 'Active' : 'Inactive'}
        </Chip>
      )
    },
    {
      key: 'lastLogin',
      dataIndex: 'last_login_at',
      title: 'LAST LOGIN',
      sortable: true,
      render: lastLogin => (
        <Typography level="body-sm">{lastLogin ? new Date(lastLogin).toLocaleDateString() : 'Never'}</Typography>
      )
    },
    {
      key: 'created',
      dataIndex: 'created_at',
      title: 'CREATED AT',
      sortable: true,
      render: createdAt => <Typography level="body-sm">{moment(createdAt).format('DD/MM/YYYY')}</Typography>
    },
    {
      key: 'actions',
      dataIndex: 'id',
      title: 'ACTIONS',
      render: (_: any, record: User) => (
        <Stack direction="row" spacing={0.5}>
          <IconButton
            size="sm"
            variant="plain"
            color="primary"
            title="User Details & Report"
            onClick={e => {
              e.stopPropagation();
              navigate(`/users/${record.id}?tab=report`);
            }}
          >
            <BarChart3 size={16} />
          </IconButton>

          {isAdmin && (
            <>
              <IconButton
                size="sm"
                variant="plain"
                color="primary"
                onClick={e => {
                  e.stopPropagation();
                  setSelected(record);
                  setOpen(true);
                }}
              >
                <Edit size={16} />
              </IconButton>

              <PopConfirm
                title="Delete User"
                description={`Are you sure you want to delete ${record.first_name} ${record.last_name}?`}
                okText="Delete"
                cancelText="Cancel"
                placement="top"
                onConfirm={() => handleDeleteUser(record)}
              >
                <IconButton
                  size="sm"
                  variant="plain"
                  color="danger"
                  loading={deleting && deletingIds.includes(Number(record.id))}
                >
                  <Trash2 size={16} />
                </IconButton>
              </PopConfirm>
            </>
          )}
        </Stack>
      )
    }
  ];

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">User Management</h1>
          <p className="text-xs sm:text-sm text-gray-600">Manage system users and their permissions</p>
        </div>
        <Button
          onClick={() => {
            setSelected(null);
            setOpen(true);
          }}
          startDecorator={<Plus size={16} />}
          size="md"
          className="w-full sm:w-auto"
        >
          Add User
        </Button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3 sm:p-4">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
          {/* Search + Role Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 w-full">
            <Input
              type="text"
              placeholder="Search Users..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              startDecorator={<Search size={16} />}
              sx={{ width: { xs: '100%', sm: '320px' } }}
            />
            <Select
              value={roleFilter}
              onChange={(_, value) => setRoleFilter(value || 'all')}
              placeholder="Filter by role"
              sx={{ width: { xs: '100%', sm: '220px' } }}
            >
              <Option value="">All Roles</Option>
              {roles.map((role: any) => (
                <Option key={role.id} value={role.id}>
                  {role.name}
                </Option>
              ))}
              {/* // <Option value="Admin">Admin</Option>
              // <Option value="Manager">Manager</Option>
              // <Option value="Agent">Agent</Option> */}
            </Select>
          </div>
        </div>
      </div>

      {/* Users Table (Desktop) */}
      <div className="hidden md:block">
        <CustomTable
          columns={columns}
          dataSource={users}
          rowKey="id"
          loading={isLoading}
          rowSelection={
            isAdmin
              ? {
                type: 'checkbox',
                selectedRowKeys: selectedUserKeys,
                onChange: selectedKeys => setSelectedUserKeys(selectedKeys),
                getCheckboxProps: record => ({
                  disabled: record.user_role?.name?.toLowerCase() === 'admin'
                })
              }
              : undefined
          }
          toolbar={{
            title: `Users (${pagination?.total_count || 0})`,
            showFilter: true,
            onDelete: selectedUserKeys.length > 0 ? () => handleDeleteSelected(selectedUserKeys) : undefined

            // onDelete:
            //   selectedUserKeys.length > 0
            //     ? () => (
            //         <PopConfirm
            //           title="Delete Selected Users"
            //           description={`Are you sure you want to delete ${selectedUserKeys.length} selected users?`}
            //           okText="Delete"
            //           cancelText="Cancel"
            //           placement="top"
            //           onConfirm={() => handleDeleteSelected(selectedUserKeys)}
            //         >
            //           <Button color="danger" size="sm" loading={deleting}>
            //             Delete Selected
            //           </Button>
            //         </PopConfirm>
            //       )
            //     : undefined
          }}
          pagination={{
            current: pagination?.current_page || 1,
            pageSize: pageSize,
            total: pagination?.total_count || 0,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 30, 50, 100],
            onChange: (page, size) => {
              setCurrentPage(page);
              setPageSize(size);
            }
          }}
          size="md"
        />
      </div>

      {/* Mobile Users Cards */}
      <div className="block md:hidden space-y-2.5">
        {isLoading ? (
          <div className="space-y-2.5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="bg-white rounded-xl border border-slate-200 p-3.5 animate-pulse space-y-2">
                <div className="h-4 w-36 bg-slate-200 rounded" />
                <div className="h-3 w-48 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 py-10 px-4 text-center text-sm text-slate-400">
            No users found
          </div>
        ) : (
          <>
            {users.map((u: User) => {
              const fullName = `${u.first_name || ''} ${u.last_name || ''}`.trim() || '—';
              const initial = (fullName[0] || 'U').toUpperCase();
              const isActive = u.is_active === true || String(u.is_active) === 'true';
              return (
                <div
                  key={u.id}
                  onClick={() => navigate(`/users/${u.id}`)}
                  className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-xs active:scale-[0.99] transition-all cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-9 w-9 rounded-full bg-blue-50 text-blue-700 border border-blue-100 font-bold text-xs flex items-center justify-center shrink-0">
                        {initial}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-blue-700 truncate capitalize">{fullName}</p>
                        <p className="text-xs text-slate-500 truncate">{u.email || '—'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0 -mr-1 -mt-1" onClick={e => e.stopPropagation()}>
                      <IconButton size="sm" variant="plain" color="primary" onClick={() => navigate(`/users/${u.id}`)} aria-label="View user">
                        <BarChart3 size={15} />
                      </IconButton>
                      <IconButton
                        size="sm"
                        variant="plain"
                        color="primary"
                        onClick={() => {
                          setSelected(u);
                          setOpen(true);
                        }}
                        aria-label="Edit user"
                      >
                        <Edit size={15} />
                      </IconButton>
                      <PopConfirm
                        title="Delete User"
                        description={`Delete "${fullName}"?`}
                        okText="Delete"
                        cancelText="Cancel"
                        placement="top"
                        onConfirm={() => handleDeleteUser(u)}
                      >
                        <IconButton size="sm" variant="plain" color="danger" loading={deletingIds.includes(u.id)} aria-label="Delete user">
                          <Trash2 size={15} />
                        </IconButton>
                      </PopConfirm>
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0 truncate">
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-medium text-[11px] shrink-0">
                        {u.user_role?.name || 'User'}
                      </span>
                      <span className="text-slate-500 truncate">{u.user_department?.department_name || '—'}</span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                        }`}
                    >
                      {isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
              );
            })}

            {/* Mobile Pagination */}
            <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Select
                  size="sm"
                  value={pageSize}
                  onChange={(_, val) => {
                    if (val) {
                      setPageSize(Number(val));
                      setCurrentPage(1);
                    }
                  }}
                  sx={{ minWidth: 68 }}
                >
                  {[10, 20, 30, 50, 100].map(size => (
                    <Option key={size} value={size}>
                      {size}
                    </Option>
                  ))}
                </Select>
                <span className="text-xs text-slate-600">
                  Page <strong>{pagination?.current_page || 1}</strong> /{' '}
                  <strong>{Math.max(1, Math.ceil((pagination?.total_count || 0) / pageSize))}</strong>
                </span>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outlined"
                  disabled={(pagination?.current_page || 1) <= 1}
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                >
                  Prev
                </Button>
                <Button
                  size="sm"
                  disabled={(pagination?.current_page || 1) >= Math.max(1, Math.ceil((pagination?.total_count || 0) / pageSize))}
                  onClick={() => setCurrentPage(p => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Empty State */}
      {/* {!isLoading && users.length === 0 && (
        <div className="text-center py-12">
          <Users className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">No users found</h3>
          <p className="mt-1 text-sm text-gray-500">
            {search || roleFilter !== 'all'
              ? 'Try adjusting your search or filter criteria.'
              : 'Get started by adding your first user.'}
          </p>
        </div>
      )} */}

      <ManageUsers open={open} setOpen={setOpen} selected={selected} setSelected={setSelected} />
    </div>
  );
};

export default UserManagement;
