// TicketManagement.tsx
import { Button, IconButton, Option, Select, Stack } from '@mui/joy';
import { Autocomplete, Box, Checkbox, Popover, Popper, TextField } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlignJustify,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Download,
  Edit,
  EyeOff,
  Filter,
  LayoutList,
  MessageSquare,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Ticket as TicketIcon,
  Trash2,
  User,
  UserCheck,
  Users,
  X
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import dayjs, { Dayjs } from 'dayjs';
import moment from 'moment';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { deleteTicketFn, ticketsFn, unsolvedTicketsByUserFn, unspamTicketFn } from '../../services/Ticket';
import { customerOptionsFn } from 'services/Customers/index.ts';
import { slaFn } from 'services/SLAConfiguration';
import CustomTable, { CustomTableColumn, CustomTableToolbarContext, TableDensity } from 'shared/CustomTable';
import AgentFilter, {
  PersonFilterOption,
  WideFilterPopper,
  renderPersonFilterOption
} from 'shared/CustomAgentSelect.tsx';
import PopConfirm from 'components/PopConfirm';
import TicketPrintTable from 'components/PrintCustomerTicket.tsx';
import TicketPreviewPopover from 'components/TicketHoverDetails.tsx';
import { useAuth } from 'context/AuthContext';
import { useNotifications } from 'context/NotificationContext';
import { Ticket } from 'types';
import { getStoredUser, isAdminUser } from 'utils/isAdminUser';
import { formatTableTicketStatus, getZendeskStatusBadgeClass } from 'utils/formatTicketStatus';
import { isSpamTicket, parseTicketTags } from 'utils/ticketTags';
import ManageTickets, { supportLevelOptions } from './ManageTickets.tsx';

const BASE_STATUSES = [
  'New',
  'Open',
  'In Progress',
  'Waiting for Customer Response',
  'Waiting for Technical Team Response',
  'Resolved',
  'Closed',
  'Merged',
  'SLA Breached',
  'ReOpen'
];
const ADMIN_STATUSES = [...BASE_STATUSES, 'Un Assigned'];
const DEFAULT_PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];
const SLA_STATUS_OPTIONS = ['Within', 'Breached', 'Met', 'Paused', 'Approaching', 'Pending'];

type AssignedToMode = 'all' | 'me' | 'unassigned' | 'assigned';

interface DatePreset {
  key: string;
  label: string;
  getRange: () => [Dayjs | null, Dayjs | null];
}

const DATE_PRESETS: DatePreset[] = [
  { key: 'all', label: 'All Time', getRange: () => [null, null] },
  { key: 'today', label: 'Today', getRange: () => [dayjs().startOf('day'), dayjs().endOf('day')] },
  {
    key: 'yesterday',
    label: 'Yesterday',
    getRange: () => {
      const y = dayjs().subtract(1, 'day');
      return [y.startOf('day'), y.endOf('day')];
    }
  },
  {
    key: 'last7',
    label: 'Last 7 Days',
    getRange: () => [dayjs().subtract(6, 'day').startOf('day'), dayjs().endOf('day')]
  },
  {
    key: 'last30',
    label: 'Last 30 Days',
    getRange: () => [dayjs().subtract(29, 'day').startOf('day'), dayjs().endOf('day')]
  },
  {
    key: 'thisMonth',
    label: 'This Month',
    getRange: () => [dayjs().startOf('month'), dayjs().endOf('month')]
  },
  {
    key: 'lastMonth',
    label: 'Last Month',
    getRange: () => {
      const lm = dayjs().subtract(1, 'month');
      return [lm.startOf('month'), lm.endOf('month')];
    }
  },
  {
    key: 'last90',
    label: 'Last 90 Days',
    getRange: () => [dayjs().subtract(89, 'day').startOf('day'), dayjs().endOf('day')]
  },
  {
    key: 'thisYear',
    label: 'This Year',
    getRange: () => [dayjs().startOf('year'), dayjs().endOf('year')]
  },
  {
    key: 'lastYear',
    label: 'Last Year',
    getRange: () => {
      const ly = dayjs().subtract(1, 'year');
      return [ly.startOf('year'), ly.endOf('year')];
    }
  },
  {
    key: 'ytd',
    label: 'Year to Date (YTD)',
    getRange: () => [dayjs().startOf('year'), dayjs().endOf('day')]
  }
];

interface MultiSelectDropdownProps {
  placeholder: string;
  selectedLabelPrefix: string;
  options: { value: string; label: string }[];
  selected: string[];
  onChange: (next: string[]) => void;
  className?: string;
}

