// TicketManagement.tsx
import { Button, IconButton, Input, Option, Select, Stack } from '@mui/joy';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Edit, Filter, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { deleteTicketFn, ticketsFn } from '../../services/Ticket';
import CustomTable, { CustomTableColumn } from 'shared/CustomTable';
import PopConfirm from 'components/PopConfirm';
import { Ticket } from 'types';
import Popper from '@mui/material/Popper';
import Box from '@mui/material/Box';
import dayjs, { Dayjs } from 'dayjs';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';

const statuses = ['Open', 'In Progress', 'Closed', 'Merged', 'Resolved', 'SLA Breached', 'ReOpen'];
const adminStatuses = ['Open', 'In Progress', 'Closed', 'Merged', 'Resolved', 'SLA Breached', 'ReOpen', 'Un Assigned'];
import { Link, useLocation, useSearchParams, useNavigate } from 'react-router-dom';
import ManageTickets, { supportLevelOptions } from './ManageTickets.tsx';
import TicketPreviewPopover from 'components/TicketHoverDetails.tsx';
import moment from 'moment';
import AgentFilter from 'shared/CustomAgentSelect.tsx';
import { customerOptionsFn } from 'services/Customers/index.ts';
import { Autocomplete, TextField } from '@mui/material';
import { PrintRounded } from '@mui/icons-material';
import TicketPrintTable from 'components/PrintCustomerTicket.tsx';
import { useAuth } from 'context/AuthContext';
import { useNotifications } from 'context/NotificationContext';
import { isAdminUser } from 'utils/isAdminUser';
// import { DateRangePicker } from '@mui/x-date-pickers-pro/DateRangePicker';

