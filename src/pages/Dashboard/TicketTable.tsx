import { CircularProgress, Input, Option, Select } from '@mui/joy';
import { useInfiniteQuery } from '@tanstack/react-query';
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ticket as TicketType } from 'types';
import Loader from '../../components/Loader';
import { ticketsListFn } from '../../services/Ticket';
import { useNotifications } from 'context/NotificationContext';
import { getStoredUser, isAdminUser } from 'utils/isAdminUser';
import { useAuth } from 'context/AuthContext';

interface TicketTableProps {
  tickets?: TicketType[];
  loading?: boolean;
  fetchTickets?: boolean;
}

const statuses = ['Open', 'In Progress', 'Closed', 'Merged', 'Resolved', 'SLA Breached'];

const TicketTable = ({ tickets, loading, fetchTickets = true }: TicketTableProps) => {
  const navigate = useNavigate();
  const { user: authUser } = useAuth();
  const { isNewTicket, markTicketAsSeen, syncKnownTickets } = useNotifications();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const scrollRef = useRef<HTMLDivElement>(null);

  const activeUser = authUser || getStoredUser();
  const isAdmin = isAdminUser(activeUser);
  const scopedAgentId = !isAdmin ? activeUser?.id : undefined;

  const limit = 30;

  // --------------------------------------------------------------------
  // ✅ INFINITE SCROLL QUERY
  // --------------------------------------------------------------------
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['dashboard-recent-tickets', activeUser?.id, isAdmin, search, statusFilter],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      ticketsListFn({
        page: pageParam as number,
        limit,
        search: search || undefined,
        assigned_agent_id: scopedAgentId,
        status: statusFilter !== 'all' ? statusFilter : undefined
      }),
    getNextPageParam: (lastPage: any, pages) => {
      const total = lastPage?.pagination?.total_count ?? 0;
      const loaded = pages.length * limit;

      return loaded < total ? pages.length + 1 : undefined;
    },
    enabled: fetchTickets && (isAdmin || Boolean(scopedAgentId))
  });

  // Merge all page results
  const displayedTickets: TicketType[] = tickets || data?.pages.flatMap(page => page.data) || [];

  useEffect(() => {
    if (displayedTickets.length > 0) {
      syncKnownTickets(displayedTickets);
    }
  }, [displayedTickets, syncKnownTickets]);

  const loadingState = loading ?? isLoading;

  // --------------------------------------------------------------------
  // ✅ Infinite Scroll Handler
  // --------------------------------------------------------------------
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    const handleScroll = () => {
      if (!hasNextPage || isFetchingNextPage) return;

      const bottomOffset = 40;

      if (container.scrollTop + container.clientHeight >= container.scrollHeight - bottomOffset) {
        fetchNextPage();
      }
    };

    container.addEventListener('scroll', handleScroll);
    return () => container.removeEventListener('scroll', handleScroll);
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // Status badge colors
  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'open':
        return 'bg-green-100 text-green-700';
      case 'pending':
        return 'bg-yellow-100 text-yellow-700';
      case 'closed':
        return 'bg-slate-200 text-slate-800';
      case 'resolved':
        return 'bg-green-700 text-white';
      default:
        return 'bg-blue-100 text-blue-700';
    }
  };

  const getSLAStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'within':
        return 'bg-blue-100 text-blue-700';
      case 'breached':
        return 'bg-red-600 text-white';
      case 'closed':
        return 'bg-slate-200 text-slate-800';
      case 'met':
        return 'bg-green-700 text-white';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  return (
    <div className="space-y-3">
      {/* Filters */}
      <div className="bg-white rounded-lg grid grid-cols-2 sm:flex gap-2 sm:gap-3">
        <Input
          placeholder="Search Tickets..."
          value={search}
          size="sm"
          className="!text-xs sm:!text-sm"
          onChange={e => setSearch(e.target.value)}
          sx={{ width: { xs: '100%', sm: '200px' } }}
        />

        <Select
          value={statusFilter}
          size="sm"
          className="!text-xs sm:!text-sm"
          onChange={(_, v) => setStatusFilter(v || 'all')}
          sx={{ width: { xs: '100%', sm: '200px' } }}
        >
          <Option className="!text-sm" value="all">
            All Status
          </Option>

          {statuses.map(s => (
            <Option className="!text-sm" key={s} value={s}>
              {s}
            </Option>
          ))}
        </Select>
      </div>

      {/* Ticket Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        {/* Table Header (Desktop) */}
        <div className="hidden md:flex sticky top-0 bg-slate-200 rounded-t-lg z-10 border-b border-gray-200 px-4 py-2 font-medium text-xs">
          <div className="flex-[1]">TICKET NO</div>
          <div className="flex-[2] pl-10">SUBJECT</div>
          <div className="flex-[1.5]">CUSTOMER</div>
          <div className="flex-[1] text-center">STATUS</div>
          <div className="flex-[1] whitespace-nowrap">SLA STATUS</div>
        </div>

        {/* Table Body */}
        <div ref={scrollRef} style={{ maxHeight: '360px', overflowY: 'auto' }}>
          {loadingState ? (
            <div className="flex justify-center items-center h-32">
              <Loader text="Loading tickets..." color="bg-blue-500" />
            </div>
          ) : displayedTickets.length > 0 ? (
            <>
              {displayedTickets.map((row: TicketType) => {
                const isUnseen = isNewTicket(row.id);
                const customerName = row.customers
                  ? `${row.customers.first_name} ${row.customers.last_name}`
                  : row.customer_name;
                return (
                  <React.Fragment key={row.id}>
                    {/* Desktop Row */}
                    <div
                      onClick={() => {
                        markTicketAsSeen(row.id);
                        navigate(`/tickets/${row?.id}`);
                      }}
                      className={`hidden md:flex border-b hover:cursor-pointer gap-2 border-gray-100 px-2 py-2 text-xs transition-colors ${
                        isUnseen ? 'bg-blue-50 hover:bg-blue-100/70' : 'hover:bg-green-50'
                      }`}
                    >
                      <div className="flex-[1.3] flex items-center gap-1.5">
                        <span className={`underline hover:text-red-600 ${isUnseen ? 'font-semibold text-blue-800' : ''}`}>
                          {row.ticket_number}
                        </span>
                        {isUnseen && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-700 border border-blue-200">
                            NEW
                          </span>
                        )}
                      </div>

                      <div className="flex-[2] break-words overflow-hidden">{row.subject}</div>

                      <div className="flex-[2]">{customerName}</div>

                      <div className="flex-[1] text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(row.status || '')}`}
                        >
                          {row.status}
                        </span>
                      </div>

                      <div className="flex-[1] text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${getSLAStatusColor(
                            row.sla_status || ''
                          )}`}
                        >
                          {row.sla_status}
                        </span>
                      </div>
                    </div>

                    {/* Mobile Card */}
                    <div
                      onClick={() => {
                        markTicketAsSeen(row.id);
                        navigate(`/tickets/${row?.id}`);
                      }}
                      className={`md:hidden border-b border-gray-100 p-3 space-y-1.5 cursor-pointer transition-colors ${
                        isUnseen ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-blue-700 underline">#{row.ticket_number}</span>
                          {isUnseen && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-600 text-white">
                              NEW
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusColor(row.status || '')}`}
                          >
                            {row.status}
                          </span>
                          {row.sla_status && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getSLAStatusColor(
                                row.sla_status
                              )}`}
                            >
                              {row.sla_status}
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="text-xs font-semibold text-slate-900 line-clamp-2 break-words">{row.subject}</p>
                      <p className="text-[11px] text-slate-500 truncate">{customerName || '—'}</p>
                    </div>
                  </React.Fragment>
                );
              })}

              {/* Bottom Loader */}
              <div className="flex justify-center items-center py-3 text-xs text-gray-500">
                {isFetchingNextPage ? (
                  <div className="flex justify-center gap-2 items-center py-3 text-xs text-gray-500">
                    {' '}
                    <CircularProgress color="neutral" className="mr-2" size="sm" />
                    <span>Loading more...</span>
                  </div>
                ) : hasNextPage ? (
                  <span className="opacity-0">Loading more...</span> // maintain height
                ) : (
                  <span className="text-gray-400">No more tickets</span>
                )}
              </div>
            </>
          ) : (
            <div className="flex justify-center items-center h-32 text-gray-500 text-xs">No tickets found.</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TicketTable;
