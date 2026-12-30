import { useQuery } from '@tanstack/react-query';
import { Copy, ExternalLink, MessageSquare, MoreVertical, ShieldAlert } from 'lucide-react';
import moment from 'moment';
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { Ticket as TicketType } from 'types';
import Loader from '../../components/Loader';
import { ticketsListFn } from '../../services/Ticket';
import { useNotifications } from 'context/NotificationContext';
import { getStoredUser, isAdminUser } from 'utils/isAdminUser';
import { useAuth } from 'context/AuthContext';
import { formatTableTicketStatus } from 'utils/formatTicketStatus';
import { isSpamTicket } from 'utils/ticketTags';

interface TicketTableProps {
  tickets?: TicketType[];
  loading?: boolean;
  fetchTickets?: boolean;
  limit?: number;
}

const getDashboardStatusPill = (status?: string | null) => {
  const normalized = (status || '').trim().toLowerCase();
  if (normalized === 'open' || normalized === 'reopen' || normalized === 'reopened') {
    return 'bg-[#ffe4e8] text-[#e11d48]';
  }
  if (normalized === 'new') {
    return 'bg-[#dbeafe] text-[#2563eb]';
  }
  if (normalized === 'spam') {
    return 'bg-rose-600 text-white';
  }
  if (normalized === 'in progress' || normalized === 'in-progress') {
    return 'bg-[#ede9fe] text-[#7c3aed]';
  }
  if (normalized === 'resolved' || normalized === 'solved') {
    return 'bg-[#dcfce7] text-[#15803d]';
  }
  if (normalized === 'closed') {
    return 'bg-slate-100 text-slate-600';
  }
  if (normalized === 'merged') {
    return 'bg-indigo-100 text-indigo-700';
  }
  if (normalized.startsWith('waiting') || normalized === 'pending') {
    return 'bg-amber-100 text-amber-700';
  }
  return 'bg-slate-100 text-slate-700';
};

const getDashboardSlaPill = (status?: string | null) => {
  const normalized = (status || '').trim().toLowerCase();
  if (normalized === 'within' || normalized === 'met') {
    return 'bg-[#d1fae5] text-[#059669]';
  }
  if (normalized === 'breached') {
    return 'bg-[#ffe4e6] text-[#e11d48]';
  }
  if (normalized === 'closed') {
    return 'bg-slate-100 text-slate-600';
  }
  return 'bg-slate-100 text-slate-600';
};

