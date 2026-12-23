import { ArrowUpRight, Clock, Globe, Mail, User, X } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { useIsPhoneView } from 'utils/mobileView';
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
  const isPhone = useIsPhoneView();
  const meta = getNotificationMeta(type);
  const cleanedSubtitle = formatNotificationMessage(subtitle);
  const timeLabel = createdAt ? formatNotificationTimeAgo(createdAt, true) : 'now';
  const desktopTimeLabel = createdAt ? formatNotificationTimeAgo(createdAt, true) : 'Just now';
  const fullTimeLabel = createdAt ? formatNotificationFullDateTime(createdAt) : 'Just now';
  const displayTicketNo =
    ticketNumber !== undefined && ticketNumber !== null && String(ticketNumber).trim() !== ''
      ? String(ticketNumber).replace(/^#/, '')
      : null;

  // Touch swipe-to-dismiss state for Android heads-up notification behavior on small screens
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const didSwipeRef = useRef<boolean>(false);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!isPhone) return;
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    didSwipeRef.current = false;
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!isPhone || !touchStartRef.current) return;
    const touch = e.touches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
      didSwipeRef.current = true;
    }
    // Allow upward swipe cleanly; resist downward pull slightly like Android heads-up banners
    const clampedY = dy < 0 ? dy : Math.min(dy * 0.25, 16);
    setDragOffset({ x: dx, y: clampedY });
  };

  const handleTouchEnd = () => {
    if (!isPhone || !touchStartRef.current) return;
    const { x, y } = dragOffset;
    touchStartRef.current = null;
    setIsDragging(false);

    if (y < -40 || Math.abs(x) > 85) {
      onDismiss();
      return;
    }
    setDragOffset({ x: 0, y: 0 });
  };

  const handleCardClick = () => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    onView?.();
  };

  // Android Material You heads-up banner on small screens (< 768px)
  if (isPhone) {
    const dragOpacity = isDragging
      ? Math.max(0.25, 1 - Math.max(Math.abs(dragOffset.x) / 220, Math.abs(Math.min(dragOffset.y, 0)) / 95))
      : undefined;
    const { Icon } = meta;

    return (
      <div
        role="status"
        aria-live="polite"
        onClick={handleCardClick}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className={`relative w-full max-w-[420px] overflow-hidden rounded-[22px] border border-slate-200/80 bg-white/[0.97] backdrop-blur-xl pointer-events-auto touch-none select-none ${
          visible ? 'animate-android-notif-enter' : 'animate-android-notif-leave'
        } ${onView ? 'active:scale-[0.985]' : ''}`}
        style={{
          transform:
            dragOffset.x !== 0 || dragOffset.y !== 0
              ? `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`
              : undefined,
          opacity: dragOpacity,
          transition: isDragging ? 'none' : 'transform 0.2s cubic-bezier(0.2, 0.9, 0.3, 1), opacity 0.2s ease',
          boxShadow:
            '0 14px 34px -8px rgba(15, 23, 42, 0.22), 0 4px 12px -2px rgba(15, 23, 42, 0.1), 0 0 0 0.5px rgba(15, 23, 42, 0.04)'
        }}
      >
        <div className="px-3.5 py-3 flex items-start gap-3">
          {/* Circular Material You icon badge */}
          <span
            className="relative h-10 w-10 rounded-full flex items-center justify-center shrink-0 mt-0.5"
            style={{ backgroundColor: `${meta.accentColor}16` }}
          >
            <Icon className="h-[19px] w-[19px]" style={{ color: meta.accentColor }} strokeWidth={2.1} />
            {meta.pulse && (
              <span
                className="absolute top-0.5 right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-[#141b36]"
                style={{ backgroundColor: meta.accentColor }}
              />
            )}
          </span>

          {/* Compact Android notification body */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0 text-[11px] leading-none text-slate-500">
                <span className="font-semibold truncate" style={{ color: meta.accentColor }}>
                  {meta.label}
                </span>
                {displayTicketNo && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">•</span>
                    <span className="font-medium text-slate-500 tabular-nums shrink-0">
                      #{displayTicketNo}
                    </span>
                  </>
                )}
                <span className="text-slate-300" aria-hidden="true">•</span>
                <span title={fullTimeLabel} className="text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                  {timeLabel}
                </span>
              </div>

              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  onDismiss();
                }}
                aria-label="Dismiss notification"
                className="p-1 -m-1 rounded-full text-slate-400 active:bg-slate-100 active:text-slate-700 shrink-0"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2.3} />
              </button>
            </div>

            <p className="mt-1 text-[13.5px] font-semibold text-slate-900 leading-snug line-clamp-1 break-words">
              {title}
            </p>

            {customer ? (
              <p className="mt-0.5 text-[12.5px] text-slate-600 leading-snug truncate">{customer}</p>
            ) : cleanedSubtitle ? (
              <p className="mt-0.5 text-[12.5px] text-slate-600 leading-snug line-clamp-2 break-words">
                {cleanedSubtitle}
              </p>
            ) : null}

            {onView && (
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-[10px] font-medium text-slate-400">Swipe up to dismiss</span>
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    onView();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-semibold transition-colors active:scale-95"
                  style={{
                    color: meta.accentColor,
                    backgroundColor: `${meta.accentColor}14`
                  }}
                >
                  {actionLabel}
                  <ArrowUpRight className="h-3 w-3" strokeWidth={2.4} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Subtle auto-dismiss indicator */}
        {durationMs > 0 && (
          <div className="h-[2px] w-full bg-slate-100/90 overflow-hidden" aria-hidden="true">
            <div
              className="h-full origin-left opacity-70 animate-toast-progress"
              style={{
                backgroundColor: meta.accentColor,
                animationDuration: `${durationMs}ms`
              }}
            />
          </div>
        )}
      </div>
    );
  }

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
              {desktopTimeLabel}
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
