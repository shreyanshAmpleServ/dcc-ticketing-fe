import { Clock, MessageSquare, ShieldAlert, User, UserCheck, ArrowUpRight } from 'lucide-react';
import moment from 'moment';
import React from 'react';
import { Link } from 'react-router-dom';
import { Ticket } from 'types';
import { getZendeskStatusBadgeClass } from 'utils/formatTicketStatus';
import { isSpamTicket } from 'utils/ticketTags';

interface TicketPreviewPopoverProps {
  ticket: Ticket | null;
}

const getStatusBadgeClasses = (status?: string) => getZendeskStatusBadgeClass(status);

const getSlaBadgeClasses = (sla?: string | null) => {
  switch ((sla || '').toLowerCase()) {
    case 'breached':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'within':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'met':
      return 'bg-violet-50 text-violet-700 border-violet-200';
    default:
      return 'bg-slate-50 text-slate-600 border-slate-200';
  }
};

const htmlToPlainText = (html: string = ''): string => {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
};

const truncateWords = (text: string, maxWords: number) => {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(' ');
  return words.slice(0, maxWords).join(' ') + '...';
};

const TicketPreviewPopover: React.FC<TicketPreviewPopoverProps> = ({ ticket }) => {
  if (!ticket) return null;

  const customerName = ticket.customers
    ? `${ticket.customers.first_name || ''} ${ticket.customers.last_name || ''}`.trim()
    : ticket.customer_name || 'Unknown Customer';

  const agentName = ticket.agents_user
    ? `${ticket.agents_user.first_name || ''} ${ticket.agents_user.last_name || ''}`.trim()
    : ticket.users
    ? `${ticket.users.first_name || ''} ${ticket.users.last_name || ''}`.trim()
    : '';

  const rawDescription = ticket.sort_description || ticket.email_body_text || ticket.description || '';
  const descriptionText = truncateWords(htmlToPlainText(rawDescription), 40);

  const latestComment = ticket.ticket_comments?.[0];
  const rawComment = ticket.sort_comment || latestComment?.comment_text || '';
  const commentText = truncateWords(htmlToPlainText(rawComment), 32);
  const commentDate = latestComment?.created_at;
  const latestCommentType = String(latestComment?.comment_type || '').trim().toLowerCase();
  const isLatestCommentFromCustomer =
    Boolean(latestComment) &&
    latestComment?.is_internal !== true &&
    latestCommentType !== 'system' &&
    latestCommentType !== 'internal' &&
    (Boolean(latestComment?.customer_id || latestComment?.ticket_comment_customers?.id) ||
      ((latestCommentType === 'email' || latestCommentType === 'email_reply') &&
        !latestComment?.user_id));

  const priorityLabel = ticket.sla_priority?.priority;

  return (
    <div className="w-[340px] sm:w-[440px] md:w-[480px] max-w-[calc(100vw-2rem)] rounded-xl bg-white border border-slate-200/90 shadow-2xl ring-1 ring-black/5 overflow-hidden">
      {/* Header Strip */}
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-slate-50/90 border-b border-slate-200/80">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-white text-slate-700 border border-slate-200 shadow-2xs">
            #{ticket.ticket_number}
          </span>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${getStatusBadgeClasses(
              ticket.status
            )}`}
          >
            {ticket.status}
          </span>
          {isSpamTicket(ticket) && (
            <span
              title="Fetched from Spam folder"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200"
            >
              <ShieldAlert className="w-3 h-3" />
              Spam
            </span>
          )}
          {ticket.sla_status && (
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${getSlaBadgeClasses(
                ticket.sla_status
              )}`}
            >
              SLA: {ticket.sla_status}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0 text-[11px] text-slate-500">
          {priorityLabel && (
            <span className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700 font-medium">{priorityLabel}</span>
          )}
          {ticket.created_at && (
            <span className="inline-flex items-center gap-1 text-slate-400">
              <Clock className="w-3 h-3" />
              {moment(ticket.created_at).fromNow()}
            </span>
          )}
        </div>
      </div>

      {/* Main Body */}
      <div className="px-4 py-3 space-y-2.5">
        <div>
          <h4 className="text-sm font-semibold text-slate-900 leading-snug break-words">{ticket.subject}</h4>
          {descriptionText && (
            <p className="mt-1 text-xs text-slate-600 leading-relaxed line-clamp-3 break-words">{descriptionText}</p>
          )}
        </div>

        {/* Latest Comment */}
        {commentText && (
          <div
            className={`rounded-lg border px-3 py-2 space-y-1 ${
              isLatestCommentFromCustomer
                ? 'bg-amber-50/80 border-amber-200'
                : 'bg-sky-50/70 border-sky-100'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                  isLatestCommentFromCustomer ? 'text-amber-800' : 'text-sky-700'
                }`}
              >
                <MessageSquare className="w-3 h-3" />
                {isLatestCommentFromCustomer ? 'Customer reply' : 'Latest comment'}
              </span>
              {commentDate && (
                <span className="text-[11px] text-slate-400">
                  {moment(commentDate).calendar(null, {
                    sameDay: '[Today] hh:mm A',
                    lastDay: '[Yesterday] hh:mm A',
                    lastWeek: 'DD/MM/YYYY hh:mm A',
                    sameElse: 'DD/MM/YYYY hh:mm A'
                  })}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-700 leading-relaxed line-clamp-3 break-words">{commentText}</p>
          </div>
        )}
      </div>

      {/* Footer Metadata & Action */}
      <div className="flex items-center justify-between gap-3 px-4 py-2 bg-slate-50/70 border-t border-slate-100 text-[11px] text-slate-500">
        <div className="flex items-center gap-3 min-w-0 truncate">
          <span className="inline-flex items-center gap-1 truncate" title={customerName}>
            <User className="w-3 h-3 text-slate-400 shrink-0" />
            <span className="truncate">{customerName || 'Unknown'}</span>
          </span>
          <span className="inline-flex items-center gap-1 truncate" title={agentName || 'Unassigned'}>
            <UserCheck className="w-3 h-3 text-slate-400 shrink-0" />
            <span className="truncate">{agentName || 'Unassigned'}</span>
          </span>
        </div>
        <Link
          to={`/tickets/${ticket.id}`}
          className="inline-flex items-center gap-0.5 font-medium text-blue-600 hover:text-blue-700 shrink-0"
        >
          Open
          <ArrowUpRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
};

export default TicketPreviewPopover;