const TicketTable = ({ tickets, loading, fetchTickets = true, limit = 5 }: TicketTableProps) => {
  const navigate = useNavigate();
  const { user: authUser } = useAuth();
  const { isNewTicket, hasNewComment, markTicketAsSeen, syncKnownTickets } = useNotifications();
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  const activeUser = authUser || getStoredUser();
  const isAdmin = isAdminUser(activeUser);
  const scopedAgentId = !isAdmin ? activeUser?.id : undefined;

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard-recent-tickets', activeUser?.id, isAdmin, limit],
    queryFn: () =>
      ticketsListFn({
        page: 1,
        limit,
        assigned_agent_id: scopedAgentId
      }),
    enabled: fetchTickets && (isAdmin || Boolean(scopedAgentId))
  });

  const displayedTickets: TicketType[] = (tickets || data?.data || []).slice(0, limit);

  useEffect(() => {
    if (displayedTickets.length > 0) {
      syncKnownTickets(displayedTickets);
    }
  }, [displayedTickets, syncKnownTickets]);

  useEffect(() => {
    if (openMenuId === null) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [openMenuId]);

  const loadingState = loading ?? isLoading;

  if (loadingState) {
    return (
      <div className="flex justify-center items-center h-[210px]">
        <Loader text="Loading recent tickets..." color="indigo" size="sm" minHeight="py-4" />
      </div>
    );
  }

  if (displayedTickets.length === 0) {
    return (
      <div className="flex justify-center items-center h-[180px] text-slate-500 text-sm">
        No recent tickets found.
      </div>
    );
  }

  return (
    <div ref={menuContainerRef} className="w-full">
      {/* Desktop Clean Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="dash-table-head border-b border-slate-100 dash-divider">
              <th className="py-2.5 pl-2 pr-3 text-[11.5px] font-bold text-[#1e293b] dash-text-secondary w-9">
                #
              </th>
              <th className="py-2.5 px-2 text-[11.5px] font-bold text-[#1e293b] dash-text-secondary w-[96px]">
                Status
              </th>
              <th className="py-2.5 px-2 text-[11.5px] font-bold text-[#1e293b] dash-text-secondary w-[108px]">
                Ticket No
              </th>
              <th className="py-2.5 px-2 text-[11.5px] font-bold text-[#1e293b] dash-text-secondary">
                Subject
              </th>
              <th className="py-2.5 px-2 text-[11.5px] font-bold text-[#1e293b] dash-text-secondary">
                Customer
              </th>
              <th className="py-2.5 px-2 text-[11.5px] font-bold text-[#1e293b] dash-text-secondary text-center w-[102px]">
                SLA Status
              </th>
              <th className="py-2.5 px-2 text-[11.5px] font-bold text-[#1e293b] dash-text-secondary w-[132px]">
                Created At
              </th>
              <th className="py-2.5 pl-1 pr-2 w-8" aria-label="Actions" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100/90 dash-divider">
            {displayedTickets.map((row: any, idx: number) => {
              const isUnseen = isNewTicket(row.id);
              const isNewReply = hasNewComment(row.id) || Boolean(row.has_customer_reply);
              const isSpam = isSpamTicket(row);
              const customerName = row.customers
                ? [row.customers.first_name, row.customers.last_name].filter(Boolean).join(' ')
                : row.customer_name || '—';
              const createdLabel = row.created_at
                ? moment(row.created_at).format('DD MMM, hh:mm A')
                : '—';

              return (
                <tr
                  key={row.id}
                  onClick={() => {
                    markTicketAsSeen(row.id);
                    navigate(`/tickets/${row.id}`);
                  }}
                  className={`dash-row-hover group cursor-pointer transition-colors ${
                    isSpam
                      ? 'bg-rose-50/90 hover:bg-rose-100/80'
                      : isNewReply
                        ? 'bg-amber-50/90 hover:bg-amber-100/80'
                        : isUnseen
                          ? 'bg-indigo-50/50 hover:bg-indigo-50/90'
                          : 'hover:bg-[#f6f8ff]'
                  }`}
                >
                  <td className="py-[10px] pl-2 pr-3 text-[12.5px] font-medium text-slate-600 dash-text-secondary tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="py-[10px] px-2">
                    <span
                      className={`inline-flex items-center px-2.5 py-[3px] rounded-full text-[11px] font-semibold whitespace-nowrap ${getDashboardStatusPill(
                        row.status
                      )}`}
                    >
                      {formatTableTicketStatus(row.status)}
                    </span>
                  </td>
                  <td className="py-[10px] px-2">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <span className="dash-text-primary text-[12.5px] font-semibold text-slate-900 tabular-nums truncate">
                        {row.ticket_number}
                      </span>
                      {isUnseen && (
                        <span className="inline-flex items-center px-1.5 py-[2px] rounded-full text-[9px] font-bold bg-indigo-100 text-indigo-700 border border-indigo-200 leading-none shrink-0" title="New ticket">
                          NEW
                        </span>
                      )}
                      {isSpamTicket(row) && (
                        <span
                          title="Fetched from Spam folder"
                          className="inline-flex items-center gap-0.5 px-1.5 py-[2px] rounded-full text-[9px] font-bold bg-rose-100 text-rose-700 border border-rose-300/80 leading-none shrink-0"
                        >
                          <ShieldAlert className="h-2.5 w-2.5 shrink-0" strokeWidth={2.4} />
                          <span>SPAM</span>
                        </span>
                      )}
                      {isNewReply && (
                        <span
                          title="Customer reply / new comment"
                          className="inline-flex items-center gap-1 px-1.5 py-[2px] rounded-full text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-300/80 leading-none shrink-0"
                        >
                          <MessageSquare className="h-2.5 w-2.5 shrink-0" strokeWidth={2.4} />
                          <span>REPLY</span>
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-[10px] px-2 max-w-[190px]">
                    <span className="dash-text-primary block text-[12.5px] font-medium text-slate-800 truncate">
                      {row.subject || '—'}
                    </span>
                  </td>
                  <td className="py-[10px] px-2 max-w-[165px]">
                    <span className="dash-text-secondary block text-[12.5px] font-medium text-slate-700 truncate">
                      {customerName}
                    </span>
                  </td>
                  <td className="py-[10px] px-2 text-center">
                    {row.sla_status ? (
                      <span
                        className={`inline-flex items-center px-2.5 py-[3px] rounded-full text-[11px] font-semibold whitespace-nowrap ${getDashboardSlaPill(
                          row.sla_status
                        )}`}
                      >
                        {row.sla_status}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td className="py-[10px] px-2 text-[12px] font-medium text-slate-600 dash-text-secondary whitespace-nowrap tabular-nums">
                    {createdLabel}
                  </td>
                  <td
                    className="py-[10px] pl-1 pr-2 relative text-right"
                    onClick={e => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenMenuId(prev => (prev === row.id ? null : row.id))}
                      aria-label={`Actions for ticket ${row.ticket_number}`}
                      className="p-1 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>

                    {openMenuId === row.id && (
                      <div className="dash-card absolute right-2 top-9 w-40 bg-white rounded-xl shadow-xl border border-slate-200/80 py-1 z-30 text-left">
                        <button
                          type="button"
                          onClick={() => {
                            markTicketAsSeen(row.id);
                            setOpenMenuId(null);
                            navigate(`/tickets/${row.id}`);
                          }}
                          className="w-full px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 flex items-center gap-2"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          View Ticket
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(String(row.ticket_number || ''));
                            toast.success('Ticket number copied');
                            setOpenMenuId(null);
                          }}
                          className="w-full px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 flex items-center gap-2"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Copy Ticket No
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Card List */}
      <div className="md:hidden divide-y divide-slate-100 dash-divider">
        {displayedTickets.map((row: any) => {
          const isUnseen = isNewTicket(row.id);
          const isNewReply = hasNewComment(row.id) || Boolean(row.has_customer_reply);
          const isSpam = isSpamTicket(row);
          const customerName = row.customers
            ? [row.customers.first_name, row.customers.last_name].filter(Boolean).join(' ')
            : row.customer_name || '—';
          const createdLabel = row.created_at
            ? moment(row.created_at).format('DD MMM, hh:mm A')
            : '—';

          return (
            <div
              key={row.id}
              onClick={() => {
                markTicketAsSeen(row.id);
                navigate(`/tickets/${row.id}`);
              }}
              className={`py-3 space-y-1.5 cursor-pointer transition-colors ${
                isSpam
                  ? 'bg-rose-50/90 px-2 rounded-xl'
                  : isNewReply
                    ? 'bg-amber-50/80 px-2 rounded-xl'
                    : isUnseen
                      ? 'bg-indigo-50/40 px-2 rounded-xl'
                      : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getDashboardStatusPill(
                      row.status
                    )}`}
                  >
                    {formatTableTicketStatus(row.status)}
                  </span>
                  <span className="dash-text-primary text-xs font-bold text-slate-900 tabular-nums">
                    {row.ticket_number}
                  </span>
                  {isUnseen && (
                    <span className="inline-flex items-center px-1.5 py-[2px] rounded-full text-[9px] font-bold bg-indigo-100 text-indigo-700 border border-indigo-200 leading-none shrink-0">
                      NEW
                    </span>
                  )}
                  {isSpamTicket(row) && (
                    <span
                      title="Fetched from Spam folder"
                      className="inline-flex items-center gap-0.5 px-1.5 py-[2px] rounded-full text-[9px] font-bold bg-rose-100 text-rose-700 border border-rose-300/80 leading-none shrink-0"
                    >
                      <ShieldAlert className="h-2.5 w-2.5 shrink-0" strokeWidth={2.4} />
                      <span>SPAM</span>
                    </span>
                  )}
                  {isNewReply && (
                    <span
                      title="Customer reply / new comment"
                      className="inline-flex items-center gap-1 px-1.5 py-[2px] rounded-full text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-300/80 leading-none shrink-0"
                    >
                      <MessageSquare className="h-2.5 w-2.5 shrink-0" strokeWidth={2.4} />
                      <span>REPLY</span>
                    </span>
                  )}
                </div>
                {row.sla_status && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getDashboardSlaPill(
                      row.sla_status
                    )}`}
                  >
                    {row.sla_status}
                  </span>
                )}
              </div>
              <p className="dash-text-primary text-xs font-semibold text-slate-900 truncate">
                {row.subject}
              </p>
              <div className="flex items-center justify-between text-[11px] text-slate-500 dash-text-secondary">
                <span className="truncate">{customerName}</span>
                <span className="shrink-0 tabular-nums">{createdLabel}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default TicketTable;
