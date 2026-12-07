import { Button, Chip, IconButton, Input, Stack, Typography } from '@mui/joy';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit, Plus, Search, Shield, Trash2 } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { rolesFn, deleteRoleFn } from 'services/Roles';
import CustomTable, { CustomTableColumn } from 'shared/CustomTable';
import ManageRole from './ManageRole';
import RolePermissionsPanel from './RolePermissionsPanel';
import { Role } from 'types/Roles';
import PopConfirm from 'components/PopConfirm'; // ✅ Import PopConfirm
import moment from 'moment';

const RolesManagement = () => {
  const [activeTab, setActiveTab] = useState<'roles' | 'permissions'>('roles');
  const [permissionRoleId, setPermissionRoleId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Role | null>(null);
  const [selectedRolesKeys, setSelectedRolesKeys] = useState<React.Key[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const { data: rolesData, isLoading } = useQuery({
    queryKey: ['roles', currentPage, pageSize, search],
    queryFn: () =>
      rolesFn({
        page: currentPage,
        limit: pageSize,
        search: search || undefined
      })
  });

  const roles = rolesData?.data || [];
  const pagination = rolesData?.pagination;

  const client = useQueryClient();
  const { mutate: deleteRoles } = useMutation({
    mutationFn: deleteRoleFn,
    onSuccess: response => {
      toast.success(response.message);
      setOpen(false);
      setSelected(null);
      client.refetchQueries({ queryKey: ['roles'] });
    }
  });

  // ✅ Columns with PopConfirm in Delete Action
  const columns: CustomTableColumn<Role>[] = [
    {
      key: 'name',
      dataIndex: 'name',
      title: 'ROLE NAME',
      sortable: true,
      render: (name: string) => (
        <Typography level="body-sm" fontWeight="md" sx={{ textTransform: 'capitalize' }}>
          {name}
        </Typography>
      )
    },
    {
      key: 'is_active',
      dataIndex: 'is_active',
      title: 'STATUS',
      align: 'center',
      sortable: true,
      render: (isActive: boolean) => (
        <Chip size="sm" variant="soft" color={isActive ? 'success' : 'danger'}>
          {isActive ? 'Active' : 'Inactive'}
        </Chip>
      )
    },
    {
      key: 'created_at',
      dataIndex: 'created_at',
      title: 'CREATED AT',
      sortable: true,
      render: (createdAt: string) => <Typography level="body-sm">{moment(createdAt).format('DD/MM/YYYY')}</Typography>
    },
    {
      key: 'actions',
      fixed: 'right',
      dataIndex: 'id',
      title: 'ACTIONS',
      align: 'right',
      render: (_: any, record: Role) => (
        <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end' }}>
          {/* Manage Permissions Button */}
          <IconButton
            size="sm"
            variant="plain"
            color="neutral"
            title="Manage role permissions"
            onClick={e => {
              e.stopPropagation();
              setPermissionRoleId(Number(record.id));
              setActiveTab('permissions');
            }}
          >
            <Shield size={16} />
          </IconButton>

          {/* Edit Button */}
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

          {/* ✅ Delete with PopConfirm */}
          <PopConfirm
            title="Delete Role"
            description={`Are you sure you want to delete role "${record.name}"? This action cannot be undone.`}
            okText="Delete"
            cancelText="Cancel"
            placement="top"
            onConfirm={() => deleteRoles({ ids: [Number(record.id)] })}
          >
            <IconButton size="sm" variant="plain" color="danger" onClick={e => e.stopPropagation()}>
              <Trash2 size={16} />
            </IconButton>
          </PopConfirm>
        </Stack>
      )
    }
  ];

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Roles &amp; Permissions</h1>
          <p className="text-gray-600">Manage system roles and control which sections each role can access</p>
        </div>
        {activeTab === 'roles' && (
          <Button
            onClick={() => {
              setSelected(null);
              setOpen(true);
            }}
            startDecorator={<Plus size={16} />}
            size="md"
          >
            Add Role
          </Button>
        )}
      </div>

      {/* Tabs */}
      <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('roles')}
          className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'roles'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Roles
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('permissions')}
          className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'permissions'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Shield size={14} />
          <span>Permissions</span>
        </button>
      </div>

      {activeTab === 'permissions' ? (
        <RolePermissionsPanel initialRoleId={permissionRoleId} />
      ) : (
        <>
          {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3 sm:p-4">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
          <div className="flex items-center gap-3 w-full">
            <Input
              type="text"
              placeholder="Search Roles..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              startDecorator={<Search size={16} />}
              sx={{ width: { xs: '100%', sm: '320px' } }}
            />
          </div>
        </div>
      </div>

      {/* Roles Table */}
      <CustomTable
        columns={columns}
        dataSource={roles}
        rowKey="id"
        loading={isLoading}
        rowSelection={{
          type: 'checkbox',
          selectedRowKeys: selectedRolesKeys,
          onChange: selectedKeys => {
            setSelectedRolesKeys(selectedKeys);
          }
        }}
        toolbar={{
          title: `Roles (${pagination?.total_count || 0})`,
          showFilter: true,
          // ✅ Bulk Delete with PopConfirm
          onDelete: selectedKeys => {
            if (!selectedKeys.length) return;
            if (window.confirm(`Are you sure you want to delete ${selectedKeys.length} roles?`)) {
              deleteRoles({ ids: selectedKeys.map(key => Number(key)) });
              setSelectedRolesKeys([]);
            }
          }
        }}
        pagination={{
          current: pagination?.current_page || 1,
          pageSize: pageSize,
          total: pagination?.total_count || 0,
          showSizeChanger: true,
          pageSizeOptions: [5, 10, 15, 20, 25, 30],
          onChange: (page, size) => {
            setCurrentPage(page);
            setPageSize(size);
          }
        }}
        size="md"
        onRow={record => ({
          onClick: () => {
            console.log('Role clicked:', record);
          }
        })}
      />

      {/* Empty State */}
      {!isLoading && roles.length === 0 && (
        <div className="text-center py-12">
          <h3 className="mt-2 text-sm font-medium text-gray-900">No roles found</h3>
          <p className="mt-1 text-sm text-gray-500">
            {search ? 'Try adjusting your search.' : 'Click "Add Role" to create one.'}
          </p>
        </div>
      )}
        </>
      )}

      <ManageRole open={open} setOpen={setOpen} selected={selected} setSelected={setSelected} />
    </div>
  );
};

export default RolesManagement;
