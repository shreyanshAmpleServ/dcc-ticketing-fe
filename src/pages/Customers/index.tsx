import { Avatar, Box, Button, Chip, DialogTitle, Divider, Drawer, Dropdown, IconButton, Input, Menu, MenuButton, MenuItem, ModalClose, Option, Select, Stack, Typography } from '@mui/joy';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import PopConfirm from 'components/PopConfirm';
import { BarChart3, Download, Edit, FileSpreadsheet, Plus, Search, Trash2, Upload, Users } from 'lucide-react';
import moment from 'moment';
import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { CustomerExportType, customersFn, deleteCustomerFn, downloadCustomerImportSampleFn, exportCustomersFn, importCustomersFn } from 'services/Customers';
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
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importDrawerOpen, setImportDrawerOpen] = useState(false);
  const [downloadingSample, setDownloadingSample] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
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

  const handleExport = async (type: CustomerExportType) => {
    try {
      setExporting(true);
      const blob = await exportCustomersFn(type);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `customers-${type}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success('Exported successfully');
    } catch (error) {
      console.error('Error exporting customers:', error);
      toast.error('Failed to export customers');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadSample = async () => {
    try {
      setDownloadingSample(true);
      const blob = await downloadCustomerImportSampleFn();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'customer_import_sample.xlsx';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Sample Excel downloaded successfully');
    } catch (error) {
      console.error('Error downloading sample:', error);
      toast.error('Failed to download sample Excel');
    } finally {
      setDownloadingSample(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setImporting(true);
      const res = await importCustomersFn(file);
      toast.success(res?.message || 'Customers imported successfully');
      client.refetchQueries({ queryKey: ['customers'] });
      setImportDrawerOpen(false);
    } catch (error: any) {
      console.error('Error importing customers:', error);
      toast.error(error?.response?.data?.message || 'Failed to import customers');
    } finally {
      setImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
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
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={handleImportFile}
          />
          <Button
            variant="outlined"
            color="neutral"
            size="md"
            startDecorator={<Upload size={16} />}
            onClick={() => setImportDrawerOpen(true)}
            className="w-full sm:w-auto"
          >
            Import
          </Button>
          <Dropdown>
            <MenuButton
              variant="outlined"
              color="neutral"
              size="md"
              startDecorator={<Download size={16} />}
              loading={exporting}
              className="w-full sm:w-auto"
            >
              Export
            </MenuButton>
            <Menu placement="bottom-end" size="sm">
              <MenuItem onClick={() => handleExport('only_customer')}>Only Customer</MenuItem>
              <MenuItem onClick={() => handleExport('not_customer')}>Not Customer</MenuItem>
              <MenuItem onClick={() => handleExport('all')}>All</MenuItem>
            </Menu>
          </Dropdown>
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

      {/* Customers Table (Desktop) */}
      <div className="hidden md:block">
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
      </div>

      {/* Mobile Customers Cards */}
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
        ) : customers.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 py-10 px-4 text-center text-sm text-slate-400">
            No customers found
          </div>
        ) : (
          <>
            {customers.map((c: any) => {
              const fullName = `${c.first_name || ''} ${c.last_name || ''}`.trim() || '—';
              const initial = (fullName[0] || 'C').toUpperCase();
              const isActive = c.is_active === true || String(c.is_active) === 'true';
              const yearCount = c.year_ticket_count ?? 0;
              const totalCount = c.total_ticket_count ?? 0;
              const limit = c.total_ticket_limit;
              return (
                <div
                  key={c.id}
                  onClick={() => navigate(`/customers/${c.id}`)}
                  className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-xs active:scale-[0.99] transition-all cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-9 w-9 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 font-bold text-xs flex items-center justify-center shrink-0">
                        {initial}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-blue-700 truncate capitalize">{fullName}</p>
                        <p className="text-xs text-slate-500 truncate">{c.email || '—'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0 -mr-1 -mt-1" onClick={e => e.stopPropagation()}>
                      <IconButton size="sm" variant="plain" color="primary" onClick={() => navigate(`/customers/${c.id}`)} aria-label="View customer">
                        <BarChart3 size={15} />
                      </IconButton>
                      <IconButton
                        size="sm"
                        variant="plain"
                        color="primary"
                        onClick={() => {
                          setSelected(c);
                          setOpen(true);
                        }}
                        aria-label="Edit customer"
                      >
                        <Edit size={15} />
                      </IconButton>
                      <PopConfirm
                        title="Delete Customer"
                        description={`Delete "${fullName}"?`}
                        okText="Delete"
                        cancelText="Cancel"
                        placement="top"
                        onConfirm={() => handleDeleteCustomer(c)}
                      >
                        <IconButton size="sm" variant="plain" color="danger" aria-label="Delete customer">
                          <Trash2 size={15} />
                        </IconButton>
                      </PopConfirm>
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 truncate text-slate-600">
                      <span className="font-medium text-slate-800">{c.companies?.company_name || '—'}</span>
                      {c.customer_support_type?.category_name && (
                        <span className="text-slate-400"> · {c.customer_support_type.category_name}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold text-[11px]">
                        {yearCount} yr · {totalCount}/{limit ?? '∞'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                          }`}
                      >
                        {isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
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
      {!isLoading && customers.length === 0 && (
        <div className="text-center py-12">
          <Users className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">No customers found</h3>
          <p className="mt-1 text-sm text-gray-500">{search || 'Try adjusting your search criteria.'}</p>
        </div>
      )}

      <ManageCustomers open={open} setOpen={setOpen} selected={selected} setSelected={setSelected} />

      <Drawer
        anchor="right"
        size="md"
        open={importDrawerOpen}
        onClose={() => setImportDrawerOpen(false)}
      >
        <Box className="p-5 flex flex-col h-full">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-lg font-semibold text-gray-900">
              Import Customers
            </DialogTitle>
            <ModalClose />
          </div>
          <Divider className="my-3" />

          <Stack spacing={3} className="mt-2 flex-1">
            {/* Sample Download Section */}
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
              <div className="flex items-start gap-3">
                <FileSpreadsheet className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
                <div className="flex-1">
                  <Typography level="title-sm" className="text-gray-900 font-semibold">
                    Sample Excel Template
                  </Typography>
                  <Typography level="body-xs" className="text-gray-600 mt-1">
                    Download the sample Excel file containing static example rows and an Instructions sheet explaining each column.
                  </Typography>
                  <Button
                    variant="outlined"
                    color="primary"
                    size="sm"
                    startDecorator={<Download size={15} />}
                    loading={downloadingSample}
                    onClick={handleDownloadSample}
                    className="mt-3"
                  >
                    Sample Download
                  </Button>
                </div>
              </div>
            </div>

            {/* Import Section */}
            <div className="rounded-lg border border-dashed border-gray-300 bg-white p-5 text-center">
              <Upload className="mx-auto h-8 w-8 text-gray-400" />
              <Typography level="title-sm" className="text-gray-900 font-semibold mt-2">
                Upload Excel File
              </Typography>
              <Typography level="body-xs" className="text-gray-500 mt-1">
                Supported formats: .xlsx, .xls
              </Typography>
              <Button
                variant="solid"
                color="primary"
                size="md"
                startDecorator={<Upload size={16} />}
                loading={importing}
                onClick={() => fileInputRef.current?.click()}
                className="mt-4"
              >
                Import
              </Button>
            </div>
          </Stack>
        </Box>
      </Drawer>
    </div>
  );
};

export default CustomersManagement;
