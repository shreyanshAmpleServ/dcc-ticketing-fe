import { Button, IconButton, Option, Select, Stack } from '@mui/joy';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  Download,
  Eye,
  Mail,
  MessageSquare,
  Paperclip,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  X
} from 'lucide-react';
import moment from 'moment';
import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import PopConfirm from 'components/PopConfirm';
import { useAuth } from 'context/AuthContext';
import { PermanentDeleteModal } from 'pages/Ticket/DeletedTickets';
import {
  permanentlyDeleteSuspendedTicketsFn,
  recoverSuspendedTicketsFn,
  suspendedTicketsFn
} from 'services/Ticket';
import CustomTable, { CustomTableColumn, CustomTableToolbarContext } from 'shared/CustomTable';
import { Ticket } from 'types';

type SuspendedTicketRow = Ticket & { cause?: string };

const escapeCsv = (value: unknown) => {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const getEmailAuthor = (record: SuspendedTicketRow) =>
  record.customer_email ||
  (record as any).customers?.email ||
  record.customer_name ||
  '—';

const SuspendedTicketsPage = () => {
  const { hasSectionPermission, permissionsLoading } = useAuth();
  const canAccessSuspendedTickets = hasSectionPermission('suspended-tickets');
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<string>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | ''>('desc');
  const [selectedKeys, setSelectedKeys] = useState<React.Key[]>([]);
  const [confirmDeleteTargets, setConfirmDeleteTargets] = useState<SuspendedTicketRow[]>([]);
  const [isExporting, setIsExporting] = useState(false);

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
  }, [search]);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['suspended-tickets', currentPage, pageSize, search, sortBy, sortOrder],
    queryFn: () =>
      suspendedTicketsFn({
        page: currentPage,
        limit: pageSize,
        search: search || undefined,
        sort_by: sortBy || undefined,
        sort_order: sortOrder || undefined
      }),
    enabled: canAccessSuspendedTickets && !permissionsLoading
  });

  const tickets: SuspendedTicketRow[] = data?.data || [];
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

  const recoverMutation = useMutation({
    mutationFn: recoverSuspendedTicketsFn,
    onSuccess: () => {
      setSelectedKeys([]);
      invalidateAllTicketQueries();
    }
  });

  const permanentDeleteMutation = useMutation({
    mutationFn: permanentlyDeleteSuspendedTicketsFn,
    onSuccess: () => {
      setConfirmDeleteTargets([]);
      setSelectedKeys([]);
      invalidateAllTicketQueries();
    }
  });

  if (!permissionsLoading && !canAccessSuspendedTickets) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-8 max-w-md w-full text-center space-y-2">
          <div className="mx-auto h-11 w-11 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">Access Restricted</h2>
          <p className="text-sm text-slate-500">
            Your role does not have permission to view, recover, or delete tickets in Suspended Tickets.
          </p>
        </div>
      </div>
    );
  }

  const handleResetFilters = () => {
    setSearch('');
    setSortBy('created_at');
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

  const handleExportCsv = async () => {
    if (totalCount === 0) {
      toast.error('No suspended tickets to export');
      return;
    }
    setIsExporting(true);
    try {
      const exportLimit = Math.min(5000, Math.max(totalCount, pageSize));
      const res = await suspendedTicketsFn({
        page: 1,
        limit: exportLimit,
        search: search || undefined,
        sort_by: sortBy || undefined,
        sort_order: sortOrder || undefined
      });
      const rows: SuspendedTicketRow[] = res?.data || [];
      if (!rows.length) {
        toast.error('No suspended tickets to export');
        return;
      }

      const headers = ['Ticket No.', 'Subject', 'Email Author', 'Cause', 'Created At'];
      const csvLines = [
        headers.map(escapeCsv).join(','),
        ...rows.map(row =>
          [
            row.ticket_number,
            row.subject,
            getEmailAuthor(row),
            row.cause || 'Detected as spam',
            row.created_at ? moment(row.created_at).format('YYYY-MM-DD HH:mm:ss') : ''
          ]
            .map(escapeCsv)
            .join(',')
        )
      ];

      const blob = new Blob([csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `suspended-tickets-${moment().format('YYYY-MM-DD')}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success(`Exported ${rows.length} suspended ticket(s)`);
    } catch {
      toast.error('Failed to export suspended tickets');
    } finally {
      setIsExporting(false);
    }
  };

  const columns: CustomTableColumn<SuspendedTicketRow>[] = [
    {
      key: 'subject',
      dataIndex: 'subject',
      title: 'Subject',
      sortable: true,
      alwaysVisible: true,
      minWidth: 260,
      render: (_, record: SuspendedTicketRow) => (
        <div className="overflow-hidden w-full">
          <Link
            to={`/tickets/${record.id}`}
            title={record.subject}
            className="block truncate text-[12.5px] font-medium text-slate-800 hover:text-indigo-700 hover:underline"
          >
            {record.subject}
          </Link>
          <div className="mt-0.5 flex items-center gap-2.5 text-[11px] text-slate-400">
            <span className="font-medium text-slate-500">#{record.ticket_number}</span>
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
      key: 'customer_email',
      dataIndex: 'customer_email',
      title: 'Email author',
      sortable: true,
      width: 240,
      render: (_: any, record: SuspendedTicketRow) => {
        const author = getEmailAuthor(record);
        return (
          <span
            title={author}
            className="block text-[12.5px] text-slate-700 truncate"
          >
            {author}
          </span>
        );
      }
    },
    {
      key: 'cause',
      dataIndex: 'cause',
      title: 'Cause',
      sortable: false,
      width: 170,
      render: (cause?: string) => (
        <span className="text-[12.5px] text-slate-700 whitespace-nowrap">
          {cause || 'Detected as spam'}
        </span>
      )
    },
    {
      key: 'created_at',
      dataIndex: 'created_at',
      title: 'Created at',
      sortable: true,
      width: 175,
      render: (createdAt?: string | null) => (
        <span
          title={createdAt ? moment(createdAt).format('DD MMM YYYY, hh:mm A') : undefined}
          className="block text-[12px] text-slate-600 whitespace-nowrap"
        >
          {createdAt ? moment(createdAt).format('M/D/YYYY, h:mm:ss A') : '—'}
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
      render: (_: any, record: SuspendedTicketRow) => (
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
            title="Recover Ticket"
            description={`Recover ticket #${record.ticket_number} from Suspended (Spam) back to active tickets?`}
            okText="Recover"
            cancelText="Cancel"
            placement="top"
            onConfirm={() => recoverMutation.mutate({ id: Number(record.id) })}
          >
            <IconButton
              size="sm"
              variant="plain"
              color="primary"
              title="Recover ticket"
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

  const renderToolbar = (ctx: CustomTableToolbarContext<SuspendedTicketRow>) => (
    <div className="px-3.5 py-2.5 border-b border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-2.5 rounded-t-2xl">
      <div className="flex items-center flex-wrap gap-2.5 min-w-0">
        {ctx.numSelected > 0 ? (
          <>
            <span className="text-xs font-semibold text-slate-800">
              {ctx.numSelected} ticket{ctx.numSelected > 1 ? 's' : ''} selected
            </span>
            <PopConfirm
              title="Recover Selected Tickets"
              description={`Recover ${ctx.numSelected} selected ticket(s) from Spam back to active tickets?`}
              okText="Recover"
              cancelText="Cancel"
              placement="top"
              onConfirm={() =>
                recoverMutation.mutate({ ids: selectedKeys.map(k => Number(k)) })
              }
            >
              <button
                type="button"
                disabled={recoverMutation.isPending}
                className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors shadow-xs"
              >
                Recover
              </button>
            </PopConfirm>
            <button
              type="button"
              onClick={handleBulkPermanentDelete}
              className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold transition-colors"
            >
              Delete permanently
            </button>
          </>
        ) : (
          <div className="text-xs font-medium text-slate-500">
            Showing <strong className="text-slate-800">{tickets.length}</strong> of{' '}
            <strong className="text-slate-800">{totalCount}</strong> suspended ticket(s)
          </div>
        )}
      </div>

      <span className="text-[11px] text-slate-500">
        Select spam tickets to recover them or delete them permanently.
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
              Suspended tickets
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 tabular-nums">
              {totalCount} spam
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Emails detected as spam appear here. Review, recover legitimate tickets, or delete them permanently.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-medium transition-colors"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={isExporting || totalCount === 0}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold transition-colors shadow-xs"
          >
            <Download className="h-4 w-4" />
            <span>{isExporting ? 'Exporting...' : 'Export CSV'}</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] p-3.5 sm:p-4 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            type="text"
            placeholder="Search subject, ticket #, or email author..."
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

        {search && (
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
          onSortChange={(field, order) => {
            setSortBy(order ? field : 'created_at');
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
            Loading suspended tickets...
          </div>
        ) : tickets.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 text-center py-12 px-4">
            <ShieldAlert className="mx-auto h-10 w-10 text-slate-300" />
            <h3 className="mt-2 text-sm font-semibold text-slate-800">No suspended tickets</h3>
            <p className="mt-1 text-xs text-slate-500">
              {search
                ? 'No suspended tickets match your search.'
                : 'Emails detected as spam will appear here so you can recover or permanently delete them.'}
            </p>
          </div>
        ) : (
          <>
            {tickets.map(ticket => (
              <div
                key={ticket.id}
                className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/tickets/${ticket.id}`}
                    className="text-xs font-bold text-blue-700 hover:underline"
                  >
                    #{ticket.ticket_number}
                  </Link>
                  <span className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                    {ticket.cause || 'Detected as spam'}
                  </span>
                </div>

                <Link
                  to={`/tickets/${ticket.id}`}
                  className="block text-sm font-semibold text-slate-900 line-clamp-2 hover:underline"
                >
                  {ticket.subject}
                </Link>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 truncate">
                    <Mail className="h-3.5 w-3.5 text-slate-400" />
                    {getEmailAuthor(ticket)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    {ticket.created_at
                      ? moment(ticket.created_at).format('M/D/YYYY, h:mm A')
                      : '—'}
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                  <PopConfirm
                    title="Recover Ticket"
                    description={`Recover #${ticket.ticket_number} from Spam back to active tickets?`}
                    okText="Recover"
                    cancelText="Cancel"
                    placement="top"
                    onConfirm={() => recoverMutation.mutate({ id: Number(ticket.id) })}
                  >
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Recover
                    </button>
                  </PopConfirm>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteTargets([ticket])}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-300 bg-white text-rose-700 text-xs font-semibold"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete permanently
                  </button>
                </div>
              </div>
            ))}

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

      {/* Permanent Delete Confirmation Modal */}
      <PermanentDeleteModal
        open={confirmDeleteTargets.length > 0}
        tickets={confirmDeleteTargets}
        loading={permanentDeleteMutation.isPending}
        mode="suspended"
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

export default SuspendedTicketsPage;
