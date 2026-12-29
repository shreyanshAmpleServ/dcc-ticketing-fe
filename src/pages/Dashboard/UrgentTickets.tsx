import { useEffect, useState } from 'react';
import { ArrowRight, Clock, MessageSquare, X, Zap } from 'lucide-react';
import moment from 'moment';
import { Ticket as TicketType } from 'types';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ticketsListFn } from '../../services/Ticket';
import Loader from '../../components/Loader';
import { useNotifications } from 'context/NotificationContext';
import { getStoredUser, isAdminUser } from 'utils/isAdminUser';
import { useAuth } from 'context/AuthContext';
import { formatTableTicketStatus } from 'utils/formatTicketStatus';

interface UrgentTicketCardProps {
  limit?: number;
  emptyIllustration?: string;
}

const getUrgentStatusPill = (status?: string | null) => {
  const normalized = (status || '').trim().toLowerCase();
  if (normalized === 'new') return 'bg-blue-100 text-blue-700';
  if (normalized === 'in progress' || normalized === 'in-progress') return 'bg-purple-100 text-purple-700';
  if (normalized === 'resolved' || normalized === 'solved') return 'bg-emerald-100 text-emerald-700';
  if (normalized === 'closed') return 'bg-slate-200 text-slate-600';
  if (normalized === 'merged') return 'bg-indigo-100 text-indigo-700';
  if (normalized.startsWith('waiting') || normalized === 'pending') return 'bg-amber-100 text-amber-700';
  return 'bg-[#ffe0e6] text-[#e11d48]';
};

