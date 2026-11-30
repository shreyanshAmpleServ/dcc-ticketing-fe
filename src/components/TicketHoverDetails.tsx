import { Typography } from '@mui/joy';
import moment from 'moment';
import React from 'react';
import { Ticket } from 'types'; // <-- your existing ticket type

interface TicketPreviewPopoverProps {
  ticket: Ticket | null;
}

const TicketPreviewPopover: React.FC<TicketPreviewPopoverProps> = ({ ticket }) => {
  if (!ticket) return null;
  const popref = React.useRef<HTMLDivElement>(null);

  // console.log('Rendering TicketPreviewPopover for ticket:', popref.current?.offsetHeight);
  // const customerName = ticket.customers
  //   ? `${ticket.customers.first_name} ${ticket.customers.last_name}`
  //   : ticket.customer_name || 'Unknown';
  const getShortDescription = () => {
    const text = ticket?.sort_description || ticket?.email_body_text || '';

    const words = text.trim().split(/\s+/);

    // If more than 50 words → return first 30 words + "..."
    if (words.length > 50) {
      return words.slice(0, 50).join(' ') + '...';
    }

    return text;
  };
  const htmlToPlainText = (html: string = ''): string => {
    if (!html) return '';

    const div = document.createElement('div');
    div.innerHTML = html;

    return (div.textContent || '').replace(/\s+/g, ' ').trim();
  };
  const rawHtml = ticket.ticket_comments?.[0]?.comment_text || '';
  const plainText = htmlToPlainText(rawHtml);
  const words = plainText.split(' ').filter(Boolean);
  const hasMinWords = words.length >= 30;
  const getFirstNWords = (text: string, count: number) => text.split(' ').slice(0, count).join(' ');

  // console.log('Anta  : ', rawHtml, plainText, words, hasMinWords, getFirstNWords(plainText, 30));
  return (
    <div ref={popref} className="lg:w-[40vw] w-80  p-4 rounded-lg shadow-2xl bg-white border border-gray-200 space-y-1">
      {/* Ticket Status */}
      <span className="px-2 py-1 text-xs rounded-full bg-red-100 text-red-700 font-medium">{ticket.status}</span>

      {/* Ticket ID */}
      {/* <Typography level="body-sm" fontWeight="lg">
        Ticket #{ticket.ticket_number}
      </Typography> */}

      {/* Subject */}
      <Typography level="body-sm" fontWeight="base" className="!text-black !font-semibold !leading-4 !break-words">
        {ticket.subject}
      </Typography>

      {/* Description / Body Preview */}
      <Typography className="!text-gray-700 !text-xs line-clamp-3">{getShortDescription()}</Typography>

      {/* Latest Comment */}
      {(ticket?.sort_comment || ticket?.ticket_comments?.length > 0) && (
        <div className="mt-2 border-t pt-2">
          <Typography level="body-xs" className="!text-sky-600 !text-sm">
            Latest comment
          </Typography>
          <Typography level="body-sm" className="line-clamp">
            {ticket?.sort_comment ? (
              ticket?.sort_comment
            ) : ticket.ticket_comments?.[0]?.comment_text ? (
              // <p
              //   className="mt-2 text-sm mail-description hide-scroller text-gray-700 whitespace-pre-wrap"
              //   dangerouslySetInnerHTML={{ __html: ticket.ticket_comments?.[0]?.comment_text || '' }}
              // />
              hasMinWords ? (
                <p className="!text-gray-600 !text-xs line-clamp-3 whitespace-pre-wrap">
                  {getFirstNWords(plainText, 30)}...
                </p>
              ) : (
                <p className="!text-gray-600 !text-xs line-clamp-3 whitespace-pre-wrap">{plainText}</p>
              )
            ) : (
              ''
            )}
          </Typography>
          {ticket.ticket_comments && (
            <div className="!text-end !text-xs !text-gray-400">
              {ticket.ticket_comments?.[0]?.created_at
                ? moment(ticket.ticket_comments[0].created_at).calendar(null, {
                    sameDay: '[Today] hh:mm A',
                    lastDay: '[Yesterday] hh:mm A',
                    lastWeek: 'DD/MM/YYYY hh:mm A',
                    sameElse: 'DD/MM/YYYY hh:mm A'
                  })
                : '-'}
            </div>
          )}
        </div>
      )}

      {/* Footer */}
      {/* <div className="flex justify-between items-center pt-2">
        <Typography level="body-xs" className="text-gray-500">
          {customerName}
        </Typography>

        <Link to={`/tickets/${ticket.id}`} className="text-blue-600 text-xs underline hover:text-blue-800">
          View ticket →
        </Link>
      </div> */}
    </div>
  );
};

export default TicketPreviewPopover;