const MultiSelectDropdown: React.FC<MultiSelectDropdownProps> = ({
  placeholder,
  selectedLabelPrefix,
  options,
  selected,
  onChange,
  className = ''
}) => {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const open = Boolean(anchorEl);

  const toggleValue = (value: string) => {
    if (selected.includes(value)) {
      onChange(selected.filter(v => v !== value));
    } else {
      onChange([...selected, value]);
    }
  };

  const buttonText =
    selected.length === 0
      ? placeholder
      : selected.length === 1
        ? options.find(o => o.value === selected[0])?.label || selected[0]
        : `${selectedLabelPrefix} (${selected.length})`;

  return (
    <>
      <button
        type="button"
        onClick={e => setAnchorEl(e.currentTarget)}
        className={`h-[40px] w-full px-3 rounded-[10px] border bg-white text-[13px] flex items-center justify-between gap-2 transition-colors ${
          open
            ? 'border-indigo-500 ring-2 ring-indigo-500/15'
            : selected.length > 0
              ? 'border-indigo-300 bg-indigo-50/40 text-indigo-800'
              : 'border-slate-200 hover:border-slate-300 text-slate-700'
        } ${className}`}
      >
        <span className={`truncate ${selected.length > 0 ? 'font-semibold' : 'font-normal text-slate-700'}`}>
          {buttonText}
        </span>
        <ChevronDown
          size={15}
          className={`shrink-0 text-slate-500 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{
          paper: {
            sx: {
              mt: 0.75,
              minWidth: 230,
              maxWidth: 300,
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 14px 32px -8px rgba(15, 23, 42, 0.16), 0 4px 10px -4px rgba(15, 23, 42, 0.08)',
              overflow: 'hidden'
            }
          }
        }}
      >
        <div className="py-1.5 max-h-72 overflow-y-auto">
          <div className="px-3 py-1.5 flex items-center justify-between border-b border-slate-100 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {selectedLabelPrefix}
            </span>
            {selected.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Clear
              </button>
            )}
          </div>
          {options.map(opt => {
            const checked = selected.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => toggleValue(opt.value)}
                className={`w-full px-2.5 py-1.5 flex items-center gap-2 text-left text-[13px] transition-colors ${
                  checked ? 'bg-indigo-50/70 text-indigo-900 font-medium' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Checkbox
                  checked={checked}
                  size="small"
                  sx={{ p: 0.25, color: '#94a3b8', '&.Mui-checked': { color: '#4f46e5' } }}
                  tabIndex={-1}
                  disableRipple
                />
                <span className="truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </Popover>
    </>
  );
};

const getPriorityBadgeClass = (priority?: string) => {
  switch ((priority || '').toLowerCase()) {
    case 'critical':
      return 'bg-red-50 text-red-700 border border-red-200';
    case 'high':
      return 'bg-orange-50 text-orange-700 border border-orange-200';
    case 'medium':
      return 'bg-amber-50 text-amber-700 border border-amber-200';
    case 'low':
      return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    default:
      return 'bg-slate-100 text-slate-600 border border-slate-200';
  }
};

const getSLAStatusColor = (status: string) => {
  switch (status) {
    case 'Within':
      return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    case 'Breached':
      return 'bg-red-50 text-red-700 border border-red-200';
    case 'Met':
      return 'bg-purple-50 text-purple-700 border border-purple-200';
    case 'Paused':
      return 'bg-amber-50 text-amber-800 border border-amber-200';
    case 'Approaching':
      return 'bg-orange-50 text-orange-700 border border-orange-200';
    default:
      return 'bg-slate-100 text-slate-600 border border-slate-200';
  }
};

const escapeCsv = (value: unknown) => {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const TicketManagement = () => {
  const { state }: any = useLocation();
  const { user: authUser } = useAuth();
  const { isLiveConnected, isNewTicket, hasNewComment, markTicketAsSeen, syncKnownTickets } = useNotifications();
  const isAdmin = isAdminUser(authUser);
  const navigate = useNavigate();
  const client = useQueryClient();

  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [hoveredTicket, setHoveredTicket] = useState<Ticket | null>(null);
  const [openPopover, setOpenPopover] = useState(false);

  // Filter states
  const [search, setSearch] = useState('');
  const [agentFilter, setAgentFilter] = useState('');
  const [agentFilterLabel, setAgentFilterLabel] = useState('');
  const [agentResetKey, setAgentResetKey] = useState(0);
  const [statusFilters, setStatusFilters] = useState<string[]>([]);
  const [priorityFilters, setPriorityFilters] = useState<string[]>([]);
  const [slaStatusFilters, setSlaStatusFilters] = useState<string[]>([]);
  const [supportLevelFilters, setSupportLevelFilters] = useState<string[]>([]);
  const [assignedToMode, setAssignedToMode] = useState<AssignedToMode>('all');
  const [searchCustomer, setSearchCustomer] = useState('');
  const [customerFilter, setCustomerFilter] = useState<any>(null);
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([null, null]);
  const [datePresetKey, setDatePresetKey] = useState<string>('all');
  const [isReOpened, setIsReOpened] = useState('');
  const [spamFilter, setSpamFilter] = useState<'all' | 'Y' | 'N'>('all');

  // Sort & table view states
  const [sortBy, setSortBy] = useState<string>('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | ''>('');
  const [tableDensity, setTableDensity] = useState<TableDensity>('default');

  // UI popovers / modals
  const [moreFiltersAnchor, setMoreFiltersAnchor] = useState<HTMLElement | null>(null);
  const [assignedMenuAnchor, setAssignedMenuAnchor] = useState<HTMLElement | null>(null);
  const [columnsMenuAnchor, setColumnsMenuAnchor] = useState<HTMLElement | null>(null);
  const [settingsMenuAnchor, setSettingsMenuAnchor] = useState<HTMLElement | null>(null);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [selectedTicketKeys, setSelectedTicketKeys] = useState<React.Key[]>([]);

  // Pagination state synced with URL
  const [searchParams, setSearchParams] = useSearchParams({
    page: '1',
    size: '10'
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    const page = parseInt(searchParams.get('page') || '1') || 1;
    const size = Math.max(10, parseInt(searchParams.get('size') || '10') || 10);
    setCurrentPage(page);
    setPageSize(size);
  }, [searchParams]);

  // Route state handoff (Dashboard / Customer detail links)
  useEffect(() => {
    if (!state) return;
    if (state.assigned_agent_id) {
      setAssignedToMode('me');
      setAgentFilter('');
      setAgentFilterLabel('');
    }
    if (state.getStatus === 'ReOpened') {
      setIsReOpened('ReOpened');
      setStatusFilters([]);
    } else if (state.getStatus && state.getStatus !== 'all') {
      setIsReOpened('');
      if (state.getStatus === 'Un Assigned') {
        setAssignedToMode('unassigned');
        setStatusFilters([]);
      } else {
        setStatusFilters([state.getStatus]);
      }
    } else {
      setIsReOpened('');
      setStatusFilters([]);
    }
    if (state.resolvedToday) {
      setDateRange([dayjs().startOf('day'), dayjs().endOf('day')]);
      setDatePresetKey('today');
    } else {
      setDateRange([null, null]);
      setDatePresetKey('all');
    }
    if (state.customer_id) {
      setCustomerFilter({ value: state.customer_id, label: state.customer_label || 'Customer' });
    }
    if (state.support_level_id) {
      setSupportLevelFilters([state.support_level_id]);
    } else {
      setSupportLevelFilters([]);
    }
  }, [state]);

  const activeUser = authUser || getStoredUser();
  const currentUserId = activeUser?.id ? Number(activeUser.id) : undefined;
  const showOwn = assignedToMode === 'me';
  const effectiveAgentId = showOwn
    ? currentUserId || (state?.assigned_agent_id ? Number(state.assigned_agent_id) : undefined)
    : agentFilter
      ? Number(agentFilter) || undefined
      : undefined;

  // Header badge counts
  const { data: unsolvedSummaryData } = useQuery({
    queryKey: ['ticket-unsolved-by-user'],
    queryFn: unsolvedTicketsByUserFn,
    staleTime: 30_000
  });
  const unsolvedCount = unsolvedSummaryData?.data?.summary?.totalUnsolved;

  const { data: unassignedCountData } = useQuery({
    queryKey: ['tickets-unassigned-count'],
    queryFn: () => ticketsFn({ status: 'Un Assigned', page: 1, limit: 1 }),
    enabled: isAdmin,
    staleTime: 30_000
  });
  const unassignedCount = unassignedCountData?.pagination?.total_count;

  // Priority options from SLA config
  const { data: slaConfigData } = useQuery({
    queryKey: ['sla-configs'],
    queryFn: slaFn,
    staleTime: 60_000
  });
  const priorityOptions = useMemo(() => {
    const fromApi: string[] = (slaConfigData?.data || [])
      .map((item: any) => String(item?.priority || '').trim())
      .filter(Boolean);
    const unique = Array.from(new Set(fromApi));
    return (unique.length > 0 ? unique : DEFAULT_PRIORITIES).map(p => ({ value: p, label: p }));
  }, [slaConfigData]);

  const statusOptions = useMemo(
    () => (isAdmin ? ADMIN_STATUSES : BASE_STATUSES).map(s => ({ value: s, label: s })),
    [isAdmin]
  );

  const supportLevelSelectOptions = useMemo(
    () => supportLevelOptions.map(opt => ({ value: opt.id, label: opt.lavel_name })),
    []
  );

  // Main ticket query
  const { data: ticketsData, isLoading } = useQuery({
    queryKey: [
      'ticket',
      currentPage,
      pageSize,
      search,
      statusFilters,
      priorityFilters,
      slaStatusFilters,
      assignedToMode,
      effectiveAgentId,
      customerFilter,
      dateRange,
      isReOpened,
      spamFilter,
      supportLevelFilters,
      sortBy,
      sortOrder
    ],
    queryFn: () =>
      ticketsFn({
        page: Number(currentPage),
        limit: Number(pageSize),
        search: search || undefined,
        reopen_count: isReOpened || undefined,
        assigned_agent_id: effectiveAgentId,
        assigned_to:
          assignedToMode === 'unassigned'
            ? 'unassigned'
            : assignedToMode === 'assigned'
              ? 'assigned'
              : undefined,
        status: statusFilters.length > 0 ? statusFilters.join(',') : '',
        priority: priorityFilters.length > 0 ? priorityFilters.join(',') : '',
        sla_status: slaStatusFilters.length > 0 ? slaStatusFilters.join(',') : undefined,
        customer_id: customerFilter ? Number(customerFilter?.value) : undefined,
        support_level_id: supportLevelFilters.length > 0 ? supportLevelFilters.join(',') : undefined,
        isSpam: spamFilter !== 'all' ? spamFilter : undefined,
        start_date: dateRange[0] ? dateRange[0].startOf('day').toISOString() : undefined,
        end_date: dateRange[1] ? dateRange[1].endOf('day').toISOString() : undefined,
        sort_by: sortBy || undefined,
        sort_order: sortOrder || undefined
      })
  });

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [
    search,
    statusFilters,
    priorityFilters,
    slaStatusFilters,
    agentFilter,
    assignedToMode,
    customerFilter,
    dateRange,
    isReOpened,
    spamFilter,
    supportLevelFilters
  ]);

  // Customers dropdown query
  const { data: customersData, isLoading: isCustomersLoading } = useQuery({
    queryKey: ['customers-option', searchCustomer],
    queryFn: () => customerOptionsFn({ limit: 100, search: searchCustomer })
  });
  const customers: PersonFilterOption[] =
    customersData?.data?.map((item: any) => ({
      label: `${item?.first_name || ''} ${item?.last_name || ''}`.trim() || item?.email || 'Unnamed',
      email: item?.email || '',
      value: item?.id
    })) || [];

  const filterCustomerOptions = (options: PersonFilterOption[], stateObj: { inputValue: string }) => {
    const q = stateObj.inputValue.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      opt => (opt.label || '').toLowerCase().includes(q) || (opt.email || '').toLowerCase().includes(q)
    );
  };

  const tickets: Ticket[] = ticketsData?.data || [];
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
      client.invalidateQueries({ queryKey: ['tickets-unassigned-count'] });
      client.invalidateQueries({ queryKey: ['ticket-unsolved-by-user'] });
      client.invalidateQueries({ queryKey: ['suspended-tickets'] });
      client.invalidateQueries({ queryKey: ['suspended-tickets-count'] });
      client.invalidateQueries({ queryKey: ['deleted-tickets'] });
      client.invalidateQueries({ queryKey: ['deleted-tickets-count'] });
      client.invalidateQueries({ queryKey: ['dashboard-recent-tickets'] });
    }
  });

  const { mutate: unspamTicket } = useMutation({
    mutationFn: (ticketId: number) => unspamTicketFn(ticketId),
    onSuccess: () => {
      client.refetchQueries({ queryKey: ['ticket'] });
      client.invalidateQueries({ queryKey: ['suspended-tickets'] });
      client.invalidateQueries({ queryKey: ['suspended-tickets-count'] });
      client.invalidateQueries({ queryKey: ['tickets-unassigned-count'] });
      client.invalidateQueries({ queryKey: ['ticket-unsolved-by-user'] });
      client.invalidateQueries({ queryKey: ['dashboard-recent-tickets'] });
    }
  });

  const handleDeleteTicket = (ticket: Ticket) => deleteTicket({ ids: [Number(ticket.id)] });
  const handleDeleteSelected = async (keys: React.Key[]) => {
    await deleteTicket({ ids: keys.map(key => Number(key)) });
    setSelectedTicketKeys([]);
  };

  const handleToggleAssignedToMe = () => {
    if (assignedToMode !== 'me' && !currentUserId && !state?.assigned_agent_id) {
      toast.error('User profile is still loading. Please try again.');
      return;
    }
    setAssignedToMode(prev => (prev === 'me' ? 'all' : 'me'));
    setAgentFilter('');
    setAgentFilterLabel('');
    setAgentResetKey(k => k + 1);
    setStatusFilters(prev => prev.filter(s => s !== 'Un Assigned'));
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.set('page', '1');
      return next;
    });
  };

  const handleToggleUnassignedQuick = () => {
    setAssignedToMode(prev => (prev === 'unassigned' ? 'all' : 'unassigned'));
    setAgentFilter('');
    setAgentFilterLabel('');
    setAgentResetKey(k => k + 1);
    setStatusFilters(prev => prev.filter(s => s !== 'Un Assigned'));
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.set('page', '1');
      return next;
    });
  };

  const handleResetAllFilters = () => {
    setSearch('');
    setAgentFilter('');
    setAgentFilterLabel('');
    setAgentResetKey(k => k + 1);
    setStatusFilters([]);
    setPriorityFilters([]);
    setSlaStatusFilters([]);
    setSupportLevelFilters([]);
    setAssignedToMode('all');
    setCustomerFilter(null);
    setSearchCustomer('');
    setDateRange([null, null]);
    setDatePresetKey('all');
    setIsReOpened('');
    setSpamFilter('all');
    setCurrentPage(1);
    setSearchParams({ page: '1', size: String(pageSize) });
  };

  const handleResetMoreFilters = () => {
    setSlaStatusFilters([]);
    setSupportLevelFilters([]);
    setDateRange([null, null]);
    setDatePresetKey('all');
    setIsReOpened('');
    setSpamFilter('all');
  };

  const handleExportCsv = () => {
    if (tickets.length === 0) {
      toast.error('No tickets to export');
      return;
    }
    const headers = [
      'Ticket No',
      'Status',
      'Subject',
      'Customer',
      'Customer Email',
      'Assigned Agent',
      'SLA Status',
      'Priority',
      'Level',
      'Spam',
      'Tags',
      'Created At',
      'Updated At'
    ];
    const rows = tickets.map((t: any) => {
      const customerName = t.customers?.first_name
        ? `${t.customers.first_name} ${t.customers.last_name || ''}`.trim()
        : t.customer_name || '';
      const agentName = t.agents_user?.first_name
        ? `${t.agents_user.first_name} ${t.agents_user.last_name || ''}`.trim()
        : 'Unassigned';
      const level = supportLevelOptions.find(opt => opt.id == t.support_level_id)?.lavel_name || 'N/A';
      const tagsLabel = parseTicketTags(t.tags).join(', ');
      return [
        t.ticket_number,
        formatTableTicketStatus(t.status),
        t.subject,
        customerName,
        t.customers?.email || t.customer_email || '',
        agentName,
        t.sla_status || '',
        t.sla_priority?.priority || '',
        level,
        isSpamTicket(t) ? 'Yes' : 'No',
        tagsLabel,
        t.created_at ? moment(t.created_at).format('YYYY-MM-DD HH:mm') : '',
        t.updated_at ? moment(t.updated_at).format('YYYY-MM-DD HH:mm') : ''
      ]
        .map(escapeCsv)
        .join(',');
    });
    const csv = [headers.map(escapeCsv).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tickets_${dayjs().format('YYYY-MM-DD')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${tickets.length} ticket(s)`);
  };

  const getStatusColor = (status: string) => getZendeskStatusBadgeClass(status, { isTable: true });

  const handleHoverShow = (e: React.MouseEvent, record: Ticket) => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    if (hoveredTicket?.id === record.id && openPopover) return;
    setAnchorEl(e.currentTarget as HTMLElement);
    setHoveredTicket(record);
    setOpenPopover(true);
  };

  const handleHoverHide = () => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => {
      setOpenPopover(false);
      setHoveredTicket(null);
    }, 180);
  };

  const hasReplyIndication = (ticket: Ticket) =>
    hasNewComment(ticket.id) || Boolean((ticket as any).has_customer_reply);

  const columns: CustomTableColumn<Ticket>[] = [
    {
      key: 'status',
      dataIndex: 'status',
      title: 'Status',
      sortable: true,
      width: 102,
      render: (status: string) => {
        const displayStatus = formatTableTicketStatus(status);
        return (
          <span
            title={displayStatus}
            className={`inline-flex items-center max-w-full truncate px-2 py-0.5 rounded-full text-[11px] font-semibold leading-tight whitespace-nowrap ${getStatusColor(status)}`}
          >
            {displayStatus}
          </span>
        );
      }
    },
    {
      key: 'ticket_number',
      title: 'Ticket No.',
      dataIndex: 'ticket_number',
      sortable: true,
      alwaysVisible: true,
      width: 136,
      minWidth: 124,
      render: (ticket_number: string, record: Ticket) => {
        const isUnseen = isNewTicket(record.id);
        const isNewReply = hasReplyIndication(record);
        const isSpam = isSpamTicket(record);
        const showBothBadges = isUnseen && (isNewReply || isSpam);
        return (
          <div
            className={`flex min-w-0 ${
              showBothBadges
                ? 'flex-col items-start gap-1'
                : 'items-center gap-1.5 flex-wrap'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0 whitespace-nowrap">
              <Link
                className="text-[12.5px] font-semibold text-blue-700 hover:text-indigo-600 hover:underline shrink-0 whitespace-nowrap"
                to={`/tickets/${record.id}`}
                title={
                  record.zendesk_ticket_id
                    ? `Imported from Zendesk #${record.zendesk_ticket_id}`
                    : isSpam
                      ? 'Fetched from Spam folder'
                      : undefined
                }
                onClick={() => markTicketAsSeen(record.id)}
                onMouseEnter={e => handleHoverShow(e, record)}
                onMouseLeave={handleHoverHide}
              >
                {ticket_number}
              </Link>
              {isUnseen && (
                <span className="inline-flex items-center px-1.5 py-[2px] rounded-full text-[9px] font-bold bg-blue-100 text-blue-700 border border-blue-200 leading-none shrink-0">
                  NEW
                </span>
              )}
            </div>
            {(isSpam || isNewReply) && (
              <div className="flex items-center gap-1 flex-wrap">
                {isSpam && (
                  <span
                    title="This email was fetched from the Spam folder"
                    className="inline-flex items-center gap-0.5 px-1.5 py-[2px] rounded-full text-[9px] font-bold bg-rose-100 text-rose-700 border border-rose-300/80 leading-none shrink-0"
                  >
                    <ShieldAlert className="h-2.5 w-2.5 shrink-0" strokeWidth={2.4} />
                    <span>SPAM</span>
                  </span>
                )}
                {isNewReply && (
                  <span
                    title="New comment / reply"
                    className="inline-flex items-center gap-1 px-1.5 py-[2px] rounded-full text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-300/80 leading-none shrink-0 shadow-2xs"
                  >
                    <MessageSquare className="h-2.5 w-2.5 shrink-0" strokeWidth={2.4} />
                    <span>REPLY</span>
                  </span>
                )}
              </div>
            )}
          </div>
        );
      }
    },
    {
      key: 'subject',
      title: 'Subject',
      dataIndex: 'subject',
      sortable: true,
      minWidth: 180,
      render: (_, record: Ticket) => (
        <div className="overflow-hidden w-full">
          <Link
            className="hover:text-indigo-700 hover:underline block truncate text-[12.5px] font-medium text-slate-800"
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
      title: 'Customer',
      sortable: false,
      width: 132,
      render: (text: any, record: any) => {
        const name = text?.first_name
          ? `${text.first_name} ${text.last_name || ''}`.trim()
          : record?.customer_name || '—';
        return (
          <span
            title={record?.customer_email ? `${name} (${record.customer_email})` : name}
            className="block text-[12.5px] text-slate-700 capitalize truncate"
          >
            {name}
          </span>
        );
      }
    },
    {
      key: 'assigned_agent_id',
      dataIndex: 'agents_user',
      title: 'Assigned Agent',
      sortable: false,
      width: 122,
      render: agentId => {
        const agentName = agentId?.first_name
          ? `${agentId.first_name} ${agentId.last_name || ''}`.trim()
          : '';
        return (
          <span
            title={agentName || 'Unassigned'}
            className={`block text-[12.5px] truncate ${agentName ? 'text-slate-700' : 'text-slate-400 italic'}`}
          >
            {agentName || 'Unassigned'}
          </span>
        );
      }
    },
    {
      key: 'sla_status',
      dataIndex: 'sla_status',
      title: 'SLA Status',
      sortable: true,
      width: 98,
      render: (status: string) => (
        <span
          title={status || 'N/A'}
          className={`inline-flex items-center max-w-full truncate px-2 py-0.5 rounded-full text-[11px] font-semibold leading-tight whitespace-nowrap ${getSLAStatusColor(status)}`}
        >
          {status || 'N/A'}
        </span>
      )
    },
    {
      key: 'priority',
      dataIndex: 'sla_priority',
      title: 'Priority',
      sortable: false,
      width: 78,
      render: (priority: any) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold leading-tight whitespace-nowrap ${getPriorityBadgeClass(priority?.priority)}`}
        >
          {priority?.priority || '—'}
        </span>
      )
    },
    {
      key: 'support_level_id',
      dataIndex: 'support_level_id',
      title: 'Level',
      sortable: false,
      width: 110,
      render: (supportLevel: string) => {
        const label = supportLevelOptions.find(opt => opt.id == supportLevel)?.lavel_name || 'N/A';
        return (
          <span
            title={label}
            className="inline-flex items-center max-w-full truncate px-2 py-0.5 rounded-full text-[11px] font-semibold leading-tight bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap"
          >
            {label}
          </span>
        );
      }
    },
    {
      key: 'created_at',
      dataIndex: 'created_at',
      title: 'Created At',
      sortable: true,
      width: 114,
      render: createdAt => (
        <span className="block text-[12px] text-slate-600 whitespace-nowrap truncate">
          {createdAt
            ? moment(createdAt).calendar(null, {
                sameDay: '[Today] h:mm A',
                lastDay: '[Yesterday] h:mm A',
                lastWeek: 'D MMM YYYY',
                sameElse: 'D MMM YYYY'
              })
            : '—'}
        </span>
      )
    },
    {
      key: 'updated_at',
      dataIndex: 'updated_at',
      title: 'Updated At',
      sortable: true,
      width: 114,
      render: updatedAt => (
        <span className="block text-[12px] text-slate-600 whitespace-nowrap truncate">
          {updatedAt
            ? moment(updatedAt).calendar(null, {
                sameDay: '[Today] h:mm A',
                lastDay: '[Yesterday] h:mm A',
                lastWeek: 'D MMM YYYY',
                sameElse: 'D MMM YYYY'
              })
            : '—'}
        </span>
      )
    },
    {
      key: 'actions',
      dataIndex: 'id',
      title: 'Actions',
      sortable: false,
      align: 'center',
      fixed: 'right',
      alwaysVisible: true,
      width: 102,
      render: (_: any, record: Ticket) => (
        <Stack direction="row" spacing={0.25} justifyContent="center" alignItems="center">
          {isSpamTicket(record) && (
            <PopConfirm
              title="Unspam Ticket"
              description={`Remove the Spam flag from ticket #${record.ticket_number}?`}
              okText="Unspam"
              cancelText="Cancel"
              placement="top"
              onConfirm={() => unspamTicket(Number(record.id))}
            >
              <IconButton
                size="sm"
                variant="plain"
                color="success"
                title="Unspam ticket"
                sx={{ '--IconButton-size': '26px', minHeight: 26, minWidth: 26 }}
                onClick={e => e.stopPropagation()}
              >
                <ShieldCheck size={14} />
              </IconButton>
            </PopConfirm>
          )}
          <IconButton
            size="sm"
            variant="plain"
            color="primary"
            title="Edit ticket"
            sx={{ '--IconButton-size': '26px', minHeight: 26, minWidth: 26 }}
            onClick={e => {
              e.stopPropagation();
              setSelected(record);
              setOpen(true);
            }}
          >
            <Edit size={14} />
          </IconButton>

          {isAdmin && (
            <PopConfirm
              title="Move to Deleted Tickets"
              description={`Move ticket "${record.subject}" to Deleted Tickets? You can restore it or permanently delete it later.`}
              okText="Move to Trash"
              cancelText="Cancel"
              placement="top"
              onConfirm={() => handleDeleteTicket(record)}
            >
              <IconButton
                size="sm"
                variant="plain"
                color="danger"
                title="Move to Deleted Tickets"
                sx={{ '--IconButton-size': '26px', minHeight: 26, minWidth: 26 }}
                onClick={e => e.stopPropagation()}
              >
                <Trash2 size={14} />
              </IconButton>
            </PopConfirm>
          )}
        </Stack>
      )
    }
  ];

  // Mobile card view
  const MobileTicketCard: React.FC<{ ticket: Ticket }> = ({ ticket }) => {
    const isUnseen = isNewTicket(ticket.id);
    const isNewReply = hasReplyIndication(ticket);
    const customerName = ticket.customers?.first_name
      ? `${ticket.customers.first_name} ${ticket.customers.last_name || ''}`.trim()
      : ticket.customer_name || '—';
    const agentName = ticket.agents_user?.first_name
      ? `${ticket.agents_user.first_name} ${ticket.agents_user.last_name || ''}`.trim()
      : '';
    const supportLevelLabel = supportLevelOptions.find(opt => opt.id == ticket.support_level_id)?.lavel_name || '';

    return (
      <div
        className={`rounded-xl border p-3.5 shadow-xs hover:shadow-md transition-all cursor-pointer ${
          isSpamTicket(ticket)
            ? 'bg-rose-50/90 border-rose-200 border-l-[3.5px] border-l-rose-600'
            : isNewReply
              ? 'bg-amber-50/85 border-amber-200 border-l-[3.5px] border-l-amber-500'
              : isUnseen
                ? 'bg-blue-50/85 border-blue-200 border-l-[3.5px] border-l-blue-600'
                : 'bg-white border-slate-200/80'
        }`}
        onClick={() => {
          markTicketAsSeen(ticket.id);
          navigate(`/tickets/${ticket.id}`);
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusColor(ticket.status)}`}>
              {formatTableTicketStatus(ticket.status)}
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100">
              #{ticket.ticket_number}
            </span>
            {isUnseen && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-600 text-white">
                NEW
              </span>
            )}
            {isSpamTicket(ticket) && (
              <span
                title="This email was fetched from the Spam folder"
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 text-rose-700 border border-rose-300/80"
              >
                <ShieldAlert className="h-2.5 w-2.5" strokeWidth={2.4} />
                SPAM
              </span>
            )}
            {isNewReply && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500 text-white">
                <MessageSquare className="h-2.5 w-2.5" strokeWidth={2.3} />
                NEW REPLY
              </span>
            )}
            {supportLevelLabel && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700">
                {supportLevelLabel}
              </span>
            )}
          </div>

          <div className="flex items-center gap-0.5 shrink-0 -mr-1 -mt-1">
            {isSpamTicket(ticket) && (
              <PopConfirm
                title="Unspam Ticket"
                description={`Remove the Spam flag from ticket #${ticket.ticket_number}?`}
                okText="Unspam"
                cancelText="Cancel"
                placement="top"
                onConfirm={(e?: any) => {
                  e?.stopPropagation?.();
                  unspamTicket(Number(ticket.id));
                }}
              >
                <IconButton
                  size="sm"
                  variant="plain"
                  color="success"
                  onClick={e => e.stopPropagation()}
                  aria-label="Unspam ticket"
                  title="Unspam ticket"
                >
                  <ShieldCheck size={15} />
                </IconButton>
              </PopConfirm>
            )}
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
              <Edit size={15} />
            </IconButton>

            {isAdmin && (
              <PopConfirm
                title="Move to Deleted Tickets"
                description={`Move ticket "${ticket.subject}" to Deleted Tickets? You can restore it or delete it permanently later.`}
                okText="Move to Trash"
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
                  aria-label="Move to Deleted Tickets"
                >
                  <Trash2 size={15} />
                </IconButton>
              </PopConfirm>
            )}
          </div>
        </div>

        <h3 className="mt-2 text-sm font-semibold text-slate-900 leading-snug line-clamp-2 break-words">
          {ticket.subject}
        </h3>

        <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-slate-600 min-w-0">
            <User size={13} className="text-slate-400 shrink-0" />
            <span className="truncate capitalize" title={customerName}>
              {customerName}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-600 min-w-0">
            <UserCheck size={13} className="text-slate-400 shrink-0" />
            <span
              className={`truncate ${agentName ? 'text-slate-700' : 'text-slate-400 italic'}`}
              title={agentName || 'Unassigned'}
            >
              {agentName || 'Unassigned'}
            </span>
          </div>
        </div>

        <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            {ticket.sla_priority?.priority && (
              <span
                className={`px-2 py-0.5 rounded font-semibold text-[11px] ${getPriorityBadgeClass(ticket.sla_priority.priority)}`}
              >
                {ticket.sla_priority.priority}
              </span>
            )}
            {ticket.sla_status && (
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getSLAStatusColor(ticket.sla_status)}`}>
                SLA: {ticket.sla_status}
              </span>
            )}
          </div>
          {ticket.created_at && (
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 shrink-0">
              <Calendar size={11} />
              {moment(ticket.created_at).calendar(null, {
                sameDay: '[Today] h:mm A',
                lastDay: '[Yesterday] h:mm A',
                lastWeek: 'D MMM',
                sameElse: 'D MMM YYYY'
              })}
            </span>
          )}
        </div>
      </div>
    );
  };

  const MobilePaginationControls = () => {
    const total = pagination?.total_count || 0;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const current = pagination?.current_page || currentPage;

    return (
      <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 mt-3 shadow-xs">
        <div className="flex items-center gap-2">
          <Select
            size="sm"
            value={pageSize}
            onChange={(_, val) => {
              if (val) {
                const newSize = Number(val);
                setPageSize(newSize);
                setCurrentPage(1);
                setSearchParams({ page: '1', size: String(newSize) });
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
            Page <strong>{current}</strong> / <strong>{totalPages}</strong>
          </span>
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

  const formatDateDisplay = () => {
    if (!dateRange[0] && !dateRange[1]) return null;
    if (datePresetKey !== 'all') {
      const preset = DATE_PRESETS.find(p => p.key === datePresetKey);
      if (preset) return preset.label;
    }
    const start = dateRange[0]?.format('DD/MM/YYYY');
    const end = dateRange[1]?.format('DD/MM/YYYY');
    if (start && end) return `${start} - ${end}`;
    if (start) return `From ${start}`;
    return null;
  };

  const moreFiltersCount =
    (slaStatusFilters.length > 0 ? 1 : 0) +
    (supportLevelFilters.length > 0 ? 1 : 0) +
    (dateRange[0] || dateRange[1] ? 1 : 0) +
    (isReOpened ? 1 : 0) +
    (spamFilter !== 'all' ? 1 : 0);

  const activeMobileFilterCount =
    (statusFilters.length > 0 ? 1 : 0) +
    (priorityFilters.length > 0 ? 1 : 0) +
    (agentFilter ? 1 : 0) +
    (customerFilter ? 1 : 0) +
    (assignedToMode !== 'all' ? 1 : 0) +
    moreFiltersCount;

  const hasAnyActiveFilter = Boolean(search.trim()) || activeMobileFilterCount > 0;

  const assignedToLabel =
    assignedToMode === 'me'
      ? 'Assigned to Me'
      : assignedToMode === 'unassigned'
        ? 'Unassigned'
        : assignedToMode === 'assigned'
          ? 'Assigned Only'
          : 'Assigned To';

  const hasSpamLegend = tickets.some((t: Ticket) => isSpamTicket(t));
  const hasUnseenLegend =
    tickets.some((t: Ticket) => isNewTicket(t.id) || hasReplyIndication(t)) || hasSpamLegend;

  const renderTicketToolbar = (ctx: CustomTableToolbarContext<Ticket>) => (
    <div className="px-3.5 py-2.5 border-b border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-2.5 rounded-t-2xl">
      {/* Left: Selection bulk action or unseen legend */}
      <div className="flex items-center flex-wrap gap-3 min-w-0">
        {ctx.numSelected > 0 ? (
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
              {ctx.numSelected} selected
            </span>
            {ctx.onDelete && (
              <PopConfirm
                title="Move Selected to Deleted Tickets"
                description={`Move ${ctx.numSelected} selected ticket(s) to Deleted Tickets? You can restore them or delete them permanently later.`}
                okText="Move to Trash"
                cancelText="Cancel"
                placement="top"
                onConfirm={() => ctx.onDelete?.()}
              >
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors shadow-xs"
                >
                  <Trash2 size={13} />
                  Move to Trash
                </button>
              </PopConfirm>
            )}
          </div>
        ) : hasUnseenLegend ? (
          <div className="flex items-center gap-3 flex-wrap text-xs text-slate-600">
            {tickets.some((t: Ticket) => isNewTicket(t.id)) && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-blue-100 border border-blue-400" />
                <span className="font-medium text-blue-800">New ticket</span>
              </span>
            )}
            {tickets.some((t: Ticket) => hasReplyIndication(t)) && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-100 border border-amber-400" />
                <span className="font-medium text-amber-800">New comment / reply</span>
              </span>
            )}
            {hasSpamLegend && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-rose-100 border border-rose-400" />
                <span className="font-medium text-rose-700">From Spam folder</span>
              </span>
            )}
          </div>
        ) : (
          <div className="text-xs font-medium text-slate-500">
            {pagination?.total_count !== undefined && (
              <span>
                Showing <strong className="text-slate-800">{tickets.length}</strong> of{' '}
                <strong className="text-slate-800">{pagination.total_count}</strong> tickets
              </span>
            )}
          </div>
        )}
      </div>

      {/* Right: View Selector + Density + Hide Columns + Export + Settings */}
      <div className="flex items-center flex-wrap gap-2 ml-auto">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-600">View</span>
          <div className="relative">
            <select
              value={tableDensity}
              onChange={e => setTableDensity(e.target.value as TableDensity)}
              aria-label="Table view density"
              className="h-9 pl-3 pr-8 rounded-[10px] border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 cursor-pointer appearance-none"
            >
              <option value="default">Default View</option>
              <option value="compact">Compact View</option>
              <option value="comfortable">Comfortable View</option>
            </select>
            <ChevronDown
              size={14}
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500"
            />
          </div>
        </div>

        {/* Density Segmented Toggle */}
        <div className="inline-flex items-center h-9 rounded-[10px] border border-slate-200 bg-slate-50 p-0.5">
          <button
            type="button"
            onClick={() => setTableDensity('default')}
            title="Default row spacing"
            className={`h-8 w-8 rounded-lg inline-flex items-center justify-center transition-colors ${
              tableDensity !== 'compact'
                ? 'bg-white text-indigo-600 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <LayoutList size={15} />
          </button>
          <button
            type="button"
            onClick={() => setTableDensity('compact')}
            title="Compact row spacing"
            className={`h-8 w-8 rounded-lg inline-flex items-center justify-center transition-colors ${
              tableDensity === 'compact'
                ? 'bg-white text-indigo-600 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <AlignJustify size={15} />
          </button>
        </div>

        {/* Column Visibility Toggle */}
        <button
          type="button"
          onClick={e => setColumnsMenuAnchor(e.currentTarget)}
          title="Show / hide columns"
          className="h-9 w-9 rounded-[10px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 inline-flex items-center justify-center transition-colors"
        >
          <EyeOff size={15} />
        </button>

        {/* Export CSV */}
        <button
          type="button"
          onClick={handleExportCsv}
          title="Export current view to CSV"
          className="h-9 w-9 rounded-[10px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 inline-flex items-center justify-center transition-colors"
        >
          <Download size={15} />
        </button>

        {/* Settings */}
        <button
          type="button"
          onClick={e => setSettingsMenuAnchor(e.currentTarget)}
          title="Table settings"
          className="h-9 w-9 rounded-[10px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 inline-flex items-center justify-center transition-colors"
        >
          <Settings size={15} />
        </button>

        {/* Column Visibility Popover */}
        <Popover
          open={Boolean(columnsMenuAnchor)}
          anchorEl={columnsMenuAnchor}
          onClose={() => setColumnsMenuAnchor(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{
            paper: {
              sx: {
                mt: 0.75,
                minWidth: 220,
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 14px 32px -8px rgba(15, 23, 42, 0.16)'
              }
            }
          }}
        >
          <div className="py-1.5">
            <div className="px-3 py-1.5 border-b border-slate-100 flex items-center justify-between mb-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Visible Columns
              </span>
              <button
                type="button"
                onClick={() => ctx.setVisibleColumns(ctx.columns.map(c => c.key))}
                className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Show All
              </button>
            </div>
            {ctx.columns.map(col => {
              const checked = ctx.visibleColumns.includes(col.key);
              const isLocked = col.alwaysVisible || col.key === 'actions' || col.key === 'ticket_number';
              return (
                <button
                  key={col.key}
                  type="button"
                  disabled={isLocked}
                  title={isLocked ? 'Always visible' : undefined}
                  onClick={() => !isLocked && ctx.onVisibilityChange(col.key, !checked)}
                  className={`w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left text-[13px] transition-colors ${
                    isLocked ? 'opacity-60 cursor-not-allowed text-slate-600' : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Checkbox
                      checked={checked || isLocked}
                      disabled={isLocked}
                      size="small"
                      sx={{ p: 0.25, color: '#94a3b8', '&.Mui-checked': { color: '#4f46e5' } }}
                      tabIndex={-1}
                      disableRipple
                    />
                    <span className="truncate">{col.title}</span>
                  </span>
                  {isLocked && (
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 shrink-0">
                      Pinned
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </Popover>

        {/* Table Settings Popover */}
        <Popover
          open={Boolean(settingsMenuAnchor)}
          anchorEl={settingsMenuAnchor}
          onClose={() => setSettingsMenuAnchor(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{
            paper: {
              sx: {
                mt: 0.75,
                width: 240,
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 14px 32px -8px rgba(15, 23, 42, 0.16)'
              }
            }
          }}
        >
          <div className="p-3 space-y-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Row Density
              </p>
              <div className="grid grid-cols-3 gap-1">
                {(['compact', 'default', 'comfortable'] as TableDensity[]).map(mode => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setTableDensity(mode)}
                    className={`py-1.5 rounded-lg text-[11px] font-semibold capitalize border transition-colors ${
                      tableDensity === mode
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-300'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {mode === 'comfortable' ? 'Comfy' : mode}
                  </button>
                ))}
              </div>
            </div>
            <div className="pt-2 border-t border-slate-100 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => {
                  ctx.setVisibleColumns(ctx.columns.map(c => c.key));
                  setTableDensity('default');
                  setSettingsMenuAnchor(null);
                  toast.success('Table layout reset');
                }}
                className="w-full py-1.5 px-2.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Reset Table Layout
              </button>
              <button
                type="button"
                onClick={() => {
                  setSettingsMenuAnchor(null);
                  setShowPrintModal(true);
                }}
                className="w-full py-1.5 px-2.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Printer size={13} />
                Print Filtered Tickets
              </button>
            </div>
          </div>
        </Popover>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Top Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Ticket Management</h1>
            <span
              title={isLiveConnected ? 'Real-time updates active' : 'Auto-sync polling active'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                isLiveConnected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${isLiveConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}
              />
              {isLiveConnected ? 'Live' : 'Auto-Sync'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowPrintModal(true)}
            className="sm:hidden p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shrink-0"
            title="Print tickets"
          >
            <Printer size={17} />
          </button>
        </div>

        <div className="flex items-center flex-nowrap sm:flex-wrap gap-1.5 sm:gap-2.5 justify-between sm:justify-start lg:justify-end">
          {isAdmin && (
            <button
              type="button"
              onClick={handleToggleUnassignedQuick}
              className={`inline-flex items-center justify-center flex-auto sm:flex-initial gap-1 sm:gap-2 h-9 sm:h-10 px-2 sm:px-4 rounded-lg sm:rounded-xl text-[11px] sm:text-sm font-semibold text-white transition-all shadow-sm cursor-pointer whitespace-nowrap ${
                assignedToMode === 'unassigned'
                  ? 'bg-gradient-to-r from-[#4c1d95] to-[#5b21b6] ring-2 ring-purple-300'
                  : 'bg-gradient-to-r from-[#5b21b6] to-[#6d28d9] hover:from-[#4c1d95] hover:to-[#5b21b6]'
              }`}
            >
              <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" strokeWidth={2.1} />
              <span className="sm:hidden">
                Unassigned{typeof unassignedCount === 'number' ? ` (${unassignedCount})` : ''}
              </span>
              <span className="hidden sm:inline">
                Unassigned Tickets{typeof unassignedCount === 'number' ? ` (${unassignedCount})` : ''}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate('/tickets/unsolved')}
            className="inline-flex items-center justify-center flex-auto sm:flex-initial gap-1 sm:gap-2 h-9 sm:h-10 px-2 sm:px-4 rounded-lg sm:rounded-xl text-[11px] sm:text-sm font-semibold text-white bg-gradient-to-r from-[#ea580c] to-[#f97316] hover:from-[#c2410c] hover:to-[#ea580c] transition-all shadow-sm cursor-pointer whitespace-nowrap"
          >
            <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" strokeWidth={2.1} />
            <span className="sm:hidden">
              Unsolved{typeof unsolvedCount === 'number' ? ` (${unsolvedCount})` : ''}
            </span>
            <span className="hidden sm:inline">
              Unsolved Tickets{typeof unsolvedCount === 'number' ? ` (${unsolvedCount})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelected(null);
              setOpen(true);
            }}
            className="inline-flex items-center justify-center flex-auto sm:flex-initial gap-1 sm:gap-1.5 h-9 sm:h-10 px-2 sm:px-4 rounded-lg sm:rounded-xl text-[11px] sm:text-sm font-semibold text-white bg-gradient-to-r from-[#2563eb] to-[#1d4ed8] hover:from-[#1d4ed8] hover:to-[#1e40af] transition-all shadow-sm cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" strokeWidth={2.3} />
            <span>Add Ticket</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPrintModal(true)}
            title="Print tickets"
            aria-label="Print tickets"
            className="hidden sm:inline-flex items-center justify-center h-10 w-10 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-indigo-700 hover:border-indigo-200 transition-colors shrink-0 shadow-xs"
          >
            <Printer size={18} strokeWidth={2.1} />
          </button>
        </div>
      </div>

      {/* Filter Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] p-3.5 sm:p-4 space-y-3">
        {/* Phone Compact Search + Filter Toggle + Quick Status Pills */}
        <div className="sm:hidden space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search Tickets..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="h-[38px] w-full pl-9 pr-8 rounded-[10px] border border-slate-200 bg-white text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X size={14} />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowMobileFilters(prev => !prev)}
              className={`inline-flex items-center gap-1.5 h-[38px] px-3 rounded-[10px] border text-xs font-semibold shrink-0 transition-colors ${
                showMobileFilters || activeMobileFilterCount > 0
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal size={14} />
              <span>Filters</span>
              {activeMobileFilterCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                  {activeMobileFilterCount}
                </span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {[
              { label: 'All', value: 'all' },
              { label: 'Open', value: 'Open' },
              { label: 'In Progress', value: 'In Progress' },
              { label: 'SLA Breached', value: 'SLA Breached' }
            ].map(tab => {
              const active =
                tab.value === 'all'
                  ? statusFilters.length === 0 && assignedToMode === 'all' && spamFilter === 'all'
                  : statusFilters.length === 1 && statusFilters[0] === tab.value && assignedToMode !== 'me';
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => {
                    if (tab.value === 'all') {
                      setStatusFilters([]);
                      setAssignedToMode('all');
                      setSpamFilter('all');
                    } else {
                      setStatusFilters([tab.value]);
                    }
                    setIsReOpened('');
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border transition-colors shrink-0 ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setSpamFilter(prev => (prev === 'Y' ? 'all' : 'Y'))}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border transition-colors shrink-0 inline-flex items-center gap-1 ${
                spamFilter === 'Y'
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-rose-50/70 text-rose-700 border-rose-200 hover:bg-rose-100'
              }`}
            >
              <ShieldAlert size={11} />
              Spam
            </button>
            <button
              type="button"
              onClick={handleToggleAssignedToMe}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border transition-colors shrink-0 ${
                showOwn
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Assigned to Me
            </button>
          </div>
        </div>

        {/* Row 1: Primary Filter Controls */}
        <div
          className={`${
            showMobileFilters ? 'flex' : 'hidden sm:flex'
          } flex-wrap lg:flex-nowrap items-center gap-2 lg:gap-1.5 pt-2.5 sm:pt-0 border-t border-slate-100 sm:border-t-0`}
        >
          {/* 1. Search Tickets */}
          <div className="hidden sm:block relative min-w-[130px] lg:min-w-0 w-full sm:w-auto sm:flex-[1.15]">
            <input
              type="text"
              placeholder="Search Tickets..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="h-[40px] w-full px-3 pr-7 rounded-[10px] border border-slate-200 bg-white text-[13px] font-sans font-normal text-slate-700 placeholder:font-sans placeholder:font-normal placeholder:text-slate-700 hover:border-slate-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear ticket search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* 2. Agent / Email */}
          <div className="min-w-[135px] lg:min-w-0 w-[calc(50%-4px)] sm:w-auto sm:flex-1">
            <AgentFilter
              agentFilter={assignedToMode === 'me' || assignedToMode === 'unassigned'}
              resetKey={agentResetKey}
              onChange={(id, label) => {
                setAgentFilter(id ? String(id) : '');
                setAgentFilterLabel(label || '');
                if (id) {
                  setAssignedToMode('all');
                }
              }}
            />
          </div>

          {/* 3. All Status (Multi-Select) */}
          <div className="min-w-[104px] lg:min-w-0 w-[calc(50%-4px)] sm:w-auto sm:flex-[0.85]">
            <MultiSelectDropdown
              placeholder="All Status"
              selectedLabelPrefix="Status"
              options={statusOptions}
              selected={statusFilters}
              onChange={next => {
                setStatusFilters(next);
                if (next.includes('Un Assigned') && assignedToMode === 'me') {
                  setAssignedToMode('all');
                }
              }}
            />
          </div>

          {/* 4. All Priorities (Multi-Select) */}
          <div className="min-w-[110px] lg:min-w-0 w-[calc(50%-4px)] sm:w-auto sm:flex-[0.9]">
            <MultiSelectDropdown
              placeholder="All Priorities"
              selectedLabelPrefix="Priority"
              options={priorityOptions}
              selected={priorityFilters}
              onChange={setPriorityFilters}
            />
          </div>

          {/* 5. Customer / Email */}
          <div className="min-w-[140px] lg:min-w-0 w-[calc(50%-4px)] sm:w-auto sm:flex-[1.05]">
            <Autocomplete<PersonFilterOption, false, false, false>
              options={customers}
              loading={isCustomersLoading}
              loadingText="Loading customers..."
              noOptionsText="No customers found"
              className="w-full ticket-filter-autocomplete"
              value={customerFilter}
              slots={{ popper: WideFilterPopper }}
              slotProps={{
                paper: { className: 'ticket-filter-paper', elevation: 0 },
                listbox: { className: 'ticket-filter-listbox' }
              }}
              getOptionLabel={option => option?.label || ''}
              filterOptions={filterCustomerOptions}
              renderOption={(props, option, state) => renderPersonFilterOption(props, option, state, 'customer')}
              isOptionEqualToValue={(opt, val) => opt.value === val.value}
              onChange={(_, newValue) => setCustomerFilter(newValue)}
              onInputChange={(_, inputValue, reason) => {
                if (reason === 'input' || reason === 'clear') {
                  setSearchCustomer(inputValue);
                }
              }}
              sx={{
                '& .MuiOutlinedInput-root': {
                  height: '40px',
                  borderRadius: '10px',
                  fontSize: '13px',
                  fontFamily: 'inherit',
                  backgroundColor: 'transparent',
                  paddingTop: '0px !important',
                  paddingBottom: '0px !important',
                  paddingLeft: '8px !important',
                  paddingRight: customerFilter ? '52px !important' : '28px !important',
                  '& fieldset': {
                    borderColor: '#e2e8f0'
                  },
                  '&:hover fieldset': {
                    borderColor: '#cbd5e1'
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: '#6366f1',
                    borderWidth: '1.5px'
                  }
                },
                '& .MuiOutlinedInput-input': {
                  padding: '0 2px !important',
                  fontSize: '13px',
                  fontFamily: 'inherit',
                  color: '#334155',
                  '&::placeholder': {
                    fontFamily: 'inherit',
                    color: '#334155',
                    opacity: 1
                  }
                }
              }}
              renderInput={params => <TextField {...params} placeholder="Customer / Email" size="small" />}
            />
          </div>

          {/* 6. Assigned To Dropdown */}
          <div className="min-w-[112px] lg:min-w-0 w-[calc(50%-4px)] sm:w-auto sm:flex-[0.9]">
            <button
              type="button"
              onClick={e => setAssignedMenuAnchor(e.currentTarget)}
              className={`h-[40px] w-full px-2.5 rounded-[10px] border bg-white text-[13px] flex items-center justify-between gap-1.5 transition-colors ${
                Boolean(assignedMenuAnchor)
                  ? 'border-indigo-500 ring-2 ring-indigo-500/15'
                  : assignedToMode !== 'all'
                    ? 'border-indigo-300 bg-indigo-50/40 text-indigo-800'
                    : 'border-slate-200 hover:border-slate-300 text-slate-700'
              }`}
            >
              <span className={`truncate ${assignedToMode !== 'all' ? 'font-semibold' : 'font-normal text-slate-700'}`}>
                {assignedToLabel}
              </span>
              <ChevronDown
                size={15}
                className={`shrink-0 text-slate-500 transition-transform duration-150 ${
                  Boolean(assignedMenuAnchor) ? 'rotate-180' : ''
                }`}
              />
            </button>
            <Popover
              open={Boolean(assignedMenuAnchor)}
              anchorEl={assignedMenuAnchor}
              onClose={() => setAssignedMenuAnchor(null)}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
              transformOrigin={{ vertical: 'top', horizontal: 'left' }}
              slotProps={{
                paper: {
                  sx: {
                    mt: 0.75,
                    minWidth: 200,
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 14px 32px -8px rgba(15, 23, 42, 0.16)'
                  }
                }
              }}
            >
              <div className="py-1.5">
                {[
                  { key: 'all' as AssignedToMode, label: 'All Tickets' },
                  { key: 'me' as AssignedToMode, label: 'Assigned to Me' },
                  ...(isAdmin ? [{ key: 'unassigned' as AssignedToMode, label: 'Unassigned' }] : []),
                  { key: 'assigned' as AssignedToMode, label: 'Assigned Only' }
                ].map(opt => {
                  const active = assignedToMode === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        if (opt.key === 'me' && !currentUserId && !state?.assigned_agent_id) {
                          toast.error('User profile is still loading. Please try again.');
                          return;
                        }
                        setAssignedToMode(opt.key);
                        if (opt.key !== 'all') {
                          setAgentFilter('');
                          setAgentFilterLabel('');
                          setAgentResetKey(k => k + 1);
                        }
                        setAssignedMenuAnchor(null);
                      }}
                      className={`w-full px-3 py-2 text-left text-[13px] flex items-center justify-between gap-2 transition-colors ${
                        active ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active && <Check size={14} className="text-indigo-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </Popover>
          </div>

          {/* 7. More Filters Button */}
          <div className="relative shrink-0 w-[calc(50%-4px)] sm:w-auto">
            <button
              type="button"
              onClick={e => setMoreFiltersAnchor(e.currentTarget)}
              className={`relative h-[40px] w-full sm:w-auto px-2.5 rounded-[10px] border text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                moreFiltersCount > 0 || Boolean(moreFiltersAnchor)
                  ? 'bg-indigo-50 border-indigo-300 text-indigo-700 hover:bg-indigo-100/80'
                  : 'bg-indigo-50/70 border-indigo-200/90 text-indigo-700 hover:bg-indigo-100/70'
              }`}
            >
              <Filter size={15} strokeWidth={2.2} />
              <span>More Filters</span>
              <ChevronDown
                size={14}
                className={`transition-transform duration-150 ${Boolean(moreFiltersAnchor) ? 'rotate-180' : ''}`}
              />
              {moreFiltersCount > 0 && (
                <span className="absolute -top-2 -right-2 min-w-[20px] h-[20px] px-1 rounded-full bg-rose-500 text-white text-[11px] font-bold flex items-center justify-center shadow-sm ring-2 ring-white tabular-nums">
                  {moreFiltersCount}
                </span>
              )}
            </button>

            <Popover
              open={Boolean(moreFiltersAnchor)}
              anchorEl={moreFiltersAnchor}
              onClose={() => setMoreFiltersAnchor(null)}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              slotProps={{
                paper: {
                  sx: {
                    mt: 1,
                    width: 340,
                    maxWidth: 'calc(100vw - 24px)',
                    borderRadius: '14px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 20px 40px -12px rgba(15, 23, 42, 0.2), 0 6px 14px -6px rgba(15, 23, 42, 0.08)'
                  }
                }
              }}
            >
              <div className="p-4 space-y-4">
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                  <h3 className="text-sm font-bold text-slate-900">More Filters</h3>
                  <button
                    type="button"
                    onClick={() => setMoreFiltersAnchor(null)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                    aria-label="Close more filters"
                  >
                    <X size={15} />
                  </button>
                </div>

                {/* SLA Status */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">SLA Status</span>
                    {slaStatusFilters.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSlaStatusFilters([])}
                        className="text-[11px] font-semibold text-indigo-600 hover:underline"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SLA_STATUS_OPTIONS.map(opt => {
                      const active = slaStatusFilters.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setSlaStatusFilters(prev =>
                              prev.includes(opt) ? prev.filter(s => s !== opt) : [...prev, opt]
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                            active
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Support Level */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">Support Level</span>
                    {supportLevelFilters.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSupportLevelFilters([])}
                        className="text-[11px] font-semibold text-indigo-600 hover:underline"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {supportLevelSelectOptions.map(opt => {
                      const active = supportLevelFilters.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            setSupportLevelFilters(prev =>
                              prev.includes(opt.value)
                                ? prev.filter(v => v !== opt.value)
                                : [...prev, opt.value]
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                            active
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Date Range Presets */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Calendar size={13} className="text-slate-400" />
                    Date Range
                  </label>
                  <select
                    value={datePresetKey}
                    onChange={e => {
                      const key = e.target.value;
                      setDatePresetKey(key);
                      const preset = DATE_PRESETS.find(p => p.key === key);
                      setDateRange(preset ? preset.getRange() : [null, null]);
                    }}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                  >
                    {DATE_PRESETS.map(p => (
                      <option key={p.key} value={p.key}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Reopened Only */}
                <label className="flex items-center gap-2 cursor-pointer select-none pt-0.5">
                  <Checkbox
                    checked={Boolean(isReOpened)}
                    onChange={e => setIsReOpened(e.target.checked ? 'ReOpened' : '')}
                    size="small"
                    sx={{ p: 0.25, color: '#94a3b8', '&.Mui-checked': { color: '#4f46e5' } }}
                  />
                  <span className="text-xs font-medium text-slate-700">Reopened tickets only</span>
                </label>

                {/* Spam Filter */}
                <div className="space-y-1.5 pt-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5">
                      <ShieldAlert size={13} className="text-rose-600" />
                      Spam Filter
                    </span>
                    {spamFilter !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setSpamFilter('all')}
                        className="text-[11px] font-semibold text-indigo-600 hover:underline"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([
                      { key: 'all', label: 'All' },
                      { key: 'Y', label: 'Spam Only' },
                      { key: 'N', label: 'Non-Spam' }
                    ] as const).map(opt => {
                      const active = spamFilter === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setSpamFilter(opt.key)}
                          className={`py-1.5 px-2 rounded-lg text-xs font-medium border transition-colors ${
                            active
                              ? opt.key === 'Y'
                                ? 'bg-rose-600 text-white border-rose-600'
                                : 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Footer */}
                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleResetMoreFilters}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 px-2 py-1"
                  >
                    Reset More
                  </button>
                  <button
                    type="button"
                    onClick={() => setMoreFiltersAnchor(null)}
                    className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors"
                  >
                    Done
                  </button>
                </div>
              </div>
            </Popover>
          </div>

          {/* 8. Reset Button */}
          <button
            type="button"
            onClick={handleResetAllFilters}
            className="shrink-0 h-[40px] px-2 rounded-[10px] inline-flex items-center gap-1 text-[12.5px] font-semibold text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer"
            title="Reset all filters"
          >
            <RotateCcw size={15} strokeWidth={2.2} />
            <span>Reset</span>
          </button>
        </div>

        {/* Row 2: Active Filter Chips + Clear All */}
        {hasAnyActiveFilter && (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {search && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <span className="text-slate-600 font-medium">Search:</span>
                <span className="text-indigo-700 font-semibold">{search}</span>
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="text-slate-400 hover:text-slate-700 ml-0.5"
                  aria-label="Remove search filter"
                >
                  <X size={12} strokeWidth={2.5} />
                </button>
              </span>
            )}

            {agentFilter && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <span className="text-slate-600 font-medium">Agent:</span>
                <span className="text-indigo-700 font-semibold">{agentFilterLabel || `#${agentFilter}`}</span>
                <button
                  type="button"
                  onClick={() => {
                    setAgentFilter('');
                    setAgentFilterLabel('');
                    setAgentResetKey(k => k + 1);
                  }}
                  className="text-slate-400 hover:text-slate-700 ml-0.5"
                  aria-label="Remove agent filter"
                >
                  <X size={12} strokeWidth={2.5} />
                </button>
              </span>
            )}

            {statusFilters.length > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <span className="text-slate-600 font-medium">Status:</span>
                <span className="text-indigo-700 font-semibold">{statusFilters.join(', ')}</span>
                <button
                  type="button"
                  onClick={() => setStatusFilters([])}
                  className="text-slate-400 hover:text-slate-700 ml-0.5"
                  aria-label="Remove status filter"
                >
                  <X size={12} strokeWidth={2.5} />
                </button>
              </span>
            )}

            {priorityFilters.length > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <span className="text-slate-600 font-medium">Priority:</span>
                <span className="text-indigo-700 font-semibold">{priorityFilters.join(', ')}</span>
                <button
                  type="button"
                  onClick={() => setPriorityFilters([])}
                  className="text-slate-400 hover:text-slate-700 ml-0.5"
                  aria-label="Remove priority filter"
                >
                  <X size={12} strokeWidth={2.5} />
                </button>
              </span>
            )}

            {customerFilter && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <span className="text-slate-600 font-medium">Customer:</span>
                <span className="text-indigo-700 font-semibold">{customerFilter.label}</span>
                <button
                  type="button"
                  onClick={() => setCustomerFilter(null)}
                  className="text-slate-400 hover:text-slate-700 ml-0.5"
                  aria-label="Remove customer filter"
                >
                  <X size={12} strokeWidth={2.5} />
                </button>
              </span>
            )}

            {assignedToMode !== 'all' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <span className="text-slate-600 font-medium">Assigned To:</span>
                <span className="text-indigo-700 font-semibold">
                  {assignedToMode === 'me' ? 'Me' : assignedToMode === 'unassigned' ? 'Unassigned' : 'Assigned Only'}
                </span>
                <button
                  type="button"
                  onClick={() => setAssignedToMode('all')}
                  className="text-slate-400 hover:text-slate-700 ml-0.5"
                  aria-label="Remove assigned to filter"
                >
                  <X size={12} strokeWidth={2.5} />
                </button>
              </span>
            )}

            {slaStatusFilters.length > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <span className="text-slate-600 font-medium">SLA Status:</span>
                <span className="text-indigo-700 font-semibold">{slaStatusFilters.join(', ')}</span>
                <button
                  type="button"
                  onClick={() => setSlaStatusFilters([])}
                  className="text-slate-400 hover:text-slate-700 ml-0.5"
                  aria-label="Remove SLA status filter"
                >
                  <X size={12} strokeWidth={2.5} />
                </button>
              </span>
            )}

            {supportLevelFilters.length > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <span className="text-slate-600 font-medium">Level:</span>
                <span className="text-indigo-700 font-semibold">
                  {supportLevelFilters
                    .map(id => supportLevelOptions.find(opt => opt.id === id)?.lavel_name || id)
                    .join(', ')}
                </span>
                <button
                  type="button"
                  onClick={() => setSupportLevelFilters([])}
                  className="text-slate-400 hover:text-slate-700 ml-0.5"
                  aria-label="Remove support level filter"
                >
                  <X size={12} strokeWidth={2.5} />
                </button>
              </span>
            )}

            {formatDateDisplay() && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <Calendar className="w-3 h-3 text-slate-400" />
                <span className="text-slate-600 font-medium">Date:</span>
                <span className="text-indigo-700 font-semibold">{formatDateDisplay()}</span>
                <button
                  type="button"
                  onClick={() => {
                    setDateRange([null, null]);
                    setDatePresetKey('all');
                  }}
                  className="text-slate-400 hover:text-slate-700 ml-0.5"
                  aria-label="Remove date filter"
                >
                  <X size={12} strokeWidth={2.5} />
                </button>
              </span>
            )}

            {isReOpened && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <span className="text-slate-600 font-medium">ReOpened:</span>
                <span className="text-indigo-700 font-semibold">Only</span>
                <button
                  type="button"
                  onClick={() => setIsReOpened('')}
                  className="text-slate-400 hover:text-slate-700 ml-0.5"
                  aria-label="Remove reopened filter"
                >
                  <X size={12} strokeWidth={2.5} />
                </button>
              </span>
            )}

            {spamFilter !== 'all' && (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs shadow-[0_1px_2px_rgba(15,23,42,0.03)] border ${
                  spamFilter === 'Y'
                    ? 'bg-rose-50 border-rose-200'
                    : 'bg-white border-slate-200'
                }`}
              >
                <ShieldAlert
                  className={`w-3 h-3 ${spamFilter === 'Y' ? 'text-rose-600' : 'text-slate-400'}`}
                />
                <span className={`${spamFilter === 'Y' ? 'text-rose-700' : 'text-slate-600'} font-medium`}>
                  Spam:
                </span>
                <span className={`${spamFilter === 'Y' ? 'text-rose-800' : 'text-indigo-700'} font-semibold`}>
                  {spamFilter === 'Y' ? 'Only' : 'Non-Spam'}
                </span>
                <button
                  type="button"
                  onClick={() => setSpamFilter('all')}
                  className={`${spamFilter === 'Y' ? 'text-rose-400 hover:text-rose-700' : 'text-slate-400 hover:text-slate-700'} ml-0.5`}
                  aria-label="Remove spam filter"
                >
                  <X size={12} strokeWidth={2.5} />
                </button>
              </span>
            )}

            <button
              type="button"
              onClick={handleResetAllFilters}
              className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 hover:underline px-1.5 py-1 ml-0.5 cursor-pointer"
            >
              Clear All
            </button>
          </div>
        )}
      </div>

      {/* Desktop Table Card */}
      <div className="hidden md:block">
        <CustomTable
          columns={columns}
          dataSource={tickets}
          rowKey="id"
          loading={isLoading}
          density={tableDensity}
          style={{
            borderRadius: '16px',
            borderColor: 'var(--joy-palette-divider, #e2e8f0)',
            overflow: 'hidden',
            boxShadow: '0 2px 12px -4px rgba(15, 23, 42, 0.05)'
          }}
          renderToolbar={renderTicketToolbar}
          toolbar={{
            onDelete: handleDeleteSelected
          }}
          onSortChange={(field, order) => {
            setSortBy(order ? field : '');
            setSortOrder(order || '');
            setCurrentPage(1);
          }}
          onRow={(record: Ticket) => {
            if (isSpamTicket(record)) {
              return { className: 'ticket-row-spam' };
            }
            if (hasReplyIndication(record)) {
              return { className: 'ticket-row-new-comment' };
            }
            if (isNewTicket(record.id)) {
              return { className: 'ticket-row-new' };
            }
            return {};
          }}
          rowSelection={
            isAdmin
              ? {
                  type: 'checkbox',
                  selectedRowKeys: selectedTicketKeys,
                  onChange: setSelectedTicketKeys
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

      {/* Mobile Cards */}
      <div className="block md:hidden space-y-3">
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="h-4 w-24 rounded skeleton-shimmer" />
                  <div className="h-5 w-16 rounded-full skeleton-shimmer-soft" />
                </div>
                <div className="h-4 w-5/6 rounded skeleton-shimmer" />
                <div className="h-3.5 w-2/3 rounded skeleton-shimmer-soft" />
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <div className="h-3 w-28 rounded skeleton-shimmer-soft" />
                  <div className="h-5 w-20 rounded-full skeleton-shimmer-soft" />
                </div>
              </div>
            ))}
          </div>
        ) : tickets.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 text-center py-12 px-4">
            <TicketIcon className="mx-auto h-10 w-10 text-slate-300" />
            <h3 className="mt-2 text-sm font-semibold text-slate-800">No tickets found</h3>
            <p className="mt-1 text-xs text-slate-500">
              {hasAnyActiveFilter
                ? 'Try adjusting your search or filter criteria.'
                : 'Get started by adding your first ticket.'}
            </p>
          </div>
        ) : (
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

      {/* Hover Preview Popover */}
      <Popper
        open={openPopover}
        anchorEl={anchorEl}
        sx={{ zIndex: 1500 }}
        placement="bottom-start"
        modifiers={[
          { name: 'offset', options: { offset: [0, 8] } },
          {
            name: 'flip',
            enabled: true,
            options: { fallbackPlacements: ['top-start', 'right-start', 'bottom-end', 'top-end'] }
          },
          {
            name: 'preventOverflow',
            enabled: true,
            options: { padding: 16, altAxis: true, tether: false }
          }
        ]}
      >
        <Box
          onMouseEnter={() => {
            if (hoverTimer.current) clearTimeout(hoverTimer.current);
          }}
          onMouseLeave={handleHoverHide}
          sx={{ borderRadius: '12px', zIndex: 1500 }}
        >
          <TicketPreviewPopover ticket={hoveredTicket} />
        </Box>
      </Popper>

      <TicketPrintTable
        customerFilter={customerFilter}
        showPrintModal={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        dateRange={dateRange}
        statusFilter={statusFilters.length > 0 ? statusFilters.join(',') : 'all'}
        agentFilter={effectiveAgentId}
        isReOpened={isReOpened}
      />

      <ManageTickets open={open} setOpen={setOpen} selected={selected} setSelected={setSelected} />
    </div>
  );
};

export default TicketManagement;
