import { Button, IconButton, Option, Select, Stack } from '@mui/joy';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Calendar,
  Eye,
  MessageSquare,
  Paperclip,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  User,
  X
} from 'lucide-react';
import moment from 'moment';
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import PopConfirm from 'components/PopConfirm';
import { useAuth } from 'context/AuthContext';
import {
  deletedTicketsFn,
  permanentlyDeleteTicketFn,
  restoreTicketFn
} from 'services/Ticket';
import CustomTable, { CustomTableColumn, CustomTableToolbarContext } from 'shared/CustomTable';
import { Ticket } from 'types';
import { formatTableTicketStatus, getZendeskStatusBadgeClass } from 'utils/formatTicketStatus';
import { isSpamTicket } from 'utils/ticketTags';

interface PermanentDeleteModalProps {
  open: boolean;
  tickets: Ticket[];
  loading: boolean;
  mode?: 'deleted' | 'suspended';
  onClose: () => void;
  onConfirm: () => void;
}

export const PermanentDeleteModal: React.FC<PermanentDeleteModalProps> = ({
  open,
  tickets,
  loading,
  mode = 'deleted',
  onClose,
  onConfirm
}) => {
  if (!open || tickets.length === 0) return null;

  const isBulk = tickets.length > 1;
  const single = tickets[0];
  const isSuspended = mode === 'suspended';
  const noun = isSuspended ? 'suspended' : 'deleted';
  const recoveryAction = isSuspended ? 'Recover' : 'Restore';

  return (
    <div
      className="fixed inset-0 z-[1400] flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
      onClick={() => !loading && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="perm-delete-title"
        className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-5 sm:p-6">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 id="perm-delete-title" className="text-base font-bold text-slate-900">
                {isBulk
                  ? `Delete ${tickets.length} tickets permanently?`
                  : `Delete #${single.ticket_number} permanently?`}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                {isBulk ? (
                  <>
                    You are about to permanently remove{' '}
                    <strong className="text-slate-900">
                      {tickets.length} {noun} tickets
                    </strong>.
                  </>
                ) : (
                  <>
                    You are about to permanently remove{' '}
                    <strong className="text-slate-900">&ldquo;{single.subject}&rdquo;</strong>.
                  </>
                )}{' '}
                All comments, attachments, uploaded files, history, and notifications will be erased
                forever. <strong className="text-rose-700">This action cannot be undone.</strong>
              </p>
              <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200/90 px-3 py-2 text-xs text-amber-800">
                Tip: If you only want to bring {isBulk ? 'these tickets' : 'this ticket'} back to the
                main queue, click <strong>Cancel</strong> and use <strong>{recoveryAction}</strong> instead.
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={onConfirm}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold shadow-sm disabled:opacity-60 transition-colors"
            >
              <Trash2 className="h-4 w-4" />
              {loading ? 'Deleting...' : 'Delete Permanently'}
            </button>
          </div>
        </div>
      </div>
    </div>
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

const DeletedTicketsPage = () => {
  const { hasSectionPermission, permissionsLoading } = useAuth();
  const canAccessDeletedTickets = hasSectionPermission('deleted-tickets');
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [spamFilter, setSpamFilter] = useState<'all' | 'Y' | 'N'>('all');
  const [sortBy, setSortBy] = useState<string>('deleted_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | ''>('desc');
  const [selectedKeys, setSelectedKeys] = useState<React.Key[]>([]);
  const [confirmDeleteTargets, setConfirmDeleteTargets] = useState<Ticket[]>([]);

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

  useEffect(() => {
    setCurrentPage(1);
  }, [search, spamFilter]);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['deleted-tickets', currentPage, pageSize, search, spamFilter, sortBy, sortOrder],
    queryFn: () =>
      deletedTicketsFn({
        page: currentPage,
        limit: pageSize,
        search: search || undefined,
        isSpam: spamFilter !== 'all' ? spamFilter : undefined,
        sort_by: sortBy || undefined,
        sort_order: sortOrder || undefined
      }),
    enabled: canAccessDeletedTickets && !permissionsLoading
  });

  const tickets: Ticket[] = data?.data || [];
  const pagination = data?.pagination;
  const totalCount = pagination?.total_count ?? tickets.length;

  const invalidateAllTicketQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['suspended-tickets'] });
    queryClient.invalidateQueries({ queryKey: ['suspended-tickets-count'] });
    queryClient.invalidateQueries({ queryKey: ['deleted-tickets'] });
    queryClient.invalidateQueries({ queryKey: ['deleted-tickets-count'] });
    queryClient.invalidateQueries({ queryKey: ['ticket'] });
    queryClient.invalidateQueries({ queryKey: ['tickets-unassigned-count'] });
    queryClient.invalidateQueries({ queryKey: ['ticket-unsolved-by-user'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-recent-tickets'] });
  };

  const restoreMutation = useMutation({
    mutationFn: restoreTicketFn,
    onSuccess: () => {
      setSelectedKeys([]);
      invalidateAllTicketQueries();
    }
  });

  const permanentDeleteMutation = useMutation({
    mutationFn: permanentlyDeleteTicketFn,
    onSuccess: () => {
      setConfirmDeleteTargets([]);
      setSelectedKeys([]);
      invalidateAllTicketQueries();
    }
  });

  if (!permissionsLoading && !canAccessDeletedTickets) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-8 max-w-md w-full text-center space-y-2">
          <div className="mx-auto h-11 w-11 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
            <Trash2 className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">Access Restricted</h2>
          <p className="text-sm text-slate-500">
            Your role does not have permission to view, restore, or permanently delete tickets in Deleted Tickets.
          </p>
        </div>
      </div>
    );
  }

  const handleResetFilters = () => {
    setSearch('');
    setSpamFilter('all');
    setSortBy('deleted_at');
    setSortOrder('desc');
    setCurrentPage(1);
    setSearchParams({ page: '1', size: String(pageSize) });
  };

  const handleBulkPermanentDelete = () => {
    const selectedSet = new Set(selectedKeys.map(k => Number(k)));
    const targets = tickets.filter(t => selectedSet.has(Number(t.id)));
    if (targets.length > 0) {
      setConfirmDeleteTargets(targets);
    }
  };

  const formatDeletedBy = (record: Ticket) => {
    const user = record.deleted_by_user;
    if (!user) return '—';
    const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim();
    return fullName || user.email || user.username || '—';
  };

  const columns: CustomTableColumn<Ticket>[] = [
    {
      key: 'ticket_number',
      dataIndex: 'ticket_number',
      title: 'Ticket No.',
      sortable: true,
      alwaysVisible: true,
      width: 148,
      render: (ticket_number: string, record: Ticket) => {
        const isSpam = isSpamTicket(record);
        return (
          <div className="flex flex-col items-start gap-1 min-w-0">
            <Link
              to={`/tickets/${record.id}`}
              className="text-[12.5px] font-semibold text-blue-700 hover:text-indigo-600 hover:underline whitespace-nowrap"
            >
              {ticket_number}
            </Link>
            {isSpam && (
              <span
                title="Fetched from Spam folder"
                className="inline-flex items-center gap-0.5 px-1.5 py-[2px] rounded-full text-[9px] font-bold bg-rose-100 text-rose-700 border border-rose-300/80 leading-none"
              >
                <ShieldAlert className="h-2.5 w-2.5" strokeWidth={2.4} />
                <span>SPAM</span>
              </span>
            )}
          </div>
        );
      }
    },
    {
      key: 'subject',
      dataIndex: 'subject',
      title: 'Subject',
      sortable: true,
      minWidth: 200,
      render: (_, record: Ticket) => (
        <div className="overflow-hidden w-full">
          <Link
            to={`/tickets/${record.id}`}
            title={record.subject}
            className="block truncate text-[12.5px] font-medium text-slate-800 hover:text-indigo-700 hover:underline"
          >
            {record.subject}
          </Link>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="h-3 w-3" />
              {record._count?.ticket_comments ?? 0}
            </span>
            <span className="inline-flex items-center gap-1">
              <Paperclip className="h-3 w-3" />
              {record._count?.ticket_attachments ?? 0}
            </span>
          </div>
        </div>
      )
    },
    {
      key: 'status',
      dataIndex: 'status',
      title: 'Status',
      sortable: true,
      width: 108,
      render: (status: string) => {
        const displayStatus = formatTableTicketStatus(status);
        return (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${getZendeskStatusBadgeClass(
              status,
              { isTable: true }
            )}`}
          >
            {displayStatus}
          </span>
        );
      }
    },
    {
      key: 'customer',
      dataIndex: 'customers',
      title: 'Customer',
      sortable: false,
      width: 145,
      render: (customer: any, record: any) => {
        const name = customer?.first_name
          ? `${customer.first_name} ${customer.last_name || ''}`.trim()
          : record?.customer_name || '—';
        return (
          <span
            title={record?.customer_email ? `${name} (${record.customer_email})` : name}
            className="block text-[12.5px] text-slate-700 truncate capitalize"
          >
            {name}
          </span>
        );
      }
    },
    {
      key: 'priority',
      dataIndex: 'sla_priority',
      title: 'Priority',
      sortable: false,
      width: 84,
      render: (priority: any) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap ${getPriorityBadgeClass(
            priority?.priority
          )}`}
        >
          {priority?.priority || '—'}
        </span>
      )
    },
    {
      key: 'deleted_by',
      dataIndex: 'deleted_by_user',
      title: 'Deleted By',
      sortable: false,
      width: 135,
      render: (_: any, record: Ticket) => {
        const label = formatDeletedBy(record);
        return (
          <span
            title={record.deleted_by_user?.email || label}
            className="block text-[12.5px] text-slate-700 truncate"
          >
            {label}
          </span>
        );
      }
    },
    {
      key: 'deleted_at',
      dataIndex: 'deleted_at',
      title: 'Deleted At',
      sortable: true,
      width: 138,
      render: (deletedAt?: string | null) => (
        <span
          title={deletedAt ? moment(deletedAt).format('DD MMM YYYY, hh:mm A') : undefined}
          className="block text-[12px] text-slate-600 whitespace-nowrap truncate"
        >
          {deletedAt
            ? moment(deletedAt).calendar(null, {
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
      width: 118,
      render: (_: any, record: Ticket) => (
        <Stack direction="row" spacing={0.5} justifyContent="center" alignItems="center">
          <IconButton
            size="sm"
            variant="plain"
            color="neutral"
            title="View ticket details"
            sx={{ '--IconButton-size': '28px', minHeight: 28, minWidth: 28 }}
            onClick={e => {
              e.stopPropagation();
              navigate(`/tickets/${record.id}`);
            }}
          >
            <Eye size={14} />
          </IconButton>

          <PopConfirm
            title="Restore Ticket"
            description={`Restore ticket #${record.ticket_number} back to active tickets?`}
            okText="Restore"
            cancelText="Cancel"
            placement="top"
            onConfirm={() => restoreMutation.mutate({ id: Number(record.id) })}
          >
            <IconButton
              size="sm"
              variant="plain"
              color="success"
              title="Restore ticket"
              sx={{ '--IconButton-size': '28px', minHeight: 28, minWidth: 28 }}
              onClick={e => e.stopPropagation()}
            >
              <RotateCcw size={14} />
            </IconButton>
          </PopConfirm>

          <IconButton
            size="sm"
            variant="plain"
            color="danger"
            title="Delete permanently"
            sx={{ '--IconButton-size': '28px', minHeight: 28, minWidth: 28 }}
            onClick={e => {
              e.stopPropagation();
              setConfirmDeleteTargets([record]);
            }}
          >
            <Trash2 size={14} />
          </IconButton>
        </Stack>
      )
    }
  ];

  const renderToolbar = (ctx: CustomTableToolbarContext<Ticket>) => (
    <div className="px-3.5 py-2.5 border-b border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-2.5 rounded-t-2xl">
      <div className="flex items-center flex-wrap gap-2.5 min-w-0">
        {ctx.numSelected > 0 ? (
          <>
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
              {ctx.numSelected} selected
            </span>
            <PopConfirm
              title="Restore Selected Tickets"
              description={`Restore ${ctx.numSelected} selected ticket(s) back to active tickets?`}
              okText="Restore"
              cancelText="Cancel"
              placement="top"
              onConfirm={() =>
                restoreMutation.mutate({ ids: selectedKeys.map(k => Number(k)) })
              }
            >
              <button
                type="button"
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors shadow-xs"
              >
                <RotateCcw size={13} />
                Restore Selected
              </button>
            </PopConfirm>
            <button
              type="button"
              onClick={handleBulkPermanentDelete}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors shadow-xs"
            >
              <Trash2 size={13} />
              Delete Permanently
            </button>
          </>
        ) : (
          <div className="text-xs font-medium text-slate-500">
            Showing <strong className="text-slate-800">{tickets.length}</strong> of{' '}
            <strong className="text-slate-800">{totalCount}</strong> deleted ticket(s)
          </div>
        )}
      </div>

      <span className="text-[11px] text-slate-500">
        Deleted tickets stay hidden from active queues and SLA timers until restored.
      </span>
    </div>
  );

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Deleted Tickets
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 tabular-nums">
              {totalCount} in Trash
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Restore tickets back to the active queue, or permanently remove them along with all attachments and files.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-medium transition-colors shrink-0 w-fit"
        >
          <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] p-3.5 sm:p-4 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            type="text"
            placeholder="Search ticket #, subject, customer, deleted by, or tag..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="h-[40px] w-full pl-9 pr-8 rounded-[10px] border border-slate-200 bg-white text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="inline-flex items-center h-[40px] rounded-[10px] border border-slate-200 bg-slate-50 p-0.5 shrink-0">
          {([
            { key: 'all', label: 'All' },
            { key: 'Y', label: 'Spam' },
            { key: 'N', label: 'Non-Spam' }
          ] as const).map(opt => {
            const active = spamFilter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSpamFilter(opt.key)}
                className={`h-[34px] px-2.5 rounded-[8px] text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                  active
                    ? opt.key === 'Y'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.key === 'Y' && <ShieldAlert size={13} />}
                {opt.label}
              </button>
            );
          })}
        </div>

        {(search || spamFilter !== 'all') && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="h-[40px] px-2.5 rounded-[10px] inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 transition-colors"
          >
            <RotateCcw size={14} />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block">
        <CustomTable
          columns={columns}
          dataSource={tickets}
          rowKey="id"
          loading={isLoading}
          style={{
            borderRadius: '16px',
            borderColor: 'var(--joy-palette-divider, #e2e8f0)',
            overflow: 'hidden',
            boxShadow: '0 2px 12px -4px rgba(15, 23, 42, 0.05)'
          }}
          renderToolbar={renderToolbar}
          onRow={(record: Ticket) =>
            isSpamTicket(record) ? { className: 'ticket-row-spam' } : {}
          }
          onSortChange={(field, order) => {
            setSortBy(order ? field : 'deleted_at');
            setSortOrder(order || 'desc');
            setCurrentPage(1);
          }}
          rowSelection={{
            type: 'checkbox',
            selectedRowKeys: selectedKeys,
            onChange: setSelectedKeys
          }}
          pagination={{
            current: pagination?.current_page || currentPage,
            pageSize,
            total: totalCount,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 30, 50, 100],
            onChange: (page, size) => {
              setCurrentPage(page);
              setPageSize(size);
              setSearchParams({ page: String(page), size: String(size) });
            }
          }}
          size="sm"
        />
      </div>

      {/* Mobile Cards */}
      <div className="block md:hidden space-y-3">
        {isLoading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            Loading deleted tickets...
          </div>
        ) : tickets.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 text-center py-12 px-4">
            <Trash2 className="mx-auto h-10 w-10 text-slate-300" />
            <h3 className="mt-2 text-sm font-semibold text-slate-800">Trash is empty</h3>
            <p className="mt-1 text-xs text-slate-500">
              {search || spamFilter !== 'all'
                ? 'No deleted tickets match your filters.'
                : 'Deleted tickets will appear here so you can restore or permanently remove them.'}
            </p>
          </div>
        ) : (
          <>
            {tickets.map(ticket => {
              const customerName = (ticket as any).customers?.first_name
                ? `${(ticket as any).customers.first_name} ${(ticket as any).customers.last_name || ''}`.trim()
                : (ticket as any).customer_name || '—';

              return (
                <div
                  key={ticket.id}
                  className={`rounded-xl border p-3.5 shadow-xs space-y-2.5 ${
                    isSpamTicket(ticket)
                      ? 'bg-rose-50/90 border-rose-200 border-l-[3.5px] border-l-rose-600'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <Link
                        to={`/tickets/${ticket.id}`}
                        className="text-xs font-bold text-blue-700 hover:underline"
                      >
                        #{ticket.ticket_number}
                      </Link>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getZendeskStatusBadgeClass(
                          ticket.status,
                          { isTable: true }
                        )}`}
                      >
                        {formatTableTicketStatus(ticket.status)}
                      </span>
                      {isSpamTicket(ticket) && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 text-rose-700 border border-rose-300/80">
                          <ShieldAlert className="h-2.5 w-2.5" />
                          SPAM
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-sm font-semibold text-slate-900 line-clamp-2">
                    {ticket.subject}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1 truncate">
                      <User className="h-3.5 w-3.5 text-slate-400" />
                      {customerName}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {ticket.deleted_at
                        ? moment(ticket.deleted_at).format('DD MMM YYYY, h:mm A')
                        : '—'}
                    </span>
                  </div>

                  <div className="text-[11px] text-slate-500">
                    Deleted by <strong className="text-slate-700">{formatDeletedBy(ticket)}</strong>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                    <PopConfirm
                      title="Restore Ticket"
                      description={`Restore #${ticket.ticket_number} back to active tickets?`}
                      okText="Restore"
                      cancelText="Cancel"
                      placement="top"
                      onConfirm={() => restoreMutation.mutate({ id: Number(ticket.id) })}
                    >
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Restore
                      </button>
                    </PopConfirm>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteTargets([ticket])}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete Forever
                    </button>
                  </div>
                </div>
              );
            })}

            <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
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
                  Page <strong>{currentPage}</strong> / <strong>{totalPages}</strong>
                </span>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outlined"
                  disabled={currentPage <= 1}
                  onClick={() => {
                    const p = currentPage - 1;
                    setCurrentPage(p);
                    setSearchParams({ page: String(p), size: String(pageSize) });
                  }}
                >
                  Prev
                </Button>
                <Button
                  size="sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => {
                    const p = currentPage + 1;
                    setCurrentPage(p);
                    setSearchParams({ page: String(p), size: String(pageSize) });
                  }}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Strong Permanent Delete Confirmation Modal */}
      <PermanentDeleteModal
        open={confirmDeleteTargets.length > 0}
        tickets={confirmDeleteTargets}
        loading={permanentDeleteMutation.isPending}
        onClose={() => setConfirmDeleteTargets([])}
        onConfirm={() => {
          const ids = confirmDeleteTargets.map(t => Number(t.id));
          if (ids.length === 1) {
            permanentDeleteMutation.mutate({ id: ids[0] });
          } else if (ids.length > 1) {
            permanentDeleteMutation.mutate({ ids });
          }
        }}
      />
    </div>
  );
};

export default DeletedTicketsPage;
