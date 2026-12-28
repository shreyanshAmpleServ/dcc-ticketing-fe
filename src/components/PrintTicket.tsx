import { User } from 'lucide-react';
import moment from 'moment';
import { supportLevelOptions } from 'pages/Ticket/ManageTickets';
import { sanitizeHtml, sanitizeSafeHref } from 'utils/sanitizeHtml';

interface PrintTicketProps {
  ticket: any;
  conversations: any[];
  includeInternal?: boolean;
}

// const stripHtml = (html = '') =>
//   html
//     .replace(/<[^>]*>/g, '')
//     .replace(/&nbsp;/g, ' ')
//     .trim();

export default function PrintTicket({ ticket, conversations, includeInternal = false }: PrintTicketProps) {
  if (!ticket) return null;

  const isInternalComment = (c: any) =>
    c?.is_internal === true || (c?.comment_type || '').toLowerCase() === 'internal';
  const isSystemComment = (c: any) =>
    (c?.comment_type || '').toLowerCase() === 'system';

  const printableComments = (conversations || [])
    .filter(c => !isSystemComment(c) && (includeInternal || !isInternalComment(c)))
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

  const parseAttachments = (data: any): string[] => {
    try {
      if (typeof data === 'string') return JSON.parse(data);
      if (Array.isArray(data)) return data;
    } catch {}
    return [];
  };
  return (
    <>
      <style>{`
        @media print {
          @page {
            size: A4;
            margin: 1mm;
          }
          
          * {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }

          body {
            background: #fff;
            color: #1a1a1a;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            line-height: 1.6;
            font-size: 11pt;
          }

          .print-wrapper {
            max-width: 100%;
            padding:10px;
          }

          /* Header Styling */
          .print-header {
            border-bottom: 3px solid #2563eb;
            padding-bottom: 16px;
            margin-bottom: 24px;
          }

          .print-header h1 {
            font-size: 24pt;
            font-weight: 700;
            margin: 0 0 8px 0;
            color: #1a1a1a;
            letter-spacing: -0.02em;
          }

          .subject {
            font-size: 13pt;
            color: #4b5563;
            margin: 0;
            font-weight: 500;
          }

          /* Meta Information Grid */
          .print-meta {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 12px 32px;
            margin: 24px 0;
            padding: 20px;
            background: #f8fafc;
            border-radius: 6px;
            border: 1px solid #e2e8f0;
          }

          .print-meta > div {
            font-size: 10.5pt;
            display: flex;
            gap: 8px;
          }

          .print-meta strong {
            color: #475569;
            font-weight: 600;
            min-width: 110px;
          }

          .print-meta span {
            color: #1e293b;
          }

          /* Section Styling */
          .print-section {
            margin-top: 24px;
          }

          .print-section h2 {
            font-size: 14pt;
            font-weight: 700;
            color: #1e293b;
            border-bottom: 2px solid #e2e8f0;
            padding-bottom: 8px;
            margin-bottom: 12px;
            letter-spacing: -0.01em;
          }

          .print-section .description-content {
            padding: 12px 16px;
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 4px;
            font-size: 10.5pt;
            line-height: 1.6;
            margin-bottom: 0;
          }

          .print-section .description-content p {
            margin: 0 0 8px 0;
          }

          .print-section .description-content p:last-child {
            margin-bottom: 0;
          }

          /* Comment Styling */
          .comment {
            margin-bottom: 16px;
            padding: 14px;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            background: #ffffff;
            page-break-inside: avoid;
          }
          
          .comment:first-child {
            margin-top: 0;
          }

          .comment.internal {
            background: #fef3c7;
            border-color: #fcd34d;
          }

          .comment-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 10px;
            padding-bottom: 8px;
            border-bottom: 1px solid #e2e8f0;
            font-size: 10pt;
            flex-wrap: wrap;
            gap: 8px;
          }
          .comment-header-user {
            display: flex;
            align-items: center;
            margin-bottom: 10px;
            padding-bottom: 8px;
            border-bottom: 1px solid #e2e8f0;
            font-size: 10pt;
            flex-wrap: wrap;
            gap: 10px;
          }

          .comment-author {
            font-weight: 700;
            color: #1e293b;
            font-size: 11pt;
          }

          .comment-date {
            color: #64748b;
            font-size: 9.5pt;
          }

          .badge {
            background: #f59e0b;
            color: #fff;
            padding: 3px 10px;
            font-size: 8.5pt;
            border-radius: 12px;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.02em;
          }
          .badge-public {
            background: #06690b;
            color: #fff;
            padding: 3px 10px;
            font-size: 8.5pt;
            border-radius: 12px;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.02em;
          }

          .comment-body {
            font-size: 10.5pt;
            line-height: 1.6;
            color: #334155;
          }

          .comment-body p {
            margin: 0 0 6px 0;
          }

          .comment-body p:last-child {
            margin-bottom: 0;
          }
          
          .comment-body br {
            content: "";
            display: block;
            margin: 6px 0;
          }

          /* Attachments */
          .attachments {
            margin-top: 12px;
            padding: 12px;
            background: #f1f5f9;
            border-radius: 4px;
            font-size: 9.5pt;
          }

          .attachments strong {
            display: block;
            margin-bottom: 6px;
            color: #475569;
            font-size: 10pt;
          }

          .attachments ul {
            margin: 0;
            padding-left: 20px;
            list-style-type: circle;
          }

          .attachments li {
            margin-bottom: 4px;
            color: #64748b;
          }

          .attachments a {
            color: #2563eb;
            text-decoration: none;
            word-break: break-all;
          }

          /* Footer */
          .print-footer {
            margin-top: 48px;
            padding-top: 16px;
            border-top: 2px solid #e2e8f0;
            text-align: center;
            font-size: 9pt;
            color: #94a3b8;
          }

          .page-break {
            page-break-after: always;
          }

          /* Typography improvements */
          strong {
            font-weight: 600;
          }

          .mail-description img {
            max-width: 100% !important;
            height: auto;
            object-fit: contain !important;
            margin: auto;
          }

          .mail-description table {
            border-collapse: collapse;
            width: 100%;
          }

          .mail-description table td,
          .mail-description table th {
            border: 1px solid #e2e8f0;
            padding: 8px;
          }
        }

        /* Screen preview styles */
        @media screen {
          .print-wrapper {
            max-width: 210mm;
            margin: 20px auto;
            padding: 24px;
            background: white;
            box-shadow: 0 0 20px rgba(0,0,0,0.1);
          }
        }
      `}</style>

      <div className="print-wrapper">
        {/* HEADER */}
        <header className="print-header">
          <h1>Ticket #{ticket.ticket_number}</h1>
          <p className="subject">{ticket.subject}</p>
        </header>

        {/* META */}
        <section className="print-meta">
          <div>
            <strong>Status:</strong>
            <span>{ticket.status}</span>
          </div>
          <div>
            <strong>Priority:</strong>
            <span>{ticket.sla_priority?.priority || 'N/A'}</span>
          </div>
          <div>
            <strong>Source:</strong>
            <span>{ticket.source}</span>
          </div>
          {includeInternal && (
            <div>
              <strong>SLA Status:</strong>
              <span>{ticket?.sla_status || ''}</span>
            </div>
          )}

          <div>
            <strong>Support Type:</strong>
            <span>{ticket?.categories?.category_name || ''}</span>
          </div>

          <div>
            <strong>Support Level:</strong>
            <span>{supportLevelOptions.find(o => o.id == ticket.support_level_id)?.lavel_name || 'N/A'}</span>
          </div>

          <div>
            <strong>Customer:</strong>
            <span>
              {ticket?.customers ? ticket?.customers?.first_name + ' ' + ticket?.customers?.last_name : 'N/A'}
            </span>
          </div>
          <div>
            <strong>Assigned Agent:</strong>
            <span>
              {ticket?.agents_user
                ? ticket?.agents_user?.first_name + ' ' + ticket?.agents_user?.last_name
                : 'Unassigned'}
            </span>
          </div>
          <div>
            <strong>Requester:</strong>
            <span>
              {ticket?.customer_name
                ? ticket?.customer_name
                : (ticket?.customers?.first_name || '') + ' ' + (ticket?.customers?.last_name || '')}
            </span>
          </div>
          <div>
            <strong>Created At:</strong>
            <span>
              {moment(ticket.created_at).calendar(null, {
                sameDay: '[Today] h:mm A',
                lastDay: '[Yesterday] h:mm A',
                lastWeek: 'D MMM',
                sameElse: 'D MMM'
              })}
            </span>
          </div>
        </section>

        {/* DESCRIPTION */}
        <section className="print-section">
          <h2>Description</h2>
          <div
            className="description-content comment-body mail-description "
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(ticket?.description || 'No description provided.') }}
          />
        </section>

        {/* CONVERSATION */}
        <section className="print-section">
          <h2>
            Conversation ({printableComments.length} {printableComments.length === 1 ? 'message' : 'messages'})
          </h2>

          {printableComments.length === 0 ? (
            <p style={{ color: '#64748b', fontStyle: 'italic' }}>No conversation history available.</p>
          ) : (
            printableComments.map(
              (c: any, idx: number) =>
                !isSystemComment(c) && (
                  <div key={idx} className={`comment ${isInternalComment(c) ? 'internal' : 'public'}`}>
                    <div className="comment-header">
                      <div className="comment-header-user">
                        {c?.ticket_comment_customers ? (
                          !c?.ticket_comment_customers?.image_url && <User className="h-4 w-4 text-gray-600" />
                        ) : c?.ticket_comment_users?.avatar ? (
                          <img
                            src={c?.ticket_comment_users?.avatar}
                            alt="avatar"
                            className="h-8 w-8 rounded-full object-cover"
                          />
                        ) : (
                          <User className="h-4 w-4 text-gray-600" />
                        )}
                        <span className="comment-author">
                          {c.ticket_comment_customers
                            ? `${c.ticket_comment_customers.first_name} ${c.ticket_comment_customers.last_name}`
                            : `${c.ticket_comment_users?.first_name || ''} ${
                                c.ticket_comment_users?.last_name || ''
                              }`.trim() || 'Unknown User'}
                        </span>
                        <span className="comment-date">{moment(c.created_at).calendar()}</span>
                      </div>
                      {isInternalComment(c) ? (
                        <span className="badge">Internal</span>
                      ) : (
                        <span className="badge-public">Public</span>
                      )}
                    </div>

                    <div
                      className="comment-body mail-description hide-scroller"
                      dangerouslySetInnerHTML={{ __html: sanitizeHtml(c?.comment_text || '') }}
                    />

                    {/* Attachments */}
                    {parseAttachments(c.attachment_urls).length > 0 && (
                      <div className="attachments">
                        <strong>📎 Attachments:</strong>
                        <ul>
                          {parseAttachments(c.attachment_urls).map((url: string, i: number) => (
                            <li key={i}>
                              <a href={sanitizeSafeHref(url)} rel="noopener noreferrer">{url.split('/').pop()}</a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <hr />
                  </div>
                )
            )
          )}
        </section>

        {/* FOOTER */}
        <footer className="print-footer">
          <p>
            Generated on {new Date().toLocaleString()} • This document is a printed record of Ticket #
            {ticket.ticket_number}
          </p>
        </footer>
      </div>
    </>
  );
}