const TicketManagement = () => {
  const { state }: any = useLocation();
  const { user: authUser } = useAuth();
  const { isLiveConnected, isNewTicket, markTicketAsSeen, syncKnownTickets } = useNotifications();
  const isAdmin = isAdminUser(authUser);
  // const [hoveredTicket, setHoveredTicket] = useState<Ticket | null>(null);
  // const [popupPosition, setPopupPosition] = useState({ x: 0, y: 0 });
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // const popupRef = useRef<any>(null);
  // const [popupReady, setPopupReady] = useState(false);
  // 🔥 NEW POPUP STATES
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [hoveredTicket, setHoveredTicket] = useState<Ticket | null>(null);
  const [searchCustomer, setSearchCustomer] = useState('');
  const [customerFilter, setCustomerFilter] = useState<any>(null);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([null, null]);
  // const [isDateFilter, setIsDateFilter] = useState(false);
  const [dateMenuAnchor, setDateMenuAnchor] = useState<null | HTMLElement>(null);
  const [isReOpened, setIsReOpened] = useState('');

  const openDateMenu = Boolean(dateMenuAnchor);

  const [openPopover, setOpenPopover] = useState(false);
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [showOwn, setShowOwn] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams({
    page: '1',
    size: '10'
  });
  const [statusFilter, setStatusFilter] = useState('all');
  const [agentFilter, setAgentFilter] = useState('');
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [selectedTicketKeys, setSelectedTicketKeys] = useState<React.Key[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const client = useQueryClient();
  useEffect(() => {
    const page = parseInt(searchParams.get('page') || '1') || 1;
    const size = Math.max(10, parseInt(searchParams.get('size') || '10') || 10);
    setCurrentPage(page);
    setPageSize(size);
  }, [searchParams]);
  useEffect(() => {
    if (state && state.getStatus) {
      if (state) {
        setShowOwn(true);
      }
      if (state?.getStatus == 'ReOpened') {
        setIsReOpened('ReOpened');
      } else {
        setStatusFilter(state?.getStatus);
      }
    }
  }, [state]);
  const AgentData = JSON.parse(localStorage.getItem('user') as any);

  const { data: ticketsData, isLoading } = useQuery({
    queryKey: [
      'ticket',
      currentPage,
      pageSize,
      search,
      statusFilter,
      state?.assigned_agent_id,
      showOwn,
      AgentData?.id,
      agentFilter,
      customerFilter,
      dateRange,
      isReOpened
    ],
    queryFn: () =>
      ticketsFn({
        page: Number(currentPage),
        limit: Number(pageSize),
        search: search || undefined,
        reopen_count: isReOpened,
        assigned_agent_id: state?.assigned_agent_id
          ? state.assigned_agent_id
          : showOwn
            ? // : showOwn && AgentData?.role_name?.toLowerCase() !== 'admin'
            AgentData.id
            : agentFilter
              ? agentFilter
              : undefined,
        status: statusFilter !== 'all' && statusFilter !== 'ReOpened' ? statusFilter : '',
        customer_id: customerFilter ? Number(customerFilter?.value) : undefined,
        priority: '',
        start_date: dateRange[0] ? dateRange[0].startOf('day').toISOString() : undefined,
        end_date: dateRange[1] ? dateRange[1].endOf('day').toISOString() : undefined
      })
  });
  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, agentFilter, customerFilter, dateRange, isReOpened]);
  // console.log('Customer id : ', customerFilter);
  const { data: customersData } = useQuery({
    queryKey: ['customers-option', searchCustomer],
    queryFn: () => customerOptionsFn({ limit: 100, search: searchCustomer })
  });
  const customers =
    customersData?.data?.map((item: any) => ({
      label: `${item?.first_name || ''} ${item?.last_name || ''}`.trim() || item?.email || 'Unnamed',
      email: item?.email || '',
      value: item?.id
    })) || [];

  const filterCustomerOptions = (options: any[], state: { inputValue: string }) => {
    const q = state.inputValue.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      opt =>
        (opt.label || '').toLowerCase().includes(q) ||
        (opt.email || '').toLowerCase().includes(q)
    );
  };

  const renderCustomerOption = (props: React.HTMLAttributes<HTMLLIElement>, option: any) => (
    <li {...props} key={option.value}>
      <div className="flex flex-col min-w-0">
        <span className="text-xs font-medium text-slate-800 truncate">{option.label}</span>
        {option.email && (
          <span className="text-[11px] text-slate-500 truncate">{option.email}</span>
        )}
      </div>
    </li>
  );

  const tickets = ticketsData?.data || [];
  const pagination = ticketsData?.pagination;

  useEffect(() => {
    if (tickets.length > 0) {
      syncKnownTickets(tickets);
    }
  }, [tickets, syncKnownTickets]);

  const { mutate: deleteTicket } = useMutation({
    mutationFn: deleteTicketFn,
    onSuccess: response => {
      toast.success(response.message);
      setSelectedTicketKeys([]);
      client.refetchQueries({ queryKey: ['ticket'] });
    }
  });

  const handleDeleteTicket = (ticket: Ticket) => deleteTicket({ ids: [Number(ticket.id)] });
  const handleDeleteSelected = async (keys: React.Key[]) => {
    await deleteTicket({ ids: keys.map(key => Number(key)) });
    setSelectedTicketKeys([]);
  };
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Open':
        return 'bg-green-100 text-green-700'; // ✅ Green for active/open
      case 'In Progress':
        return 'bg-blue-100 text-blue-700'; // ✅ Amber/Yellow for pending
      case 'Merged':
        return 'bg-purple-100 text-purple-700'; // ✅ Amber/Yellow for pending
      case 'Closed':
        return 'bg-slate-200 text-slate-800'; // ✅ Better subtle gray for closed
      default:
        return 'bg-green-700 text-white'; // ✅ Clean neutral fallback
    }
  };
  const getSLAStatusColor = (status: string) => {
    switch (status) {
      case 'Within':
        return 'bg-green-100 text-green-700'; // ✅ Green for active/open
      case 'Breached':
        return 'bg-red-100 text-red-700'; // ✅ Amber/Yellow for pending
      case 'Met':
        return 'bg-purple-100 text-purple-700'; // ✅ Amber/Yellow for pending

      default:
        return 'bg-gray-100 text-gray-700'; // ✅ Clean neutral fallback
    }
  };
  const handleHoverShow = (e: React.MouseEvent, record: Ticket) => {
    // If this ticket is already the one being shown, don't restart the logic
    if (hoveredTicket?.id === record.id && openPopover) return;

    if (hoverTimer.current) clearTimeout(hoverTimer.current);

    setAnchorEl(e.currentTarget as HTMLElement);
    setHoveredTicket(record);
    setOpenPopover(true);
  };
  const handleHoverHide = () => {
    console.log('hover out from ticket');
    // if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => {
      setOpenPopover(false);
    }, 200);
    // hoverTimer.current = setTimeout(() => {
    //   setHoveredTicket(null);
    //   setPopupReady(false);
    // }, 120);
  };

  const columns: CustomTableColumn<Ticket>[] = [
    {
      key: 'ticket_number',
      title: 'TICKET NO',
      dataIndex: 'ticket_number',
      sortable: true,
      width: 90,
      render: (ticket_number: string, record: Ticket) => {
        const isUnseen = isNewTicket(record.id);
        return (
          <div className="py-0.5">
            <Link
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-red-600 underline hover:cursor-pointer"
              to={`/tickets/${record.id}`}
              onClick={() => markTicketAsSeen(record.id)}
              onMouseEnter={e => handleHoverShow(e, record)}
              onMouseLeave={handleHoverHide}
            >
              <span>{ticket_number}</span>
              {isUnseen && (
                <span className="no-underline inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-blue-100 text-blue-700 border border-blue-200">
                  NEW
                </span>
              )}
            </Link>
          </div>
        );
      }
    },
    {
      key: 'subject',
      title: 'SUBJECT',
      dataIndex: 'subject',
      sortable: true,
      width: 185,
      render: (_, record: Ticket) => (
        <div className="overflow-hidden w-full">
          <Link
            className="hover:text-red-700 underline hover:cursor-pointer block truncate text-xs font-medium text-slate-800"
            to={`/tickets/${record.id}`}
            title={record.subject}
            onClick={() => markTicketAsSeen(record.id)}
            onMouseEnter={e => handleHoverShow(e, record)}
            onMouseLeave={handleHoverHide}
          >
            {record.subject}
          </Link>
        </div>
      )
    },
    {
      key: 'customer',
      dataIndex: 'customers',
      title: 'CUSTOMER',
      width: 145,
      render: (text: any, record: any) => {
        const name = text?.first_name
          ? `${text.first_name} ${text.last_name || ''}`.trim()
          : record?.customer_name || '—';
        return (
          <span
            title={record?.customer_email ? `${name} (${record.customer_email})` : name}
            className="block text-xs text-slate-700 capitalize truncate"
          >
            {name}
          </span>
        );
      }
    },
    {
      key: 'assigned_agent_id',
      dataIndex: 'agents_user',
      title: 'ASSIGNED AGENT',
      width: 120,
      render: agentId => {
        const agentName = agentId?.first_name
          ? `${agentId.first_name} ${agentId.last_name || ''}`.trim()
          : '—';
        return (
          <span title={agentName} className="block text-xs text-slate-600 truncate">
            {agentName}
          </span>
        );
      }
    },
    {
      key: 'status',
      dataIndex: 'status',
      title: 'STATUS',
      sortable: true,
      width: 95,
      render: (status: string) => (
        <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${getStatusColor(status)}`}>
          {status}
        </span>
      )
    },
    {
      key: 'sla_status',
      dataIndex: 'sla_status',
      title: 'SLA STATUS',
      sortable: true,
      width: 85,
      render: (status: string) => (
        <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${getSLAStatusColor(status)}`}>
          {status}
        </span>
      )
    },
    {
      key: 'priority',
      dataIndex: 'sla_priority',
      title: 'PRIORITY',
      width: 75,
      render: (priority: any) => (
        <span className={`inline-block text-xs font-medium whitespace-nowrap ${priority?.priority || ''}`}>
          {priority?.priority || '—'}
        </span>
      )
    },
    {
      key: 'support_level_id',
      dataIndex: 'support_level_id',
      title: 'LEVEL',
      width: 96,
      render: (supportLevel: string) => {
        const label = supportLevelOptions.find(opt => opt.id == supportLevel)?.lavel_name || 'N/A';
        return (
          <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-100 text-blue-800 whitespace-nowrap">
            {label}
          </span>
        );
      }
    },
    {
      key: 'created_at',
      dataIndex: 'created_at',
      title: 'REQUESTED AT',
      width: 145,
      render: createdAt => (
        <span className="block text-xs text-slate-600 whitespace-nowrap truncate pr-2">
          {moment(createdAt).calendar(null, {
            sameDay: '[Today] h:mm A',
            lastDay: '[Yesterday] h:mm A',
            lastWeek: 'D MMM YYYY',
            sameElse: 'D MMM YYYY'
          })}
        </span>
      )
    },
    {
      key: 'updated_at',
      dataIndex: 'updated_at',
      title: 'UPDATED AT',
      width: 145,
      render: updatedAt => (
        <span className="block text-xs text-slate-600 whitespace-nowrap truncate pr-2">
          {moment(updatedAt).calendar(null, {
            sameDay: '[Today] h:mm A',
            lastDay: '[Yesterday] h:mm A',
            lastWeek: 'D MMM YYYY',
            sameElse: 'D MMM YYYY'
          })}
        </span>
      )
    },

    {
      key: 'actions',
      dataIndex: 'id',
      title: 'ACTIONS',
      width: 75,
      render: (_: any, record: Ticket) => (
        <Stack direction="row" spacing={0.25} justifyContent="center">
          {/* Edit Ticket */}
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
            <Edit size={15} />
          </IconButton>

          {/* Delete Ticket */}
          {isAdmin && (
            <PopConfirm
              title="Delete Ticket"
              description={`Are you sure you want to delete ticket "${record.subject}"?`}
              okText="Delete"
              cancelText="Cancel"
              placement="top"
              onConfirm={() => handleDeleteTicket(record)}
            >
              <IconButton size="sm" variant="plain" color="danger">
                <Trash2 size={15} />
              </IconButton>
            </PopConfirm>
          )}
        </Stack>
      )
    }
  ];

  // ---------- UI-only changes start ----------
  // Note: All data/functions above are unchanged. Below we only change layout & presentation.

  // Mobile card view (uses same `tickets` array, no data changes)
  const MobileTicketCard: React.FC<{ ticket: Ticket }> = ({ ticket }) => {
    const isUnseen = isNewTicket(ticket.id);
    return (
      <div
        className={`border rounded-lg p-4 shadow-sm hover:shadow-md transition-colors cursor-pointer ${isUnseen ? 'bg-blue-50 border-blue-200' : 'bg-white border-gray-100'
          }`}
        onClick={() => {
          markTicketAsSeen(ticket.id);
          navigate(`/tickets/${ticket.id}`);
        }}
      >
        <div className="flex justify-between items-start gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">#{ticket.ticket_number}</span>
              {isUnseen && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-700 border border-blue-200">
                  NEW
                </span>
              )}
              <span className={`ml-1 px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(ticket.status)}`}>
                {ticket.status}
              </span>
            </div>

            <h3 className="mt-2 text-sm font-semibold text-gray-900 line-clamp-2">{ticket.subject}</h3>

            <p className="mt-2 text-xs text-gray-600 truncate">
              {ticket.customer_name ||
                (ticket.customers ? `${ticket.customers.first_name} ${ticket.customers.last_name}` : '')}
            </p>

            <div className="mt-2 flex items-center gap-2 text-xs text-gray-500">
              {ticket.sla_priority?.priority && <span className="font-medium">{ticket.sla_priority.priority}</span>}
              <span className={`ml-2 px-2 py-0.5 rounded text-xs ${getSLAStatusColor(ticket?.sla_status || '')}`}>
                {ticket.sla_status}
              </span>
            </div>
          </div>

          <div className="flex-shrink-0 flex flex-col items-end gap-2">
            <div className="flex gap-1">
              <IconButton
                size="sm"
                variant="plain"
                color="primary"
                onClick={e => {
                  e.stopPropagation();
                  setSelected(ticket);
                  setOpen(true);
                }}
                aria-label="Edit ticket"
              >
                <Edit size={14} />
              </IconButton>

              <PopConfirm
                title="Delete Ticket"
                description={`Delete ticket "${ticket.subject}"?`}
                okText="Delete"
                cancelText="Cancel"
                placement="top"
                onConfirm={(e?: any) => {
                  e?.stopPropagation?.();
                  handleDeleteTicket(ticket);
                }}
              >
                <IconButton
                  size="sm"
                  variant="plain"
                  color="danger"
                  onClick={e => e.stopPropagation()}
                  aria-label="Delete ticket"
                >
                  <Trash2 size={14} />
                </IconButton>
              </PopConfirm>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Mobile pagination controls (uses same setters/searchParams)
  const MobilePaginationControls = () => {
    const total = pagination?.total_count || 0;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const current = pagination?.current_page || currentPage;

    return (
      <div className="flex items-center justify-between mt-3">
        <div className="text-sm text-gray-600">
          Page {current} of {totalPages}
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outlined"
            onClick={() => {
              if (current > 1) {
                const p = current - 1;
                setCurrentPage(p);
                setSearchParams({ page: String(p), size: String(pageSize) });
              }
            }}
            disabled={current <= 1}
          >
            Prev
          </Button>
          <Button
            size="sm"
            onClick={() => {
              if (current < totalPages) {
                const p = current + 1;
                setCurrentPage(p);
                setSearchParams({ page: String(p), size: String(pageSize) });
              }
            }}
            disabled={current >= totalPages}
          >
            Next
          </Button>
        </div>
      </div>
    );
  };
  // ---------- UI-only changes end ----------
  // const [startDate, setStartDate] = useState('');
  // const [endDate, setEndDate] = useState('');
  const formatDateDisplay = () => {
    // const { startDate, endDate } = dateRange[0];
    const startDate = dateRange[0] ? dateRange[0].startOf('day').toISOString() : undefined;

    const endDate = dateRange[1] ? dateRange[1].endOf('day').toISOString() : undefined;
    if (!startDate && !endDate) return null;
    if (startDate && endDate) {
      return `${moment(startDate).format('DD/MM/yyyy')} - ${moment(endDate).format('DD/MM/yyyy')}`;
    }
    if (startDate) return `From ${moment(startDate).format('DD/MM/yyyy')}`;
    return null;
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-bold text-gray-900">Ticket Management</h1>
          <span
            title={isLiveConnected ? 'Real-time updates active' : 'Auto-sync polling active'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${isLiveConnected
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${isLiveConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                }`}
            />
            {isLiveConnected ? 'Live' : 'Auto-Sync'}
          </span>
        </div>
        <div className="flex gap-2 items-center w-full sm:w-auto">
          <Button
            startDecorator={<Plus size={16} />}
            onClick={() => {
              setSelected(null);
              setOpen(true);
            }}
            className="w-full sm:w-auto"
          >
            Add Ticket
          </Button>
          <PrintRounded
            className="cursor-pointer !text-primary-700 hover:scale-105 transition"
            onClick={() => setShowPrintModal(true)}
          />
        </div>
      </div>
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3">
        <div className="flex items-start gap-2">
          <div className="flex-1 grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5 mb-2">
            {/* Search Input */}
            <div className="w-full">
              <Input
                placeholder="Search Tickets..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                sx={{ width: '100%' }}
                fullWidth
              />
            </div>
            {/* Agent Filter */}
            <div className="w-full">
              <AgentFilter
                agentFilter={showOwn}
                onChange={(id: any) => {
                  setAgentFilter(id);
                  setShowOwn(false);
                }}
              />
            </div>
            {/* Status Filter */}
            <div className="w-full">
              <Select
                value={statusFilter}
                placeholder="Select Status"
                onChange={(_, value) => setStatusFilter(value || 'all')}
                sx={{ width: '100%' }}
              >
                <Option value="all">All Status</Option>
                {(AgentData?.role_name === 'Admin' ? adminStatuses : statuses).map(s => (
                  <Option key={s} value={s}>
                    {s}
                  </Option>
                ))}
              </Select>
            </div>
            {/* Customer Filter */}
            <div className="w-full">
              <Autocomplete
                options={customers}
                className="w-full !py-0 -pt-1"
                value={customerFilter}
                getOptionLabel={option => option?.label || ''}
                filterOptions={filterCustomerOptions}
                renderOption={renderCustomerOption}
                isOptionEqualToValue={(opt, val) => opt.value === val.value}
                onChange={(_, newValue) => setCustomerFilter(newValue)}
                onInputChange={(_, inputValue, reason) => {
                  if (reason === 'input' || reason === 'clear') {
                    setSearchCustomer(inputValue);
                  }
                }}
                renderInput={params => (
                  <TextField {...params} placeholder="Customer / Email" size="small" className="" />
                )}
              />
            </div>
            {/* Assign To Me Button */}
            {/* {!state?.assigned_agent_id && */}
            <div className="w-full flex items-center">
              <button
                onClick={() => {
                  setShowOwn(!showOwn);
                  setAgentFilter('');
                }}
                className={`w-full py-1.5 px-4 rounded border transition-all duration-200 ${showOwn
                  ? 'border-blue-400 bg-blue-500 bg-opacity-30 text-blue-700'
                  : 'border-gray-300 bg-white hover:bg-gray-50'
                  } shadow hover:shadow-md cursor-pointer text-center font-medium`}
              >
                Assign To Me
              </button>
            </div>

            {/* {isDateFilter && (
              <>
                <div className="w-full flex col-span-2">
                  <DateRangePicker
                    value={dateRange}
                    onChange={(newValue: any) => setDateRange(newValue)}
                    slotProps={{
                      textField: {
                        size: 'small',
                        fullWidth: true
                      }
                    }}
                    calendars={2}
                  />
                  <div
                    // onClick={() => {
                    //   setIsShortDate(!isShortDate);
                    // }}
                    onClick={e => setDateMenuAnchor(e.currentTarget)}
                    className="!w-10 !ml-[-3px] !z-50 !cursor-pointer !bg-gray-500 !text-white !text-center !rounded flex justify-center items-center"
                  >
                    {' '}
                    <FilterList className="!h-[1.3rem]" />
                  </div>
                </div>
              </>
            )} */}
          </div>
          <Button
            onClick={e => setDateMenuAnchor(e.currentTarget)}
            // onClick={() => {

            //   setIsDateFilter(!isDateFilter);
            // }}
            className=" h-fit"
          >
            {' '}
            <Filter />
          </Button>
          <Menu
            anchorEl={dateMenuAnchor}
            open={openDateMenu}
            onClose={() => setDateMenuAnchor(null)}
            anchorOrigin={{
              vertical: 'bottom',
              horizontal: 'right'
            }}
            transformOrigin={{
              vertical: 'top',
              horizontal: 'right'
            }}
          >
            <MenuItem
              onClick={() => {
                setDateRange([dayjs().startOf('day'), dayjs().endOf('day')]);
                setDateMenuAnchor(null);
              }}
            >
              Today
            </MenuItem>

            <MenuItem
              onClick={() => {
                const yesterday = dayjs().subtract(1, 'day');
                setDateRange([yesterday.startOf('day'), yesterday.endOf('day')]);
                setDateMenuAnchor(null);
              }}
            >
              Yesterday
            </MenuItem>

            <MenuItem
              onClick={() => {
                setDateRange([dayjs().subtract(6, 'day').startOf('day'), dayjs().endOf('day')]);
                setDateMenuAnchor(null);
              }}
            >
              Last 7 Days
            </MenuItem>

            <MenuItem
              onClick={() => {
                setDateRange([dayjs().subtract(29, 'day').startOf('day'), dayjs().endOf('day')]);
                setDateMenuAnchor(null);
              }}
            >
              Last 30 Days
            </MenuItem>

            <MenuItem
              onClick={() => {
                setDateRange([dayjs().startOf('month'), dayjs().endOf('month')]);
                setDateMenuAnchor(null);
              }}
            >
              This Month
            </MenuItem>

            <MenuItem
              onClick={() => {
                const lastMonth = dayjs().subtract(1, 'month');
                setDateRange([lastMonth.startOf('month'), lastMonth.endOf('month')]);
                setDateMenuAnchor(null);
              }}
            >
              Last Month
            </MenuItem>

            <MenuItem
              onClick={() => {
                setDateRange([dayjs().subtract(89, 'day').startOf('day'), dayjs().endOf('day')]);
                setDateMenuAnchor(null);
              }}
            >
              Last 90 Days
            </MenuItem>

            <MenuItem
              onClick={() => {
                setDateRange([dayjs().startOf('year'), dayjs().endOf('year')]);
                setDateMenuAnchor(null);
              }}
            >
              This Year
            </MenuItem>

            <MenuItem
              onClick={() => {
                const lastYear = dayjs().subtract(1, 'year');
                setDateRange([lastYear.startOf('year'), lastYear.endOf('year')]);
                setDateMenuAnchor(null);
              }}
            >
              Last Year
            </MenuItem>

            <MenuItem
              onClick={() => {
                setDateRange([dayjs().startOf('year'), dayjs().endOf('day')]);
                setDateMenuAnchor(null);
              }}
            >
              Year to Date (YTD)
            </MenuItem>
          </Menu>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {search && (
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm">
                Search: {search}
                <button onClick={() => setSearch('')} className="hover:text-blue-900">
                  ×
                </button>
              </span>
            )}
            {formatDateDisplay() && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-100 text-indigo-700 rounded-full text-sm font-medium">
                <Calendar className="w-3.5 h-3.5" />
                {formatDateDisplay()}
                <button onClick={() => setDateRange([null, null])} className="hover:text-indigo-900 ml-1">
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            )}
            {agentFilter && (
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-sm">
                Agent Filter
                <button onClick={() => setAgentFilter('')} className="hover:text-purple-900">
                  ×
                </button>
              </span>
            )}
            {isReOpened && (
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-sm">
                ReOpened ticket
                <button onClick={() => setIsReOpened('')} className="hover:text-purple-900">
                  ×
                </button>
              </span>
            )}
            {statusFilter !== 'all' && (
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm">
                Status: {statusFilter}
                <button onClick={() => setStatusFilter('all')} className="hover:text-green-900">
                  ×
                </button>
              </span>
            )}
            {customerFilter && (
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-orange-100 text-orange-700 rounded-full text-sm">
                Customer: {customerFilter.label}
                <button onClick={() => setCustomerFilter(null)} className="hover:text-orange-900">
                  ×
                </button>
              </span>
            )}
          </div>

          {/* Delete Selected Button */}
          {selectedTicketKeys.length > 0 && (
            <PopConfirm
              title="Delete Selected Tickets"
              description={`Delete ${selectedTicketKeys.length} selected tickets?`}
              okText="Delete"
              cancelText="Cancel"
              placement="top"
              onConfirm={() => handleDeleteSelected(selectedTicketKeys)}
            >
              <Button color="danger" size="sm">
                Delete Selected ({selectedTicketKeys.length})
              </Button>
            </PopConfirm>
          )}
        </div>
      </div>
      {/* Filters area: responsive grid (UI only) */}
      {/* <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3 items-center">
        <div className="w-full">
          <Input
            placeholder="Search Tickets..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            sx={{ width: '100%' }}
            fullWidth
          />

        </div>
        <AgentFilter
          agentFilter={showOwn}
          onChange={(id: any) => {
            setAgentFilter(id); // 🎯 AGENT ID RECEIVED HERE
            setShowOwn(false);
          }}
        />
        <div className="hidden lg:flex w-100">
          <Select
            value={statusFilter}
            placeholder="Select Status"
            onChange={(_, value) => setStatusFilter(value || 'all')}
            sx={{ width: '100%' }}
          >
            {' '}
            <Option value="all">All Status</Option>{' '}
            {(AgentData?.role_name === 'Admin' ? adminStatuses : statuses).map(s => (
              <Option key={s} value={s}>
                {' '}
                {s}{' '}
              </Option>
            ))}{' '}
          </Select>
        </div>
        <div className="hidden lg:flex w-100">
          <Autocomplete<any, false, false, false>
            options={customers}
            className="w-100"
            style={{ width: '100%', fontSize: '10px !important' }}
            value={customerFilter}
            getOptionLabel={option => option.label || ''}
            filterOptions={filterCustomerOptions}
            renderOption={renderCustomerOption}
            isOptionEqualToValue={(opt, val) => opt.value === val.value}
            onChange={(_, newValue) => setCustomerFilter(newValue)}
            onInputChange={(_, inputValue) => setSearchCustomer(inputValue)}
            renderInput={params => (
              <TextField
                {...params}
                placeholder="Customer (name or email)"
                size="small"
                className="w-100 "
                style={{ fontSize: '10px !important' }}
              />
            )}
          />
        </div>

        {!state?.assigned_agent_id && (
          <div className="hidden lg:flex">
            <div
              onClick={() => {
                setShowOwn(!showOwn);
                setAgentFilter('');
              }}
              className={`border p-1 md:px-1 lg:px-5  rounded border-1 shadow hover:shadow-lg  cursor-pointer ${
                showOwn ? 'border-blue-400 bg-blue-500' : ''
              } bg-opacity-30  w-fit`}
            >
              Assign To Me
            </div>
          </div>
        )}

        <div className="lg:hidden grid grid-cols-2 gap-x-2">
          <div className=" w-100">
            <Select
              value={statusFilter}
              placeholder="Select Status"
              onChange={(_, value) => setStatusFilter(value || 'all')}
              sx={{ width: '100%' }}
            >
              {' '}
              <Option value="all">All Status</Option>{' '}
              {(AgentData?.role_name === 'Admin' ? adminStatuses : statuses).map(s => (
                <Option key={s} value={s}>
                  {' '}
                  {s}{' '}
                </Option>
              ))}{' '}
            </Select>
          </div>
          <div className="w-100">
            <Autocomplete<any, false, false, false>
              options={customers}
              value={customerFilter}
              getOptionLabel={option => option.label || ''}
              filterOptions={filterCustomerOptions}
              renderOption={renderCustomerOption}
              isOptionEqualToValue={(opt, val) => opt.value === val.value}
              onChange={(_, newValue) => setCustomerFilter(newValue)}
              onInputChange={(_, inputValue) => setSearchCustomer(inputValue)}
              renderInput={params => <TextField {...params} placeholder="Customer (name or email)" size="small" />}
            />
          </div>

          {!state?.assigned_agent_id && (
            <div>
              <div
                onClick={() => {
                  setShowOwn(!showOwn);
                  setAgentFilter('');
                }}
                className={`border p-1 px-5  rounded border-1 shadow hover:shadow-lg  cursor-pointer ${
                  showOwn ? 'border-blue-400 bg-blue-500' : ''
                } bg-opacity-30  w-100`}
              >
                Assign To Me
              </div>
            </div>
          )}
        </div>
        <div className="flex items-center justify-end gap-2">
          {selectedTicketKeys.length > 0 && (
            <PopConfirm
              title="Delete Selected Tickets"
              description={`Delete ${selectedTicketKeys.length} selected tickets?`}
              okText="Delete"
              cancelText="Cancel"
              placement="top"
              onConfirm={() => handleDeleteSelected(selectedTicketKeys)}
            >
              <Button color="danger" size="sm">
                Delete Selected ({selectedTicketKeys.length})
              </Button>
            </PopConfirm>
          )}
        </div>
      </div> */}

      {/* Desktop table (unchanged behavior) */}
      <div className="hidden md:block ">
        <CustomTable
          columns={columns}
          dataSource={tickets}
          rowKey="id"
          loading={isLoading}
          onRow={(record: Ticket) =>
            isNewTicket(record.id)
              ? {
                style: {
                  '--TableCell-dataBackground': '#eff6ff',
                  '--TableCell-headBackground': '#eff6ff',
                  backgroundColor: '#eff6ff'
                } as React.CSSProperties
              }
              : {}
          }
          rowSelection={
            isAdmin
              ? {
                type: 'checkbox',
                selectedRowKeys: selectedTicketKeys,
                onChange: setSelectedTicketKeys
              }
              : undefined
          }
          toolbar={
            selectedTicketKeys.length > 0
              ? {
                title: `Tickets (${pagination?.total_count || 0})`,
                showFilter: true,
                onDelete: selectedTicketKeys.length > 0 ? () => handleDeleteSelected(selectedTicketKeys) : undefined
              }
              : undefined
          }
          pagination={{
            current: pagination?.current_page || 1,
            pageSize: pageSize,
            total: pagination?.total_count || 0,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 30, 50, 100],
            onChange: (page, size) => {
              setCurrentPage(page);
              setPageSize(size);
              setSearchParams({
                page: String(page),
                size: String(size)
              });
            }
          }}
          size="sm"
        />
      </div>

      {/* Mobile list: UI-only rendering of cards, same data */}
      <div className="block md:hidden space-y-3">
        {isLoading ? (
          <div className="text-center py-12">Loading...</div>
        ) : tickets.length === 0 ? (
          <></>
        ) : (
          // <div className="text-center py-12">
          //   <Users className="mx-auto h-12 w-12 text-gray-400" />
          //   <h3 className="mt-2 text-sm font-medium text-gray-900">No tickets found</h3>
          //   <p className="mt-1 text-sm text-gray-500">
          //     {search || statusFilter !== 'all'
          //       ? 'Try adjusting your search or filter criteria.'
          //       : 'Get started by adding your first ticket.'}
          //   </p>
          // </div>
          <>
            <div className="grid grid-cols-1 gap-3">
              {tickets.map((ticket: any) => (
                <MobileTicketCard key={ticket.id} ticket={ticket} />
              ))}
            </div>

            <MobilePaginationControls />
          </>
        )}
      </div>

      <Popper
        open={openPopover}
        anchorEl={anchorEl}
        sx={{
          zIndex: 1500
        }}
        placement="top"
        modifiers={[
          {
            name: 'offset',
            options: {
              offset: [0, 8]
            }
          }
        ]}
      >
        <Box
          onMouseEnter={() => {
            hoverTimer.current = setTimeout(() => {
              setOpenPopover(false);
              setHoveredTicket(null);
            }, 150);
          }}
          // onMouseEnter={() => {
          //   if (hoverTimer.current) clearTimeout(hoverTimer.current);
          // }}
          onMouseLeave={() => {
            hoverTimer.current = setTimeout(() => {
              setOpenPopover(false);
              setHoveredTicket(null);
            }, 150);
          }}
          sx={{
            // maxWidth: 420,
            // p: 2,
            bgcolor: 'background.paper',
            borderRadius: 2,
            boxShadow: 6,
            zIndex: 1500
          }}
        >
          <TicketPreviewPopover ticket={hoveredTicket} />
        </Box>
      </Popper>
      <TicketPrintTable
        customerFilter={customerFilter}
        showPrintModal={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        dateRange={dateRange}
        statusFilter={statusFilter}
        agentFilter={
          state?.assigned_agent_id
            ? state.assigned_agent_id
            : showOwn
              ? // : showOwn && AgentData?.role_name?.toLowerCase() !== 'admin'
              AgentData.id
              : agentFilter
                ? agentFilter
                : undefined
        }
        isReOpened={isReOpened}
      />
      <ManageTickets open={open} setOpen={setOpen} selected={selected} setSelected={setSelected} />
    </div>
  );
};

export default TicketManagement;
