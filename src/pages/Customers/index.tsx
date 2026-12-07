import { Avatar, Button, Chip, IconButton, Input, Stack, Typography } from '@mui/joy';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import PopConfirm from 'components/PopConfirm';
import { BarChart3, Edit, Plus, Search, Trash2, Users } from 'lucide-react';
import moment from 'moment';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { customersFn, deleteCustomerFn } from 'services/Customers';
import CustomTable, { CustomTableColumn } from 'shared/CustomTable';
import { Category } from 'types/Category';
import { Customer } from 'types/Customers';
import ManageCustomers from './ManageCustomers';
import { useAuth } from 'context/AuthContext';
import { isAdminUser } from 'utils/isAdminUser';

const CustomersManagement = () => {
  const [search, setSearch] = useState('');
  const [deleteIds, setDeleteIds] = useState<number[]>([]);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Customer | null>(null);
  const [selectedCustomersKeys, setSelectedCustomersKeys] = useState<React.Key[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const { user: authUser } = useAuth();
  const isAdmin = isAdminUser(authUser);
  const navigate = useNavigate();
  const { data: customersData, isLoading } = useQuery({
    queryKey: ['customers', currentPage, pageSize, search],
    queryFn: () =>
      customersFn({
        page: currentPage,
        limit: pageSize,
        search: search || undefined
      })
  });

  const customers = customersData?.data || [];
  const pagination = customersData?.pagination;

  const client = useQueryClient();
  const { mutate: deleteCustomers, isPending: deleting } = useMutation({
    mutationFn: deleteCustomerFn,
    onSuccess: response => {
      toast.success(response.message);
      setOpen(false);
      setDeleteIds([]);
      setSelected(null);
      client.refetchQueries({ queryKey: ['customers'] });
    }
  });

  const handleDeleteCustomer = (user: Customer) => {
    setDeleteIds([user.id]);
    deleteCustomers({ ids: [Number(user.id)] });
  };

  const handleDeleteSelected = (selectedKeys: React.Key[]) => {
    setDeleteIds(selectedKeys.map(key => Number(key)));
    deleteCustomers({ ids: selectedKeys.map(key => Number(key)) });
    setSelectedCustomersKeys([]);
  };

  // const handleToggleCustomerStatus = async (user: Customer) => {
  //   try {
  //     console.log('Toggle status for customer:', user.id);
  //   } catch (error) {
  //     console.error('Error toggling customer status:', error);
  //   }
  // };

  const columns: CustomTableColumn<Customer>[] = [
    {
      key: 'customer',
      dataIndex: 'first_name',
      title: 'CUSTOMER',
      width: 320,
      sortable: true,
      render: (_: any, record: Customer) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Avatar alt={`${record.first_name} ${record.last_name}`} size="md" sx={{ '--Avatar-size': '40px' }}>
            {record.first_name?.[0]?.toUpperCase() || 'U'}
          </Avatar>
          <div style={{ minWidth: 0, flex: 1 }}>
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                navigate(`/customers/${record.id}`);
              }}
              className="text-left text-sm font-semibold text-blue-700 hover:text-blue-800 hover:underline capitalize block truncate max-w-[240px]"
              title="View customer details and ticket report"
            >
              {`${record.first_name || ''} ${record.last_name || ''}`.trim()}
            </button>
            <Typography
              level="body-xs"
              sx={{
                color: 'text.tertiary',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                maxWidth: '240px'
              }}
              title={record.email}
            >
              {record.email}
            </Typography>
          </div>
        </div>
      )
    },
    {
      key: 'company',
      dataIndex: 'companies',
      title: 'COMPANY',
      sortable: true,
      render: (companies: Customer['companies']) => (
        <div>
          <Typography level="body-sm" fontWeight="md">
            {companies?.company_name || '-'}
          </Typography>
          <Typography level="body-xs" sx={{ color: 'text.tertiary' }}>
            {companies?.domain || '-'}
          </Typography>
        </div>
      )
    },
    {
      key: 'job_title',
      dataIndex: 'job_title',
      title: 'JOB TITLE',
      sortable: true,
      render: (jobTitle: string) => (
        <Typography level="body-sm" sx={{ textTransform: 'capitalize' }}>
          {jobTitle || '-'}
        </Typography>
      )
    },
    {
      key: 'phone',
      dataIndex: 'phone',
      title: 'PHONE',
      render: (phone: string) => (
        <Typography level="body-sm" sx={{ fontFamily: 'monospace' }}>
          {phone || '-'}
        </Typography>
      )
    },
    {
      key: 'customer_support_type',
      dataIndex: 'customer_support_type',
      title: 'SUPPORT TYPE',
      render: (text: Category) => (
        <Typography level="body-sm" sx={{ fontFamily: 'monospace' }}>
          {text?.category_name || '-'}
        </Typography>
      )
    },
    {
      key: 'l1_support_applicable',
      dataIndex: 'l1_support_applicable',
      title: 'L1 SUPPORT APPLICABLE',
      render: (text: string) => (
        <Typography level="body-sm" sx={{ fontFamily: 'monospace' }}>
          {text == 'true' ? 'Yes' : text == 'false' ? 'No' : '-'}
        </Typography>
      )
    },
    {
      key: 'l1_support_hours',
      dataIndex: 'l1_support_hours',
      title: 'L1 SUPPORT HOURS',
      render: (text: string) => (
        <Typography level="body-sm" sx={{ fontFamily: 'monospace' }}>
          {text || '-'}
        </Typography>
      )
    },
    {
      key: 'l1_support_used_hours',
      dataIndex: 'l1_support_used_hours',
      title: 'USED HOURS',
      render: (text: string) => (
        <Typography level="body-sm" sx={{ fontFamily: 'monospace' }}>
          {text || '-'}
        </Typography>
      )
    },
    {
      key: 'server_hosted_on',
      dataIndex: 'server_hosted_on',
      title: 'SERVER HOSTED ON',
      render: (text: string) => (
        <Typography level="body-sm" sx={{ fontFamily: 'monospace' }}>
          {text || '-'}
        </Typography>
      )
    },
    {
      key: 'server_details',
      dataIndex: 'server_details',
      title: 'SERVER DETAILS',
      render: (text: string) => (
        <Typography level="body-sm" className="max-w-[200px] truncate" title={text || ''}>
          {text || '-'}
        </Typography>
      )
    },
    {
      key: 'tickets_usage',
      dataIndex: 'ticket_count',
      title: `TICKETS (${new Date().getFullYear()} / TOTAL / LIMIT)`,
      align: 'center',
      render: (_: any, record: Customer) => {
        const count = record.ticket_count ?? record.tickets?.length ?? 0;
        const yearCount = record.year_ticket_count ?? count;
        const limit = record.total_ticket_limit;
        const hasLimit = limit !== null && limit !== undefined && String(limit) !== '';
        const isAtLimit = hasLimit && yearCount >= Number(limit);
        return (
          <Chip size="sm" variant="soft" color={isAtLimit ? 'danger' : 'primary'}>
            {yearCount} yr · {count} / {hasLimit ? limit : '∞'}
          </Chip>
        );
      }
    },
    {
      key: 'signed_waiver_form',
      dataIndex: 'signed_waiver_form',
      title: 'SIGNED WAIVER FORM',
      render: (text: string) => (
        <Typography level="body-sm" sx={{ fontFamily: 'monospace' }}>
          {text || '-'}
        </Typography>
      )
    },
    {
      key: 'status',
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
      key: 'created',
      dataIndex: 'created_at',
      title: 'CREATED',
      sortable: true,
      render: (createdAt: string) => <Typography level="body-sm">{moment(createdAt).format('DD/MM/YYYY')}</Typography>
    },
    {
      key: 'actions',
      dataIndex: 'id' as const,
      title: 'ACTIONS',
      render: (_: any, record: Customer) => (
        <Stack direction="row" spacing={0.5}>
          <IconButton
            size="sm"
            variant="plain"
            color="primary"
            title="Customer Details & Report"
            onClick={e => {
              e.stopPropagation();
              navigate(`/customers/${record.id}?tab=report`);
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
                title="Delete Customer"
                description={`Are you sure you want to delete ${record.first_name} ${record.last_name}?`}
                okText="Delete"
                cancelText="Cancel"
                placement="top"
                onConfirm={() => handleDeleteCustomer(record)}
              >
                <IconButton size="sm" variant="plain" color="danger" loading={deleteIds?.includes(record?.id) && deleting}>
                  <Trash2 size={16} />
                </IconButton>
              </PopConfirm>
            </>
          )}
        </Stack>
      )
    }
  ];
  console.log('Selected IDs for deletion:', deleteIds);
  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Customer Management</h1>
          <p className="text-xs sm:text-sm text-gray-600">Manage system customers and their details</p>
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
          Add Customer
        </Button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3 sm:p-4">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
          <div className="flex items-center gap-3 w-full">
            <Input
              type="text"
              placeholder="Search Customers..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              startDecorator={<Search size={16} />}
              sx={{ width: { xs: '100%', sm: '320px' } }}
            />
          </div>
        </div>
      </div>

      {/* Customers Table */}
      <CustomTable
        columns={columns}
        dataSource={customers}
        rowKey="id"
        loading={isLoading}
        rowSelection={
          isAdmin
            ? {
                type: 'checkbox',
                selectedRowKeys: selectedCustomersKeys,
                onChange: setSelectedCustomersKeys
                // getCheckboxProps: record => ({
                //   disabled: record.is_active === true && Number(record.id) === 1
                // })
              }
            : undefined
        }
        toolbar={{
          title: `Customers (${pagination?.total_count || 0})`,
          showFilter: true,
          onDelete: selectedCustomersKeys.length > 0 ? () => handleDeleteSelected(selectedCustomersKeys) : undefined

          // onDelete:
          //   selectedCustomersKeys.length > 0
          //     ? () => (
          //         <PopConfirm
          //           title="Delete Selected Customers"
          //           description={`Are you sure you want to delete ${selectedCustomersKeys.length} selected customers?`}
          //           okText="Delete"
          //           cancelText="Cancel"
          //           placement="top"
          //           onConfirm={() => handleDeleteSelected(selectedCustomersKeys)}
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
          pageSizeOptions: [5, 10, 15, 20, 25, 30],
          onChange: (page, size) => {
            setCurrentPage(page);
            setPageSize(size);
          }
        }}
        size="md"
      />

      {/* Empty State */}
      {!isLoading && customers.length === 0 && (
        <div className="text-center py-12">
          <Users className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">No customers found</h3>
          <p className="mt-1 text-sm text-gray-500">{search || 'Try adjusting your search criteria.'}</p>
        </div>
      )}

      <ManageCustomers open={open} setOpen={setOpen} selected={selected} setSelected={setSelected} />
    </div>
  );
};

export default CustomersManagement;
