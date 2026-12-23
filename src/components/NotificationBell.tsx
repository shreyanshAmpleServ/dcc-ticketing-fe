import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  BellRing,
  Check,
  CheckCheck,
  Clock,
  Inbox,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { useNotifications } from 'context/NotificationContext';
import { useNavigate } from 'react-router-dom';
import { isNotificationSecureContext } from 'utils/webPush';
import {
  formatNotificationFullDateTime,
  formatNotificationMessage,
  formatNotificationTimeAgo,
  getNotificationMeta,
  NotificationIconBadge
} from './NotificationMeta';

interface Notification {
  id: number;
  user_id: number;
  type: string;
  title: string;
  message: string;
  ticket_id: number | null;
  read: boolean;
  sent_via: string | null;
  created_at: Date | string;
}

const NotificationBell: React.FC = () => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const {
    notifications = [],
    unreadCount = 0,
    markAsRead = async () => {},
    markTicketNotificationsRead = async () => {},
    markAllAsRead = async () => {},
    isLiveConnected = false,
    pushStatus,
    isEnablingPush,
    enablePushNotifications,
    sendTestNotification,
    soundEnabled,
    toggleNotificationSound
  } = useNotifications();
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const shadeHandleTouchStartY = useRef<number | null>(null);
  const navigate = useNavigate();

  const handleShadeTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (touch) shadeHandleTouchStartY.current = touch.clientY;
  };

  const handleShadeTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (shadeHandleTouchStartY.current === null) return;
    const endY = e.changedTouches[0]?.clientY ?? shadeHandleTouchStartY.current;
    if (shadeHandleTouchStartY.current - endY > 36) {
      setIsOpen(false);
    }
    shadeHandleTouchStartY.current = null;
  };

  useEffect(() => {
    if (!isOpen) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleNotificationClick = async (notification: Notification): Promise<void> => {
    if (notification.ticket_id) {
      void markTicketNotificationsRead(notification.ticket_id);
      navigate(`/tickets/${notification.ticket_id}`);
      setIsOpen(false);
      return;
    }

    if (!notification.read) {
      await markAsRead(notification.id);
    }
  };

  const visibleNotifications =
    activeTab === 'unread' ? notifications.filter(notification => !notification.read) : notifications;

  const badgeLabel = unreadCount > 99 ? '99+' : String(unreadCount);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className={`dash-header-surface relative h-10 w-10 sm:h-[42px] sm:w-[42px] rounded-full flex items-center justify-center transition-all duration-150 border ${
          isOpen
            ? 'bg-indigo-50 text-indigo-600 border-indigo-200 ring-2 ring-indigo-200/70 dark:bg-indigo-500/20 dark:text-indigo-200 dark:border-indigo-400/40 dark:ring-indigo-500/30'
            : 'bg-slate-50/90 text-slate-700 border-slate-200/90 hover:bg-slate-100 dark:hover:bg-[#1f294d]'
        }`}
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
        aria-expanded={isOpen}
      >
        <Bell className="h-[19px] w-[19px]" strokeWidth={2.2} />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[19px] h-[19px] px-1 bg-[#e11d48] text-white text-[10px] leading-none rounded-full flex items-center justify-center font-bold tabular-nums ring-2 ring-white dark:ring-[#0f1630] shadow-sm">
            {badgeLabel}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px] z-[55] sm:hidden"
            onClick={() => setIsOpen(false)}
          />
          <div
            className="fixed inset-x-0 top-0 pt-[env(safe-area-inset-top,0px)] max-h-[88dvh] rounded-b-[28px] bg-slate-100/95 backdrop-blur-xl z-[60] flex flex-col overflow-hidden animate-android-shade-enter sm:pt-0 sm:inset-x-auto sm:left-auto sm:right-0 sm:top-auto sm:absolute sm:mt-2.5 sm:w-[408px] sm:bg-white sm:rounded-2xl sm:border sm:border-slate-200/90 sm:max-h-[540px]"
            style={{
              boxShadow:
                '0 24px 48px -12px rgba(15, 23, 42, 0.24), 0 8px 20px -6px rgba(15, 23, 42, 0.1)'
            }}
          >
            {/* Header */}
            <div className="px-4 pt-3.5 pb-3 border-b border-slate-200/70 sm:border-slate-100 bg-white/95 sm:bg-white">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <h3 className="font-semibold text-slate-900 text-[15px] tracking-tight">Notifications</h3>
                  {unreadCount > 0 && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/70 tabular-nums">
                      {unreadCount} new
                    </span>
                  )}
                  <span
                    title={isLiveConnected ? 'Real-time updates connected' : 'Auto-sync polling active'}
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      isLiveConnected ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  />
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void markAllAsRead()}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11.5px] font-medium text-blue-600 hover:bg-blue-50 hover:text-blue-700 transition-colors"
                      title="Mark all as read"
                    >
                      <CheckCheck className="h-3.5 w-3.5" strokeWidth={2.2} />
                      <span className="hidden sm:inline">Read all</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={toggleNotificationSound}
                    className={`p-1.5 rounded-lg transition-colors ${
                      soundEnabled
                        ? 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                        : 'text-rose-500 bg-rose-50 hover:bg-rose-100'
                    }`}
                    title={soundEnabled ? 'Mute notification sound' : 'Unmute notification sound'}
                    aria-label={soundEnabled ? 'Mute notification sound' : 'Unmute notification sound'}
                  >
                    {soundEnabled ? (
                      <Volume2 className="h-4 w-4" strokeWidth={2} />
                    ) : (
                      <VolumeX className="h-4 w-4" strokeWidth={2} />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
                    aria-label="Close notifications"
                  >
                    <X className="h-4 w-4" strokeWidth={2.2} />
                  </button>
                </div>
              </div>

              {/* Quick filter pills */}
              {notifications.length > 0 && (
                <div className="mt-3 flex items-center gap-1 p-0.5 rounded-xl bg-slate-100 w-fit">
                  <button
                    type="button"
                    onClick={() => setActiveTab('all')}
                    className={`px-3 py-1 rounded-[10px] text-xs font-semibold transition-all ${
                      activeTab === 'all'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('unread')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[10px] text-xs font-semibold transition-all ${
                      activeTab === 'unread'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    Unread
                    {unreadCount > 0 && (
                      <span
                        className={`inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold tabular-nums ${
                          activeTab === 'unread'
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </span>
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Push notification banner */}
            {(pushStatus === 'default' || pushStatus === 'denied' || pushStatus === 'granted' || pushStatus === 'unsupported') && (
              <div
                className={`px-4 py-2.5 border-b flex items-center justify-between gap-3 ${
                  pushStatus === 'denied'
                    ? 'bg-amber-50/70 border-amber-100'
                    : pushStatus === 'granted'
                      ? 'bg-emerald-50/70 border-emerald-100'
                      : pushStatus === 'unsupported'
                        ? 'bg-slate-50 border-slate-200/80'
                        : 'bg-blue-50/60 border-blue-100'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${
                      pushStatus === 'denied'
                        ? 'bg-amber-100 text-amber-700'
                        : pushStatus === 'granted'
                          ? 'bg-emerald-100 text-emerald-700'
                          : pushStatus === 'unsupported'
                            ? 'bg-slate-200/80 text-slate-600'
                            : 'bg-blue-100 text-blue-600'
                    }`}
                  >
                    <BellRing className="h-3.5 w-3.5" strokeWidth={2.2} />
                  </span>
                  <p className="text-[11.5px] text-slate-700 leading-snug">
                    {pushStatus === 'denied'
                      ? 'Desktop popups are blocked. Allow Notifications in your browser site settings.'
                      : pushStatus === 'granted'
                        ? 'Desktop popups active when minimized or on another tab.'
                        : pushStatus === 'unsupported'
                          ? isNotificationSecureContext()
                            ? 'Desktop popups are not supported in this browser.'
                            : 'Desktop popups require HTTPS or localhost.'
                          : 'Enable desktop popups to get alerts even when minimized or in other apps.'}
                  </p>
                </div>
                {pushStatus === 'default' && (
                  <button
                    type="button"
                    onClick={enablePushNotifications}
                    disabled={isEnablingPush}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-[11.5px] font-semibold transition-colors shadow-sm"
                  >
                    {isEnablingPush ? 'Enabling...' : 'Enable'}
                  </button>
                )}
                {pushStatus === 'granted' && (
                  <button
                    type="button"
                    onClick={() => void sendTestNotification()}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11.5px] font-semibold transition-colors"
                  >
                    Test
                  </button>
                )}
              </div>
            )}

            {/* List */}
            <div className="overflow-y-auto flex-1 overscroll-contain mention-scroll p-2.5 sm:p-0">
              {visibleNotifications.length === 0 ? (
                <div className="py-10 px-6 text-center bg-white rounded-[22px] sm:rounded-none sm:py-12">
                  <div className="h-12 w-12 rounded-full sm:rounded-2xl bg-slate-100 border border-slate-200/70 flex items-center justify-center mx-auto mb-3">
                    <Inbox className="h-6 w-6 text-slate-400" strokeWidth={1.8} />
                  </div>
                  <p className="text-sm font-semibold text-slate-800">
                    {activeTab === 'unread' ? "You're all caught up" : 'No notifications yet'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {activeTab === 'unread'
                      ? 'Every notification has been read.'
                      : 'New tickets, assignments, and SLA alerts will appear here.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-2 sm:space-y-0 sm:divide-y sm:divide-slate-100">
                  {visibleNotifications.map(notification => {
                    const meta = getNotificationMeta(notification.type);
                    const cleanedMessage = formatNotificationMessage(notification.message);
                    const fullTime = formatNotificationFullDateTime(notification.created_at);
                    const shortTime = formatNotificationTimeAgo(notification.created_at, true, nowMs);
                    const { Icon } = meta;

                    return (
                      <div
                        key={notification.id}
                        onClick={() => handleNotificationClick(notification)}
                        className={`group relative px-3.5 py-3 sm:px-4 sm:py-3.5 rounded-[20px] sm:rounded-none overflow-hidden transition-colors active:scale-[0.99] sm:active:scale-100 border sm:border-0 ${
                          notification.ticket_id ? 'cursor-pointer' : 'cursor-default'
                        } ${
                          !notification.read
                            ? 'bg-white border-slate-200/80 shadow-sm sm:shadow-none sm:bg-blue-50/45 hover:bg-blue-50/75'
                            : 'bg-white/75 border-slate-200/60 sm:bg-white hover:bg-slate-50/90'
                        }`}
                      >
                        {!notification.read && (
                          <span
                            aria-hidden="true"
                            className="hidden sm:block absolute inset-y-0 left-0 w-[3px]"
                            style={{ backgroundColor: meta.accentColor }}
                          />
                        )}

                        {/* Mobile Android notification card layout */}
                        <div className="flex sm:hidden items-start gap-3">
                          <span
                            className="relative h-9 w-9 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                            style={{ backgroundColor: `${meta.accentColor}16` }}
                          >
                            <Icon className="h-[17px] w-[17px]" style={{ color: meta.accentColor }} strokeWidth={2.1} />
                            {!notification.read && (
                              <span
                                className="absolute top-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-white"
                                style={{ backgroundColor: meta.accentColor }}
                                aria-label="Unread"
                              />
                            )}
                          </span>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0 text-[10.5px] leading-none">
                                <span className="font-semibold truncate" style={{ color: meta.accentColor }}>
                                  {meta.label}
                                </span>
                                {notification.ticket_id && (
                                  <>
                                    <span className="text-slate-300" aria-hidden="true">•</span>
                                    <span className="font-medium text-slate-500 tabular-nums shrink-0">
                                      #{notification.ticket_id}
                                    </span>
                                  </>
                                )}
                                <span className="text-slate-300" aria-hidden="true">•</span>
                                <span
                                  title={fullTime}
                                  className="text-slate-400 tabular-nums whitespace-nowrap shrink-0"
                                >
                                  {shortTime}
                                </span>
                              </div>

                              {!notification.read && (
                                <button
                                  type="button"
                                  onClick={e => {
                                    e.stopPropagation();
                                    void markAsRead(notification.id);
                                  }}
                                  title="Mark as read"
                                  aria-label="Mark notification as read"
                                  className="p-1 -m-1 rounded-full text-slate-400 active:bg-blue-50 active:text-blue-600 shrink-0"
                                >
                                  <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                                </button>
                              )}
                            </div>

                            <h4
                              className={`mt-1 text-[13px] leading-snug line-clamp-1 ${
                                !notification.read
                                  ? 'font-semibold text-slate-900'
                                  : 'font-medium text-slate-700'
                              }`}
                            >
                              {notification.title}
                            </h4>

                            {cleanedMessage && (
                              <p className="text-[12px] text-slate-500 mt-0.5 leading-snug line-clamp-2">
                                {cleanedMessage}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Desktop popover layout */}
                        <div className="hidden sm:flex items-start gap-3">
                          <NotificationIconBadge type={notification.type} size="sm" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <h4
                                className={`text-[13px] leading-snug line-clamp-1 ${
                                  !notification.read
                                    ? 'font-semibold text-slate-900'
                                    : 'font-medium text-slate-700'
                                }`}
                              >
                                {notification.title}
                              </h4>
                              <div className="flex items-center gap-1 shrink-0 mt-0.5">
                                {!notification.read && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={e => {
                                        e.stopPropagation();
                                        void markAsRead(notification.id);
                                      }}
                                      title="Mark as read"
                                      aria-label="Mark notification as read"
                                      className="hidden group-hover:inline-flex p-0.5 rounded text-slate-400 hover:text-blue-600 hover:bg-blue-100/70 transition-colors"
                                    >
                                      <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                                    </button>
                                    <span
                                      className="w-2 h-2 rounded-full shrink-0 group-hover:hidden"
                                      style={{ backgroundColor: meta.accentColor }}
                                      aria-label="Unread"
                                    />
                                  </>
                                )}
                              </div>
                            </div>

                            {cleanedMessage && (
                              <p className="text-[12px] text-slate-500 mt-1 leading-snug line-clamp-2">
                                {cleanedMessage}
                              </p>
                            )}

                            <div className="mt-2 pt-1.5 border-t border-slate-100/90 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                <span
                                  className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10.5px] font-semibold border ${meta.badgeClass}`}
                                >
                                  {meta.label}
                                </span>
                                {notification.ticket_id && (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10.5px] font-semibold bg-slate-100 text-slate-600 border border-slate-200/70 tabular-nums">
                                    #{notification.ticket_id}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <span
                                  title={fullTime}
                                  className="inline-flex items-center gap-1 text-[10.5px] font-medium text-slate-400 tabular-nums whitespace-nowrap"
                                >
                                  <Clock className="h-2.5 w-2.5 shrink-0 text-slate-400/80" strokeWidth={2} />
                                  {shortTime}
                                </span>
                                {notification.ticket_id && (
                                  <ArrowUpRight
                                    className="h-3.5 w-3.5 text-slate-300 group-hover:text-blue-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0"
                                    strokeWidth={2.2}
                                  />
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            {notifications.length > 0 && (
              <div className="px-3 pt-2 pb-1.5 sm:py-2.5 border-t border-slate-200/70 sm:border-slate-100 bg-white/95 sm:bg-slate-50/70">
                <button
                  type="button"
                  onClick={() => {
                    navigate('/notifications');
                    setIsOpen(false);
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 sm:py-2 rounded-full sm:rounded-xl text-[12.5px] font-semibold text-blue-600 bg-blue-50/70 sm:bg-transparent hover:text-blue-700 hover:bg-blue-50/80 active:scale-[0.99] transition-all"
                >
                  View all notifications
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} />
                </button>
              </div>
            )}

            {/* Android shade drag handle (swipe up or tap to close) */}
            <div
              onTouchStart={handleShadeTouchStart}
              onTouchEnd={handleShadeTouchEnd}
              onClick={() => setIsOpen(false)}
              role="button"
              tabIndex={-1}
              aria-label="Close notification shade"
              className="sm:hidden flex items-center justify-center py-2.5 bg-white/95 cursor-pointer touch-none"
            >
              <span className="h-1 w-10 rounded-full bg-slate-300" />
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default NotificationBell;