const UrgentTicketCard = ({ limit = 3, emptyIllustration }: UrgentTicketCardProps) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const navigate = useNavigate();
  const { user: authUser } = useAuth();
  const { isNewTicket, hasNewComment, markTicketAsSeen, syncKnownTickets } = useNotifications();

  const activeUser = authUser || getStoredUser();
  const isAdmin = isAdminUser(activeUser);
  const scopedAgentId = !isAdmin ? activeUser?.id : undefined;

  const { data: ticketsData, isLoading } = useQuery({
    queryKey: ['dashboard-urgent-tickets', activeUser?.id, isAdmin],
    queryFn: () =>
      ticketsListFn({
        page: 1,
        limit: 1000,
        assigned_agent_id: scopedAgentId,
        priority: 'Critical'
      }),
    enabled: isAdmin || Boolean(scopedAgentId)
  });

  const tickets: TicketType[] = ticketsData?.data || [];
  const displayedTickets = tickets.slice(0, limit);

  useEffect(() => {
    if (tickets.length > 0) {
      syncKnownTickets(tickets);
    }
  }, [tickets, syncKnownTickets]);

  const renderTicketItem = (ticket: TicketType, compact = false) => {
    const isUnseen = isNewTicket(ticket.id);
    const isNewReply = hasNewComment(ticket.id) || Boolean((ticket as any).has_customer_reply);
    const createdLabel = ticket.created_at
      ? moment(ticket.created_at).format('DD MMM, hh:mm A')
      : '—';

    return (
      <div
        key={ticket.id}
        onClick={() => {
          markTicketAsSeen(ticket.id);
          setIsModalOpen(false);
          navigate(`/tickets/${ticket.id}`);
        }}
        className={`rounded-[13px] ${compact ? 'px-3 py-2.5' : 'p-3.5'} transition-all cursor-pointer border ${
          isNewReply
            ? 'bg-amber-50/90 border-amber-300/80 border-l-[3px] border-l-amber-500 hover:bg-amber-100/80'
            : isUnseen
              ? 'bg-blue-50/90 border-blue-200 hover:bg-blue-100/80'
              : 'bg-white/75 hover:bg-white/95 border-white/90 shadow-[0_2px_10px_rgba(190,24,93,0.06)]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold whitespace-nowrap ${getUrgentStatusPill(
                ticket.status
              )}`}
            >
              {formatTableTicketStatus(ticket.status)}
            </span>
            {isUnseen && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9.5px] font-bold bg-blue-600 text-white shrink-0">
                NEW
              </span>
            )}
            {isNewReply && (
              <span
                title="Customer reply / new comment"
                className="inline-flex items-center gap-1 px-1.5 py-[2px] rounded-full text-[9.5px] font-bold bg-amber-100 text-amber-800 border border-amber-300/80 leading-none shrink-0"
              >
                <MessageSquare className="h-2.5 w-2.5 shrink-0" strokeWidth={2.4} />
                <span>REPLY</span>
              </span>
            )}
          </div>
          {ticket.sla_status && (
            <span
              className={`text-[10.5px] font-bold whitespace-nowrap shrink-0 ${
                ticket.sla_status.toLowerCase() === 'breached'
                  ? 'text-[#dc2626]'
                  : 'text-[#e11d48]'
              }`}
            >
              SLA: {ticket.sla_status}
            </span>
          )}
        </div>

        <div className="mt-2 flex items-center gap-1.5 min-w-0">
          <span className="text-[12px] font-bold text-[#2563eb] shrink-0 tabular-nums">
            #{ticket.ticket_number}
          </span>
          <span className="dash-text-primary text-[12px] font-semibold text-slate-900 truncate">
            {ticket.subject}
          </span>
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500 dash-text-secondary">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" strokeWidth={2} />
            <span>{createdLabel}</span>
          </span>
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="dash-urgent-card rounded-[18px] p-4 sm:p-5 flex flex-col h-full min-h-[270px]">
        {/* Header — kept strictly on one single line */}
        <div className="flex items-center justify-between gap-2 pb-3">
          <h2 className="text-[14px] font-bold text-[#c81e3a] flex items-center gap-1.5 tracking-tight whitespace-nowrap shrink-0">
            <Zap className="h-4 w-4 text-[#e11d48] fill-[#e11d48] shrink-0" />
            <span>Urgent Tickets</span>
          </h2>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#e11d48] hover:text-[#be123c] transition-colors whitespace-nowrap shrink-0"
          >
            View All
            <ArrowRight className="h-3 w-3" strokeWidth={2.5} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 flex flex-col justify-between">
          {isLoading ? (
            <div className="flex-1 flex items-center justify-center py-8">
              <Loader variant="dots" size="sm" text="Loading urgent..." minHeight="py-2" />
            </div>
          ) : displayedTickets.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6 px-2">
              {emptyIllustration ? (
                <img src={emptyIllustration} alt="No urgent tickets" className="mx-auto mb-3 w-28" />
              ) : (
                <div className="h-11 w-11 rounded-2xl bg-white/75 flex items-center justify-center mb-2.5 shadow-sm">
                  <Zap className="h-5 w-5 text-rose-400" />
                </div>
              )}
              <p className="text-[13px] font-semibold text-slate-700 dash-text-primary">No urgent tickets</p>
              <p className="text-[11px] text-slate-500 dash-text-secondary mt-0.5">
                All critical issues are under control.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-2.5">
                {displayedTickets.map(ticket => renderTicketItem(ticket, true))}
              </div>
              <div className="mt-3 pt-2.5 border-t border-rose-200/60 dark:border-rose-400/20 flex items-center justify-between gap-2 text-[11px] font-medium text-rose-700/80 dark:text-rose-200/75">
                <span className="truncate">
                  {tickets.length} critical {tickets.length === 1 ? 'ticket' : 'tickets'} active
                </span>
                {tickets.length > displayedTickets.length && (
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(true)}
                    className="font-semibold text-[#e11d48] hover:text-[#be123c] whitespace-nowrap shrink-0"
                  >
                    +{tickets.length - displayedTickets.length} more
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Modal: Full Urgent Ticket List */}
      {isModalOpen && (
        <div
          className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px] flex items-center justify-center z-50 p-4"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="dash-card bg-white rounded-2xl shadow-2xl border border-slate-200/80 w-full max-w-3xl max-h-[82vh] flex flex-col overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-6 py-4 flex items-center justify-between border-b border-rose-100 bg-gradient-to-r from-[#fff1f3] to-[#f8ecfb]">
              <h2 className="text-lg font-bold text-[#b91c1c] flex items-center gap-2">
                <Zap className="h-5 w-5 text-[#e11d48] fill-[#e11d48]" />
                All Urgent Tickets ({tickets.length})
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-white/70 transition-colors"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 bg-slate-50/40">
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <Loader variant="dots" size="sm" text="Loading urgent tickets..." minHeight="py-6" />
                </div>
              ) : tickets.length === 0 ? (
                <p className="text-slate-500 text-center py-8 text-sm">No urgent tickets found</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {tickets.map(ticket => renderTicketItem(ticket, false))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default UrgentTicketCard;
