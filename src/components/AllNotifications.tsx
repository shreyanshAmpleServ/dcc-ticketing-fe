import axiosInstance from 'configs/axios';
import { useNotifications } from 'context/NotificationContext';
import { ArrowLeft, ArrowUpRight, Bell, Check, CheckCheck, ChevronLeft, ChevronRight, Clock, Inbox } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { useAuth } from 'context/AuthContext';
import Loader from './Loader';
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

interface PaginationData {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasMore: boolean;
}

const NotificationsPage = () => {
  const navigate = useNavigate();
  const { user: authUser } = useAuth();
  const userId = authUser?.id;
  const {
    markAsRead: contextMarkAsRead,
    markTicketNotificationsRead,
    markAllAsRead: contextMarkAllAsRead,
    unreadCount: contextUnreadCount
  } = useNotifications();

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [unreadCount, setUnreadCount] = useState<number>(contextUnreadCount);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pagination, setPagination] = useState<PaginationData>({
    page: 1,
    pageSize: 20,
    totalCount: 0,
    totalPages: 0,
    hasMore: false
  });
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');

  useEffect(() => {
    setUnreadCount(contextUnreadCount);
  }, [contextUnreadCount]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const fetchNotifications = useCallback(
    async (page: number, filterType: string, silent = false) => {
      if (!userId) {
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      try {
        const url = `/notifications/${userId}?page=${page}&pageSize=20&filter=${filterType}`;
        const response = await axiosInstance.get(url);
        const data = response.data;

        if (data.success) {
          setNotifications(data.data.notifications);
          setUnreadCount(data.data.unreadCount);
          setPagination(data.data.pagination);
        }
      } catch (error) {
        if (!silent) {
          console.error('Error fetching notifications:', error);
          toast.error('Failed to load notifications');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [userId]
  );

  useEffect(() => {
    void fetchNotifications(currentPage, filter);
  }, [currentPage, filter, fetchNotifications]);

  // Keep this page synced with real-time socket events and reads from the bell or other tabs
  useEffect(() => {
    const handleChanged = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (!detail) return;

      if (detail.type === 'read') {
        if (detail.scope === 'all') {
          setNotifications(prev =>
            filter === 'unread' ? [] : prev.map(n => ({ ...n, read: true }))
          );
          setUnreadCount(0);
        } else if (detail.scope === 'ticket' && detail.ticketId) {
          const targetTicketId = Number(detail.ticketId);
          setNotifications(prev =>
            filter === 'unread'
              ? prev.filter(n => Number(n.ticket_id) !== targetTicketId)
              : prev.map(n =>
                  Number(n.ticket_id) === targetTicketId ? { ...n, read: true } : n
                )
          );
          if (typeof detail.unreadCount === 'number') {
            setUnreadCount(Math.max(0, detail.unreadCount));
          }
        } else if (detail.scope === 'single' && Array.isArray(detail.notificationIds)) {
          const idSet = new Set(detail.notificationIds.map(Number));
          setNotifications(prev =>
            filter === 'unread'
              ? prev.filter(n => !idSet.has(n.id))
              : prev.map(n => (idSet.has(n.id) ? { ...n, read: true } : n))
          );
          if (typeof detail.unreadCount === 'number') {
            setUnreadCount(Math.max(0, detail.unreadCount));
          }
        }
      } else if (detail.type === 'new') {
        void fetchNotifications(currentPage, filter, true);
      }
    };

    window.addEventListener('notifications:changed', handleChanged);
    return () => window.removeEventListener('notifications:changed', handleChanged);
  }, [currentPage, filter, fetchNotifications]);

  const handleNotificationClick = async (notification: Notification) => {
    if (notification.ticket_id) {
      void markTicketNotificationsRead(notification.ticket_id);
      navigate(`/tickets/${notification.ticket_id}`);
      return;
    }

    if (!notification.read) {
      await contextMarkAsRead(notification.id);
    }
  };

  const markSingleAsRead = async (id: number) => {
    await contextMarkAsRead(id);
  };

  const markAllAsRead = async () => {
    await contextMarkAllAsRead();
  };

  const filters: Array<{ key: 'all' | 'unread' | 'read'; label: string }> = [
    { key: 'all', label: 'All' },
    { key: 'unread', label: 'Unread' },
    { key: 'read', label: 'Read' }
  ];

  return (
    <div className="h-full bg-slate-50/70 overflow-y-auto relative">
      {/* Sticky Header */}
      <div className="bg-white/95 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Go back"
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl border border-slate-200/80 transition-colors"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={2.2} />
              </button>
              <div className="flex items-center gap-3">
                <span className="h-10 w-10 rounded-xl bg-blue-50 ring-1 ring-inset ring-blue-200/70 flex items-center justify-center shrink-0">
                  <Bell className="h-5 w-5 text-blue-600" strokeWidth={2} />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Notifications</h1>
                    {unreadCount > 0 && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200/80 tabular-nums">
                        {unreadCount} unread
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500">
                    {unreadCount > 0
                      ? 'Stay on top of new tickets, replies, and SLA alerts.'
                      : "You're all caught up!"}
                  </p>
                </div>
              </div>
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAsRead}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 active:scale-[0.98] text-sm font-semibold transition-all shadow-sm shadow-blue-600/20 self-start sm:self-auto"
              >
                <CheckCheck className="h-4 w-4" strokeWidth={2.2} />
                Mark all as read
              </button>
            )}
          </div>

          {/* Segmented Filters */}
          <div className="mt-4 inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/60">
            {filters.map(item => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setFilter(item.key);
                  setCurrentPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                  filter === item.key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {item.label}
                {item.key === 'unread' && unreadCount > 0 && (
                  <span className="ml-1.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-bold tabular-nums">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-5xl mx-auto px-3 sm:px-6 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:py-6">
        {loading ? (
          <Loader variant="orbital" size="md" text="Loading notifications..." minHeight="py-16" />
        ) : notifications.length === 0 ? (
          <div className="bg-white rounded-[22px] sm:rounded-2xl border border-slate-200/90 shadow-sm p-10 sm:p-12 text-center">
            <div className="h-14 w-14 rounded-full sm:rounded-2xl bg-slate-100 border border-slate-200/70 flex items-center justify-center mx-auto mb-4">
              <Inbox className="h-7 w-7 text-slate-400" strokeWidth={1.7} />
            </div>
            <h3 className="text-base font-semibold text-slate-900 mb-1">No notifications</h3>
            <p className="text-sm text-slate-500">
              {filter === 'unread'
                ? "You're all caught up! No unread notifications."
                : filter === 'read'
                  ? 'No read notifications yet.'
                  : "You don't have any notifications yet."}
            </p>
          </div>
        ) : (
          <div className="space-y-2 sm:space-y-0 sm:bg-white sm:rounded-2xl sm:border sm:border-slate-200/90 sm:shadow-sm sm:overflow-hidden sm:divide-y sm:divide-slate-100">
            {notifications.map((notification, index) => {
              const isFirstRead = notification.read && (index === 0 || !notifications[index - 1].read);
              const meta = getNotificationMeta(notification.type);
              const cleanedMessage = formatNotificationMessage(notification.message);
              const fullTime = formatNotificationFullDateTime(notification.created_at);
              const shortTime = formatNotificationTimeAgo(notification.created_at, true, nowMs);
              const { Icon } = meta;

              return (
                <div key={notification.id}>
                  {isFirstRead && filter === 'all' && (
                    <div className="px-2 pt-2 pb-1 sm:bg-slate-50/90 sm:px-5 sm:py-2 sm:border-b sm:border-slate-100 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                      Earlier Notifications
                    </div>
                  )}

                  <div
                    onClick={() => handleNotificationClick(notification)}
                    className={`group relative px-3.5 py-3 sm:px-5 sm:py-4 rounded-[20px] sm:rounded-none border sm:border-0 transition-colors active:scale-[0.99] sm:active:scale-100 ${
                      notification.ticket_id ? 'cursor-pointer' : 'cursor-default'
                    } ${
                      !notification.read
                        ? 'bg-white border-slate-200/80 shadow-sm sm:shadow-none sm:bg-blue-50/40 hover:bg-blue-50/70'
                        : 'bg-white/75 border-slate-200/60 sm:bg-white hover:bg-slate-50/80'
                    }`}
                  >
                    {!notification.read && (
                      <span
                        aria-hidden="true"
                        className="hidden sm:block absolute inset-y-0 left-0 w-[3.5px]"
                        style={{ backgroundColor: meta.accentColor }}
                      />
                    )}

                    {/* Mobile Android Material You notification card */}
                    <div className="flex sm:hidden items-start gap-3">
                      <span
                        className="relative h-10 w-10 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                        style={{ backgroundColor: `${meta.accentColor}16` }}
                      >
                        <Icon className="h-[18px] w-[18px]" style={{ color: meta.accentColor }} strokeWidth={2.1} />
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
                          <div className="flex items-center gap-1.5 min-w-0 text-[11px] leading-none">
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
                                void markSingleAsRead(notification.id);
                              }}
                              title="Mark as read"
                              aria-label="Mark notification as read"
                              className="p-1 -m-1 rounded-full text-slate-400 active:bg-blue-50 active:text-blue-600 shrink-0"
                            >
                              <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                            </button>
                          )}
                        </div>

                        <h3
                          className={`mt-1 text-[13.5px] leading-snug line-clamp-1 ${
                            !notification.read
                              ? 'font-semibold text-slate-900'
                              : 'font-medium text-slate-700'
                          }`}
                        >
                          {notification.title}
                        </h3>

                        {cleanedMessage && (
                          <p className="text-[12.5px] text-slate-500 mt-0.5 leading-snug line-clamp-2">
                            {cleanedMessage}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Desktop list row */}
                    <div className="hidden sm:flex items-start gap-3.5">
                      <NotificationIconBadge type={notification.type} size="lg" />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2 min-w-0">
                            <h3
                              className={`text-[14px] leading-snug truncate ${
                                !notification.read
                                  ? 'font-semibold text-slate-900'
                                  : 'font-medium text-slate-700'
                              }`}
                            >
                              {notification.title}
                            </h3>
                            {!notification.read && (
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: meta.accentColor }}
                                aria-label="Unread"
                              />
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {!notification.read && (
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation();
                                  void markSingleAsRead(notification.id);
                                }}
                                title="Mark as read"
                                aria-label="Mark notification as read"
                                className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-100/70 transition-all"
                              >
                                <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                              </button>
                            )}
                            {notification.ticket_id && (
                              <ArrowUpRight
                                className="h-4 w-4 text-slate-300 group-hover:text-blue-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all"
                                strokeWidth={2.1}
                              />
                            )}
                          </div>
                        </div>

                        {cleanedMessage && (
                          <p className="text-[13px] text-slate-600 mt-1 leading-relaxed">{cleanedMessage}</p>
                        )}

                        <div className="mt-2.5 pt-2 border-t border-slate-100/90 flex items-center justify-between gap-3 flex-wrap">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                            {notification.ticket_id && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200/80 tabular-nums">
                                Ticket #{notification.ticket_id}
                              </span>
                            )}
                          </div>

                          <span
                            title={fullTime}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 tabular-nums whitespace-nowrap"
                          >
                            <Clock className="h-3 w-3 shrink-0 text-slate-400/80" strokeWidth={2} />
                            {shortTime}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="mt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white rounded-2xl border border-slate-200/90 shadow-sm px-4 py-3">
            <div className="text-xs sm:text-sm text-slate-500">
              Showing <span className="font-semibold text-slate-700">{(currentPage - 1) * pagination.pageSize + 1}</span>{' '}
              to{' '}
              <span className="font-semibold text-slate-700">
                {Math.min(currentPage * pagination.pageSize, pagination.totalCount)}
              </span>{' '}
              of <span className="font-semibold text-slate-700">{pagination.totalCount}</span> notifications
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                aria-label="Previous page"
                className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-1">
                {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                  let pageNum;
                  if (pagination.totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (currentPage <= 3) {
                    pageNum = i + 1;
                  } else if (currentPage >= pagination.totalPages - 2) {
                    pageNum = pagination.totalPages - 4 + i;
                  } else {
                    pageNum = currentPage - 2 + i;
                  }

                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setCurrentPage(pageNum)}
                      className={`w-9 h-9 rounded-xl text-sm font-semibold transition-all tabular-nums ${
                        currentPage === pageNum
                          ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/20'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setCurrentPage(prev => Math.min(pagination.totalPages, prev + 1))}
                disabled={currentPage === pagination.totalPages}
                aria-label="Next page"
                className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default NotificationsPage;
