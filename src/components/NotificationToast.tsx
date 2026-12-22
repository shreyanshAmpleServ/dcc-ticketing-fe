import { ArrowUpRight, Clock, Globe, Mail, User, X } from 'lucide-react';
import React from 'react';
import {
  formatNotificationFullDateTime,
  formatNotificationMessage,
  formatNotificationTimeAgo,
  getNotificationMeta,
  NotificationIconBadge
} from './NotificationMeta';

export interface NotificationToastProps {
  visible: boolean;
  type?: string | null;
  title: string;
  subtitle?: string;
  ticketNumber?: string | number | null;
  source?: string | null;
  customer?: string | null;
  createdAt?: Date | string | null;
  actionLabel?: string;
  durationMs?: number;
  onView?: () => void;
  onDismiss: () => void;
}

function getSourceIcon(source?: string | null) {
  const normalized = (source || '').toLowerCase();
  if (normalized.includes('mail') || normalized.includes('email')) {
    return <Mail className="h-3 w-3 shrink-0" strokeWidth={2} />;
  }
  return <Globe className="h-3 w-3 shrink-0" strokeWidth={2} />;
}

const NotificationToast: React.FC<NotificationToastProps> = ({
  visible,
  type,
  title,
  subtitle,
  ticketNumber,
  source,
  customer,
  createdAt,
  actionLabel = 'View',
  durationMs = 6000,
  onView,
  onDismiss
}) => {
  const meta = getNotificationMeta(type);
  const cleanedSubtitle = formatNotificationMessage(subtitle);
  const timeLabel = createdAt ? formatNotificationTimeAgo(createdAt, true) : 'Just now';
  const fullTimeLabel = createdAt ? formatNotificationFullDateTime(createdAt) : 'Just now';
  const displayTicketNo =
    ticketNumber !== undefined && ticketNumber !== null && String(ticketNumber).trim() !== ''
      ? String(ticketNumber).replace(/^#/, '')
      : null;

  return (
    <div
      role="status"
      aria-live="polite"
      onClick={onView}
      className={`group relative w-[372px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-md pointer-events-auto transition-shadow duration-200 ${
        onView ? 'cursor-pointer hover:border-slate-300' : ''
      } ${visible ? 'animate-toast-enter' : 'animate-toast-leave'}`}
      style={{
        boxShadow:
          '0 20px 40px -12px rgba(15, 23, 42, 0.18), 0 6px 16px -4px rgba(15, 23, 42, 0.08), 0 0 0 1px rgba(15, 23, 42, 0.02)'
      }}
    >
      {/* Left semantic accent bar */}
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-[3.5px]"
        style={{ backgroundColor: meta.accentColor }}
      />

      <div className="pl-4 pr-3.5 pt-3 pb-3">
        {/* Top metadata row */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold tracking-tight border whitespace-nowrap ${meta.badgeClass}`}
            >
              {meta.pulse && (
                <span className="relative flex h-1.5 w-1.5 shrink-0">
                  <span
                    className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
                    style={{ backgroundColor: meta.accentColor }}
                  />
                  <span
                    className="relative inline-flex rounded-full h-1.5 w-1.5"
                    style={{ backgroundColor: meta.accentColor }}
                  />
                </span>
              )}
              {meta.label}
            </span>

            {displayTicketNo && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/80 text-[11px] font-semibold tabular-nums whitespace-nowrap">
                #{displayTicketNo}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onDismiss();
              }}
              aria-label="Dismiss notification"
              className="p-1 -mr-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 active:bg-slate-200/70 transition-colors"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2.25} />
            </button>
          </div>
        </div>

        {/* Main content row */}
        <div className="flex items-start gap-3">
          <NotificationIconBadge type={type} size="md" />
          <div className="flex-1 min-w-0 pt-0.5">
            <p className="text-[13.5px] font-semibold text-slate-900 leading-snug line-clamp-1 break-words">
              {title}
            </p>
            {customer ? (
              <div className="mt-1 flex items-center gap-1.5 text-[12px] text-slate-500 min-w-0">
                <User className="h-3 w-3 text-slate-400 shrink-0" strokeWidth={2} />
                <span className="truncate font-medium text-slate-600">{customer}</span>
              </div>
            ) : cleanedSubtitle ? (
              <p className="mt-0.5 text-[12.5px] text-slate-500 leading-snug line-clamp-2 break-words">
                {cleanedSubtitle}
              </p>
            ) : null}
          </div>
        </div>

        {/* Footer row */}
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {source ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 text-slate-500 border border-slate-200/70 text-[11px] font-medium truncate">
                {getSourceIcon(source)}
                <span className="truncate">{source}</span>
              </span>
            ) : (
              <span className="text-[10.5px] text-slate-400 truncate">DoubleClick Support</span>
            )}
            <span className="h-3 w-px bg-slate-200 shrink-0" aria-hidden="true" />
            <span
              title={fullTimeLabel}
              className="inline-flex items-center gap-1 text-[10.5px] font-medium text-slate-400 tabular-nums whitespace-nowrap shrink-0"
            >
              <Clock className="h-2.5 w-2.5 shrink-0" strokeWidth={2} />
              {timeLabel}
            </span>
          </div>

          {onView && (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onView();
              }}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-all duration-150 active:scale-[0.97] shrink-0 ${meta.buttonClass}`}
            >
              {actionLabel}
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.25} />
            </button>
          )}
        </div>
      </div>

      {/* Auto-dismiss progress bar */}
      {durationMs > 0 && (
        <div className="h-[2.5px] w-full bg-slate-100 overflow-hidden" aria-hidden="true">
          <div
            className={`h-full origin-left ${meta.progressClass} opacity-75 animate-toast-progress group-hover:[animation-play-state:paused]`}
            style={{ animationDuration: `${durationMs}ms` }}
          />
        </div>
      )}
    </div>
  );
};

export default NotificationToast;
