// context/NotificationContext.tsx
import axiosInstance from 'configs/axios';
import { createContext, ReactNode, useContext, useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { getAuthToken } from 'utils/authStorage';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  enableWebPushForUser,
  getInitialWebPushStatus,
  sendTestDesktopNotification,
  showDesktopNotification,
  subscribeForegroundMessages,
  WebPushStatus
} from 'utils/webPush';
import {
  initNotificationSound,
  isNotificationSoundMuted,
  playNotificationSound,
  setNotificationSoundMuted
} from 'utils/notificationSound';
import { isPhoneView } from 'utils/mobileView';
import NotificationToast from 'components/NotificationToast';
import { formatNotificationMessage } from 'components/NotificationMeta';
import { isSpamTicket } from 'utils/ticketTags';

// Types
interface Notification {
  id: number;
  user_id: number;
  type: string;
  title: string;
  message: string;
  ticket_id: number | null;
  ticket_number?: string | number | null;
  read: boolean;
  sent_via: string | null;
  created_at: Date | string;
}

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  markAsRead: (id: number, options?: { markTicket?: boolean }) => Promise<void>;
  markTicketNotificationsRead: (ticketId?: number | null) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  fetchNotifications: () => Promise<void>;
  isPolling: boolean;
  isLiveConnected: boolean;
  pushStatus: WebPushStatus;
  isEnablingPush: boolean;
  enablePushNotifications: () => Promise<void>;
  sendTestNotification: () => Promise<void>;
  soundEnabled: boolean;
  toggleNotificationSound: () => void;
  unseenTicketIds: number[];
  unreadCommentTicketIds: number[];
  isNewTicket: (ticketId?: number | null) => boolean;
  hasNewComment: (ticketId?: number | null) => boolean;
  markTicketAsSeen: (ticketId?: number | null) => void;
  markCommentAsSeen: (ticketId?: number | null) => void;
  syncKnownTickets: (tickets: Array<{ id?: number | null; created_at?: string | Date | null }>) => void;
}

interface NotificationProviderProps {
  children: ReactNode;
}

interface NotificationResponse {
  success?: boolean;
  data?: {
    notifications: Notification[];
    unreadCount: number;
  };
  notifications?: Notification[];
  unreadCount?: number;
}

const RAW_API_URL =
  axiosInstance.defaults.baseURL ||
  import.meta.env.VITE_API_BASE_URL ||
  'https://ticketing-app-api.dcctz.com/api/v1/';
const getSocketOrigin = (apiUrl: string): string => {
  try {
    return new URL(apiUrl).origin;
  } catch {
    return 'https://ticketing-app-api.dcctz.com';
  }
};
const SOCKET_URL = getSocketOrigin(RAW_API_URL);
const FALLBACK_POLL_INTERVAL = 15000;
const CONNECTED_NOTIFICATION_POLL_INTERVAL = 30000;

function getDesktopNotificationTag(notif: {
  id?: number;
  type?: string | null;
  ticket_id?: number | null;
}): string | undefined {
  if (notif.type === 'new_ticket' && notif.ticket_id) {
    return `ticket-created-${notif.ticket_id}`;
  }
  if (notif.id) {
    return `notif-${notif.id}`;
  }
  if (notif.ticket_id) {
    return `ticket-${notif.ticket_id}`;
  }
  return undefined;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider = ({ children }: NotificationProviderProps) => {
  const { user } = useAuth();
  const userId = user?.id;
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isLogin = pathname.includes('/login');

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isPolling, setIsPolling] = useState<boolean>(false);
  const [isLiveConnected, setIsLiveConnected] = useState<boolean>(false);
  const [pushStatus, setPushStatus] = useState<WebPushStatus>(() => getInitialWebPushStatus());
  const [isEnablingPush, setIsEnablingPush] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => !isNotificationSoundMuted());
  const [unseenTicketIds, setUnseenTicketIds] = useState<number[]>([]);
  const [unreadCommentTicketIds, setUnreadCommentTicketIds] = useState<number[]>([]);
  const seenTicketIdsRef = useRef<Set<number>>(new Set());
  const notificationsRef = useRef<Notification[]>([]);
  const baselineTimeRef = useRef<number>(Date.now());
  const lastNotificationIdRef = useRef<number>(0);
  const pollingIntervalRef = useRef<any>(null);
  const pollingModeRef = useRef<'off' | 'connected' | 'fallback'>('off');
  const socketRef = useRef<Socket | null>(null);
  const seenCreatedTicketIdsRef = useRef<Set<number>>(new Set());
  const seenNotificationIdsRef = useRef<Set<number>>(new Set());
  const activeTicketToastsRef = useRef<Map<number, Set<string>>>(new Map());
  const recentTicketReadRef = useRef<Map<number, number>>(new Map());
  const pathnameRef = useRef<string>(pathname);
  pathnameRef.current = pathname;
  const isMountedRef = useRef<boolean>(true);
  const isLiveConnectedRef = useRef<boolean>(false);
  const isFetchingNotificationsRef = useRef<boolean>(false);

  const storageKeys = useMemo(
    () =>
      userId
        ? {
            unseen: `unseen_ticket_ids_${userId}`,
            unseenComments: `unread_comment_ticket_ids_${userId}`,
            seen: `seen_ticket_ids_${userId}`,
            baseline: `ticket_seen_baseline_${userId}`
          }
        : null,
    [userId]
  );

  useEffect(() => {
    if (!storageKeys) {
      setUnseenTicketIds([]);
      setUnreadCommentTicketIds([]);
      seenTicketIdsRef.current = new Set();
      return;
    }

    try {
      const savedUnseen = JSON.parse(localStorage.getItem(storageKeys.unseen) || '[]');
      const savedUnseenComments = JSON.parse(localStorage.getItem(storageKeys.unseenComments) || '[]');
      const savedSeen = JSON.parse(localStorage.getItem(storageKeys.seen) || '[]');
      const savedBaseline = localStorage.getItem(storageKeys.baseline);

      seenTicketIdsRef.current = new Set(
        Array.isArray(savedSeen) ? savedSeen.map(Number).filter(Boolean) : []
      );
      setUnseenTicketIds(
        Array.isArray(savedUnseen)
          ? savedUnseen
              .map(Number)
              .filter(id => Boolean(id) && !seenTicketIdsRef.current.has(id))
          : []
      );
      setUnreadCommentTicketIds(
        Array.isArray(savedUnseenComments)
          ? Array.from(new Set(savedUnseenComments.map(Number).filter(Boolean)))
          : []
      );

      if (savedBaseline && !Number.isNaN(Number(savedBaseline))) {
        baselineTimeRef.current = Number(savedBaseline);
      } else {
        const nowTs = Date.now();
        baselineTimeRef.current = nowTs;
        localStorage.setItem(storageKeys.baseline, String(nowTs));
      }
    } catch {
      seenTicketIdsRef.current = new Set();
      setUnseenTicketIds([]);
      setUnreadCommentTicketIds([]);
    }
  }, [storageKeys]);

  const persistUnseen = useCallback(
    (ids: number[]) => {
      if (!storageKeys) return;
      try {
        localStorage.setItem(storageKeys.unseen, JSON.stringify(ids.slice(-200)));
      } catch {
        // Ignore storage quota errors
      }
    },
    [storageKeys]
  );

  const persistUnreadComments = useCallback(
    (ids: number[]) => {
      if (!storageKeys) return;
      try {
        localStorage.setItem(storageKeys.unseenComments, JSON.stringify(ids.slice(-200)));
      } catch {
        // Ignore storage quota errors
      }
    },
    [storageKeys]
  );

  const addUnreadCommentTicketId = useCallback(
    (ticketId?: number | null) => {
      const id = Number(ticketId);
      if (!id) return;
      setUnreadCommentTicketIds(prev => {
        if (prev.includes(id)) return prev;
        const next = [...prev, id];
        persistUnreadComments(next);
        return next;
      });
    },
    [persistUnreadComments]
  );

  const dismissToastsForTicket = useCallback((ticketId?: number | null) => {
    const id = Number(ticketId);
    if (!id) return;
    const toastIds = activeTicketToastsRef.current.get(id);
    if (!toastIds || toastIds.size === 0) return;
    toastIds.forEach(tid => toast.dismiss(tid));
    activeTicketToastsRef.current.delete(id);
  }, []);

  const syncUnreadCommentTicketsFromList = useCallback(
    (list: Notification[]) => {
      const nextIds = Array.from(
        new Set(
          list
            .filter(n => !n.read && n.type === 'new_comment' && n.ticket_id)
            .map(n => Number(n.ticket_id))
            .filter(Boolean)
        )
      );
      setUnreadCommentTicketIds(prev => {
        if (
          prev.length === nextIds.length &&
          prev.every(item => nextIds.includes(item))
        ) {
          return prev;
        }
        persistUnreadComments(nextIds);
        return nextIds;
      });
    },
    [persistUnreadComments]
  );

  const applyLocalTicketRead = useCallback(
    (ticketId: number, serverUnreadCount?: number) => {
      let localDelta = 0;
      const nextList = notificationsRef.current.map(n => {
        if (!n.read && Number(n.ticket_id) === ticketId) {
          localDelta += 1;
          return { ...n, read: true };
        }
        return n;
      });
      notificationsRef.current = nextList;
      setNotifications(nextList);

      if (typeof serverUnreadCount === 'number' && !Number.isNaN(serverUnreadCount)) {
        setUnreadCount(Math.max(0, serverUnreadCount));
      } else if (localDelta > 0) {
        setUnreadCount(prev => Math.max(0, prev - localDelta));
      }

      setUnreadCommentTicketIds(prev => {
        if (!prev.includes(ticketId)) return prev;
        const next = prev.filter(item => item !== ticketId);
        persistUnreadComments(next);
        return next;
      });

      dismissToastsForTicket(ticketId);
      window.dispatchEvent(
        new CustomEvent('notifications:changed', {
          detail: {
            type: 'read',
            scope: 'ticket',
            ticketId,
            unreadCount: serverUnreadCount
          }
        })
      );
    },
    [persistUnreadComments, dismissToastsForTicket]
  );

  const markTicketNotificationsRead = useCallback(
    async (ticketId?: number | null): Promise<void> => {
      const id = Number(ticketId);
      if (!id || !userId) return;

      const hasKnownUnreadForTicket = notificationsRef.current.some(
        n => !n.read && Number(n.ticket_id) === id
      );
      applyLocalTicketRead(id);

      const lastSentAt = recentTicketReadRef.current.get(id) || 0;
      const now = Date.now();
      if (!hasKnownUnreadForTicket && now - lastSentAt < 1500) {
        return;
      }
      recentTicketReadRef.current.set(id, now);

      try {
        const res = await axiosInstance.put(`/notifications/ticket/${id}/read`);
        const serverUnread = res?.data?.data?.unreadCount;
        if (typeof serverUnread === 'number' && !Number.isNaN(serverUnread)) {
          setUnreadCount(Math.max(0, serverUnread));
          window.dispatchEvent(
            new CustomEvent('notifications:changed', {
              detail: {
                type: 'read',
                scope: 'ticket',
                ticketId: id,
                unreadCount: serverUnread
              }
            })
          );
        }
      } catch {
        // Best-effort sync with backend read state; next poll/socket reconciles
      }
    },
    [userId, applyLocalTicketRead]
  );

  const markCommentAsSeen = useCallback(
    (ticketId?: number | null) => {
      void markTicketNotificationsRead(ticketId);
    },
    [markTicketNotificationsRead]
  );

  const hasNewComment = useCallback(
    (ticketId?: number | null) => {
      const id = Number(ticketId);
      if (!id) return false;
      return unreadCommentTicketIds.includes(id);
    },
    [unreadCommentTicketIds]
  );

  const addUnseenTicketId = useCallback(
    (ticketId?: number | null) => {
      const id = Number(ticketId);
      if (!id || seenTicketIdsRef.current.has(id)) return;
      setUnseenTicketIds(prev => {
        if (prev.includes(id)) return prev;
        const next = [...prev, id];
        persistUnseen(next);
        return next;
      });
    },
    [persistUnseen]
  );

  const markTicketAsSeen = useCallback(
    (ticketId?: number | null) => {
      const id = Number(ticketId);
      if (!id) return;
      seenTicketIdsRef.current.add(id);
      if (storageKeys) {
        try {
          const seenArr = Array.from(seenTicketIdsRef.current).slice(-500);
          localStorage.setItem(storageKeys.seen, JSON.stringify(seenArr));
        } catch {
          // Ignore storage quota errors
        }
      }
      setUnseenTicketIds(prev => {
        if (!prev.includes(id)) return prev;
        const next = prev.filter(item => item !== id);
        persistUnseen(next);
        return next;
      });
      markCommentAsSeen(id);
    },
    [persistUnseen, markCommentAsSeen, storageKeys]
  );

  const isNewTicket = useCallback(
    (ticketId?: number | null) => {
      const id = Number(ticketId);
      if (!id) return false;
      return unseenTicketIds.includes(id) && !seenTicketIdsRef.current.has(id);
    },
    [unseenTicketIds]
  );

  const syncKnownTickets = useCallback(
    (tickets: Array<{ id?: number | null; created_at?: string | Date | null }>) => {
      if (!Array.isArray(tickets) || tickets.length === 0) return;
      const toAdd: number[] = [];
      tickets.forEach(ticket => {
        const id = Number(ticket?.id);
        if (!id || seenTicketIdsRef.current.has(id)) return;
        const createdMs = ticket?.created_at ? new Date(ticket.created_at).getTime() : 0;
        if (createdMs && createdMs > baselineTimeRef.current) {
          toAdd.push(id);
        }
      });
      if (toAdd.length === 0) return;
      setUnseenTicketIds(prev => {
        const merged = Array.from(new Set([...prev, ...toAdd]));
        if (merged.length === prev.length) return prev;
        persistUnseen(merged);
        return merged;
      });
    },
    [persistUnseen]
  );

  const showNotificationToast = useCallback(
    (options: {
      type?: string | null;
      title: string;
      subtitle?: string;
      ticketId?: number | null;
      ticketNumber?: string | number | null;
      source?: string | null;
      customer?: string | null;
      createdAt?: Date | string | null;
      actionLabel?: string;
      duration?: number;
      onView?: () => void;
    }) => {
      const duration = options.duration ?? 6000;
      const position = isPhoneView() ? 'top-center' : 'bottom-right';
      const cleanedSubtitle = formatNotificationMessage(options.subtitle);
      const trackedTicketId = Number(options.ticketId || 0);

      const toastId = toast.custom(
        t => (
          <NotificationToast
            visible={t.visible}
            type={options.type}
            title={options.title}
            subtitle={cleanedSubtitle || undefined}
            ticketNumber={options.ticketNumber}
            source={options.source}
            customer={options.customer}
            createdAt={options.createdAt}
            actionLabel={options.actionLabel}
            durationMs={duration}
            onView={
              options.onView
                ? () => {
                    toast.dismiss(t.id);
                    if (trackedTicketId) {
                      activeTicketToastsRef.current.get(trackedTicketId)?.delete(t.id);
                    }
                    options.onView?.();
                  }
                : undefined
            }
            onDismiss={() => {
              toast.dismiss(t.id);
              if (trackedTicketId) {
                activeTicketToastsRef.current.get(trackedTicketId)?.delete(t.id);
              }
            }}
          />
        ),
        { duration, position }
      );

      if (trackedTicketId && toastId) {
        const set = activeTicketToastsRef.current.get(trackedTicketId) || new Set<string>();
        set.add(toastId);
        activeTicketToastsRef.current.set(trackedTicketId, set);
      }
    },
    []
  );

  const refreshTicketCaches = useCallback(
    (ticketId?: number) => {
      queryClient.invalidateQueries({ queryKey: ['ticket'] }, { cancelRefetch: false });
      queryClient.invalidateQueries({ queryKey: ['tickets'] }, { cancelRefetch: false });
      queryClient.invalidateQueries({ queryKey: ['ticket-list'] }, { cancelRefetch: false });
      queryClient.invalidateQueries({ queryKey: ['ticket-search'] }, { cancelRefetch: false });
      queryClient.invalidateQueries({ queryKey: ['dashboard-recent-tickets'] }, { cancelRefetch: false });
      queryClient.invalidateQueries({ queryKey: ['dashboard-urgent-tickets'] }, { cancelRefetch: false });
      queryClient.invalidateQueries({ queryKey: ['ticket-unsolved-by-user'] }, { cancelRefetch: false });
      queryClient.invalidateQueries({ queryKey: ['suspended-tickets'] }, { cancelRefetch: false });
      queryClient.invalidateQueries({ queryKey: ['suspended-tickets-count'] }, { cancelRefetch: false });
      queryClient.invalidateQueries({ queryKey: ['deleted-tickets'] }, { cancelRefetch: false });
      queryClient.invalidateQueries({ queryKey: ['deleted-tickets-count'] }, { cancelRefetch: false });
      queryClient.invalidateQueries({ queryKey: ['tickets-unassigned-count'] }, { cancelRefetch: false });
      if (ticketId) {
        queryClient.invalidateQueries(
          { queryKey: ['tickets-details', String(ticketId)], exact: true },
          { cancelRefetch: false }
        );
      } else {
        queryClient.invalidateQueries({ queryKey: ['tickets-details'] }, { cancelRefetch: false });
      }
      window.dispatchEvent(new CustomEvent('ticket:realtime', { detail: { ticketId } }));
    },
    [queryClient]
  );

  const fetchNotifications = useCallback(async (): Promise<void> => {
    if (!userId || isFetchingNotificationsRef.current) return;
    isFetchingNotificationsRef.current = true;

    try {
      const res = await axiosInstance.get(`/notifications/${userId}`);
      if (!res.data) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      const data: NotificationResponse = await res.data;
      if (!isMountedRef.current) return;

        const newNotifications =
          data.success && data.data ? data.data.notifications : data.notifications || [];
        const newUnreadCount =
          data.success && data.data
            ? data.data.unreadCount
            : typeof data.unreadCount === 'number'
              ? data.unreadCount
              : 0;

          if (newNotifications.length > 0) {
            const latestId = newNotifications[0].id;
            const prevLatest = lastNotificationIdRef.current;

                if (prevLatest > 0 && latestId > prevLatest) {
                  const newerNotifications = newNotifications.filter(
                    n =>
                      n.id > prevLatest &&
                      !n.read &&
                      !seenNotificationIdsRef.current.has(n.id) &&
                      !(
                        n.type === 'new_ticket' &&
                        n.ticket_id &&
                        seenCreatedTicketIdsRef.current.has(Number(n.ticket_id))
                      )
                  );
                  if (newerNotifications.length > 0) {
                    if (seenNotificationIdsRef.current.size > 300) {
                      seenNotificationIdsRef.current.clear();
                    }
                    newerNotifications.forEach(notification => {
                      seenNotificationIdsRef.current.add(notification.id);
                    });
                    const toShow = newerNotifications.slice(0, 3);
                    toShow.forEach(notification => {
                      const cleanedMessage = formatNotificationMessage(notification.message);
                      const openTarget = () => {
                        if (notification.ticket_id) {
                          void markTicketNotificationsRead(notification.ticket_id);
                          navigateRef.current(`/tickets/${notification.ticket_id}`);
                        } else {
                          navigateRef.current('/notifications');
                        }
                      };
                      showNotificationToast({
                        type: notification.type,
                        title: notification.title,
                        subtitle: cleanedMessage,
                        ticketId: notification.ticket_id,
                        ticketNumber: notification.ticket_number || notification.ticket_id,
                        createdAt: notification.created_at,
                        actionLabel: notification.ticket_id ? 'View ticket' : 'Open',
                        duration: 5500,
                        onView: openTarget
                      });
                      showDesktopNotification({
                        title: notification.title,
                        body: cleanedMessage,
                        tag: getDesktopNotificationTag(notification),
                        url: notification.ticket_id
                          ? `/tickets/${notification.ticket_id}`
                          : '/notifications',
                        durationMs: 5500,
                        onClick: openTarget
                      });
                    });
                    playNotificationSound();
                  }
            }

            lastNotificationIdRef.current = latestId;
          }

            setNotifications(newNotifications);
            notificationsRef.current = newNotifications;
            setUnreadCount(newUnreadCount);
            syncUnreadCommentTicketsFromList(newNotifications);
          } catch (error) {
            console.error('❌ Error fetching notifications:', error);
          } finally {
            isFetchingNotificationsRef.current = false;
          }
        }, [
          userId,
          showNotificationToast,
          markTicketNotificationsRead,
          syncUnreadCommentTicketsFromList
        ]);

  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const refreshTicketCachesRef = useRef(refreshTicketCaches);
  refreshTicketCachesRef.current = refreshTicketCaches;
  const fetchNotificationsRef = useRef(fetchNotifications);
  fetchNotificationsRef.current = fetchNotifications;
  const addUnseenTicketIdRef = useRef(addUnseenTicketId);
  addUnseenTicketIdRef.current = addUnseenTicketId;
  const addUnreadCommentTicketIdRef = useRef(addUnreadCommentTicketId);
  addUnreadCommentTicketIdRef.current = addUnreadCommentTicketId;
  const showNotificationToastRef = useRef(showNotificationToast);
  showNotificationToastRef.current = showNotificationToast;
  const markTicketNotificationsReadRef = useRef(markTicketNotificationsRead);
  markTicketNotificationsReadRef.current = markTicketNotificationsRead;
  const applyLocalTicketReadRef = useRef(applyLocalTicketRead);
  applyLocalTicketReadRef.current = applyLocalTicketRead;
  const markTicketAsSeenRef = useRef(markTicketAsSeen);
  markTicketAsSeenRef.current = markTicketAsSeen;
  const dismissToastsForTicketRef = useRef(dismissToastsForTicket);
  dismissToastsForTicketRef.current = dismissToastsForTicket;
  const startPollingRef = useRef<(immediate?: boolean) => void>(() => {});

    // Real-time Socket.IO connection for instant ticket/reply updates without browser refresh
    useEffect(() => {
      if (!userId || isLogin) {
        if (socketRef.current) {
          socketRef.current.disconnect();
          socketRef.current = null;
        }
        setIsLiveConnected(false);
        return;
      }

    const authToken = getAuthToken();
    const socket = io(SOCKET_URL, {
      auth: authToken ? { token: authToken } : undefined,
      transports: ['polling', 'websocket'],
      withCredentials: true,
      reconnection: true,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 10000
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      isLiveConnectedRef.current = true;
      setIsLiveConnected(true);
      socket.emit('join', userId);
      if (pollingModeRef.current !== 'connected') {
        startPollingRef.current(false);
      }
    });

    socket.on('disconnect', () => {
      isLiveConnectedRef.current = false;
      setIsLiveConnected(false);
      if (pollingModeRef.current !== 'fallback') {
        startPollingRef.current(false);
      }
    });

    socket.on('connect_error', () => {
      isLiveConnectedRef.current = false;
      setIsLiveConnected(false);
      if (pollingModeRef.current !== 'fallback') {
        startPollingRef.current(false);
      }
    });

    socket.on('ticket:created', (payload: any) => {
      const ticketId = Number(payload?.id);
      if (ticketId) {
        addUnseenTicketIdRef.current(ticketId);
      }
      if (ticketId && !seenCreatedTicketIdsRef.current.has(ticketId)) {
        if (seenCreatedTicketIdsRef.current.size > 200) {
          seenCreatedTicketIdsRef.current.clear();
        }
        seenCreatedTicketIdsRef.current.add(ticketId);
        playNotificationSound();

        const ticketNo = payload.ticket_number || ticketId;
        const ticketTitle = payload.subject || 'New Support Request';
        const customerLabel = payload.customer_name || payload.customer_email || undefined;
        const isSpam = isSpamTicket(payload);
        const openTicket = () => {
          markTicketAsSeenRef.current(ticketId);
          navigateRef.current(`/tickets/${ticketId}`);
        };

        showNotificationToastRef.current({
          type: 'new_ticket',
          title: isSpam ? `[Spam] ${ticketTitle}` : ticketTitle,
          ticketId,
          ticketNumber: ticketNo,
          customer: customerLabel,
          source: isSpam ? `${payload.source || 'Email'} · Spam` : payload.source || 'Inbound Ticket',
          createdAt: payload.created_at,
          actionLabel: 'View ticket',
          duration: 6000,
          onView: openTicket
        });

        showDesktopNotification({
          title: isSpam ? `New Ticket #${ticketNo} [Spam]` : `New Ticket #${ticketNo}`,
          body: customerLabel
            ? `${customerLabel}: ${ticketTitle}${isSpam ? ' (from Spam folder)' : ''}`
            : `${ticketTitle}${isSpam ? ' (from Spam folder)' : ''}`,
          tag: `ticket-created-${ticketId}`,
          url: `/tickets/${ticketId}`,
          durationMs: 5500,
          onClick: openTicket
        });
      }

      refreshTicketCachesRef.current(ticketId || undefined);
      fetchNotificationsRef.current();
    });

    socket.on('ticket:updated', (payload: any) => {
      refreshTicketCachesRef.current(payload?.id ? Number(payload.id) : undefined);
      fetchNotificationsRef.current();
    });

    socket.on('notifications:read', (payload: {
      scope: 'single' | 'ticket' | 'all';
      notificationIds?: number[];
      ticketId?: number | null;
      unreadCount?: number;
    }) => {
      if (!payload) return;
      if (payload.scope === 'all') {
        const nextList = notificationsRef.current.map(n => ({ ...n, read: true }));
        notificationsRef.current = nextList;
        setNotifications(nextList);
        setUnreadCount(0);
        setUnreadCommentTicketIds([]);
        persistUnreadComments([]);
        toast.dismiss();
        activeTicketToastsRef.current.clear();
      } else if (payload.scope === 'ticket' && payload.ticketId) {
        applyLocalTicketReadRef.current(Number(payload.ticketId), payload.unreadCount);
        return;
      } else if (payload.scope === 'single' && Array.isArray(payload.notificationIds)) {
        const idSet = new Set(payload.notificationIds.map(Number));
        const nextList = notificationsRef.current.map(n =>
          idSet.has(n.id) ? { ...n, read: true } : n
        );
        notificationsRef.current = nextList;
        setNotifications(nextList);
        if (typeof payload.unreadCount === 'number' && !Number.isNaN(payload.unreadCount)) {
          setUnreadCount(Math.max(0, payload.unreadCount));
        }
        syncUnreadCommentTicketsFromList(nextList);
      }

      window.dispatchEvent(
        new CustomEvent('notifications:changed', { detail: { type: 'read', ...payload } })
      );
    });

    socket.on('notification', (notif: Notification) => {
      if (!notif?.id) return;
      if (seenNotificationIdsRef.current.has(notif.id)) return;
      if (seenNotificationIdsRef.current.size > 300) {
        seenNotificationIdsRef.current.clear();
      }
      seenNotificationIdsRef.current.add(notif.id);

      // Avoid double popup when ticket:created already alerted this ticket (and vice versa)
      const isDuplicateNewTicket =
        notif.type === 'new_ticket' &&
        Boolean(notif.ticket_id) &&
        seenCreatedTicketIdsRef.current.has(Number(notif.ticket_id));

      if (notif.type === 'new_ticket' && notif.ticket_id) {
        if (seenCreatedTicketIdsRef.current.size > 200) {
          seenCreatedTicketIdsRef.current.clear();
        }
        seenCreatedTicketIdsRef.current.add(Number(notif.ticket_id));
      }

      const ticketId = Number(notif.ticket_id || 0);
      const isActivelyViewingTicket = Boolean(
        ticketId &&
          document.visibilityState === 'visible' &&
          document.hasFocus() &&
          pathnameRef.current === `/tickets/${ticketId}`
      );

      const cleanedMessage = formatNotificationMessage(notif.message);
      const effectiveNotif: Notification = isActivelyViewingTicket
        ? { ...notif, read: true }
        : notif;

      setNotifications(prev => {
        const next = prev.some(n => n.id === notif.id) ? prev : [effectiveNotif, ...prev];
        notificationsRef.current = next;
        return next;
      });
      lastNotificationIdRef.current = Math.max(lastNotificationIdRef.current, notif.id);

      window.dispatchEvent(
        new CustomEvent('notifications:changed', {
          detail: { type: 'new', notification: effectiveNotif }
        })
      );

      if (ticketId) {
        refreshTicketCachesRef.current(ticketId);
      }

      if (isActivelyViewingTicket) {
        playNotificationSound();
        void markTicketNotificationsReadRef.current(ticketId);
        return;
      }

      if (!notif.read) {
        setUnreadCount(prev => prev + 1);
      }
      if (notif.type === 'new_comment' && ticketId) {
        addUnreadCommentTicketIdRef.current(ticketId);
      }

      if (isDuplicateNewTicket) return;

      const openTarget = () => {
        if (ticketId) {
          void markTicketNotificationsReadRef.current(ticketId);
          navigateRef.current(`/tickets/${ticketId}`);
        } else {
          navigateRef.current('/notifications');
        }
      };

      playNotificationSound();
      showNotificationToastRef.current({
        type: notif.type,
        title: notif.title,
        subtitle: cleanedMessage,
        ticketId: ticketId || null,
        ticketNumber: notif.ticket_number || notif.ticket_id,
        createdAt: notif.created_at,
        actionLabel: ticketId ? 'View ticket' : 'Open',
        duration: 5500,
        onView: openTarget
      });

      showDesktopNotification({
        title: notif.title,
        body: cleanedMessage,
        tag: getDesktopNotificationTag(notif),
        url: ticketId ? `/tickets/${ticketId}` : '/notifications',
        durationMs: 5500,
        onClick: openTarget
      });
    });

return () => {
  socket.disconnect();
  socketRef.current = null;
  isLiveConnectedRef.current = false;
  setIsLiveConnected(false);
};
  }, [userId, isLogin]);

  // Unlock browser audio playback after the user's first interaction
  useEffect(() => {
    return initNotificationSound();
  }, []);

  const toggleNotificationSound = useCallback(() => {
    setSoundEnabled(prev => {
      const next = !prev;
      setNotificationSoundMuted(!next);
      if (next) {
        playNotificationSound(true);
      }
      return next;
    });
  }, []);

  // Firebase Cloud Messaging (Web Push) registration & foreground message handling
  useEffect(() => {
    const currentStatus = getInitialWebPushStatus();
    setPushStatus(currentStatus);

    if (!userId || isLogin) {
      return;
    }

    if (currentStatus === 'granted') {
      enableWebPushForUser(userId, false)
        .then(result => {
          if (isMountedRef.current) {
            setPushStatus(result.status);
          }
        })
        .catch(() => {
          // Ignore silent push refresh failures
        });
    }

    const unsubscribe = subscribeForegroundMessages(payload => {
      const data = payload.data || {};
      const notifId = data.notificationId ? Number(data.notificationId) : 0;
      const ticketId = data.ticketId ? Number(data.ticketId) : 0;
      const type = data.type || 'notification';

      if (notifId && seenNotificationIdsRef.current.has(notifId)) {
        return;
      }
      if (type === 'new_ticket' && ticketId && seenCreatedTicketIdsRef.current.has(ticketId)) {
        return;
      }
      if (notifId) {
        if (seenNotificationIdsRef.current.size > 300) {
          seenNotificationIdsRef.current.clear();
        }
        seenNotificationIdsRef.current.add(notifId);
      }

      const title = payload.notification?.title || data.title || 'New Notification';
      const body = formatNotificationMessage(payload.notification?.body || data.body || data.message || '');
      const rawUrl = data.url || (ticketId ? `/tickets/${ticketId}` : '/notifications');
      let safePath = '/notifications';
      try {
        const parsed = new URL(rawUrl, window.location.origin);
        if (parsed.origin === window.location.origin) {
          safePath = `${parsed.pathname}${parsed.search}${parsed.hash}`;
        }
      } catch {
        safePath = ticketId ? `/tickets/${ticketId}` : '/notifications';
      }

      const openTarget = () => {
        if (ticketId) {
          void markTicketNotificationsReadRef.current(ticketId);
        }
        navigateRef.current(safePath);
      };

      playNotificationSound();

      showNotificationToastRef.current({
        type,
        title,
        subtitle: body,
        ticketId: ticketId || null,
        ticketNumber: ticketId || null,
        actionLabel: ticketId ? 'View ticket' : 'Open',
        duration: 6000,
        onView: openTarget
      });

      showDesktopNotification({
        title,
        body,
        tag: getDesktopNotificationTag({
          id: notifId || undefined,
          type,
          ticket_id: ticketId || null
        }),
        url: safePath,
        durationMs: 5500,
        onClick: openTarget
      });

      refreshTicketCachesRef.current(ticketId || undefined);
      fetchNotificationsRef.current();
    });

    let lastKnownStatus: WebPushStatus = currentStatus;
    const syncPermissionStatus = () => {
      const latestStatus = getInitialWebPushStatus();
      if (!isMountedRef.current) return;
      if (latestStatus !== lastKnownStatus && latestStatus === 'granted') {
        enableWebPushForUser(userId, false).catch(() => {});
      }
      lastKnownStatus = latestStatus;
      setPushStatus(latestStatus);
    };

    window.addEventListener('focus', syncPermissionStatus);
    document.addEventListener('visibilitychange', syncPermissionStatus);

    return () => {
      window.removeEventListener('focus', syncPermissionStatus);
      document.removeEventListener('visibilitychange', syncPermissionStatus);
      unsubscribe();
    };
  }, [userId, isLogin]);

  const enablePushNotifications = useCallback(async (): Promise<void> => {
    if (!userId || isEnablingPush) return;

    setIsEnablingPush(true);
    try {
      const result = await enableWebPushForUser(userId, true);
      if (isMountedRef.current) {
        setPushStatus(result.status);
      }

      if (result.status === 'granted') {
        if (result.token) {
          toast.success(
            result.synced
              ? 'Desktop and push notifications enabled'
              : 'Desktop notifications enabled'
          );
        } else {
          toast.success('Desktop notifications enabled');
        }
      } else if (result.status === 'denied') {
        toast.error('Notifications are blocked. Please allow them in your browser settings.');
      } else if (result.status === 'unsupported') {
        toast.error('Desktop notifications are not supported in this browser.');
      }
    } finally {
      if (isMountedRef.current) {
        setIsEnablingPush(false);
      }
    }
  }, [userId, isEnablingPush]);

  const sendTestNotification = useCallback(async (): Promise<void> => {
    const status = getInitialWebPushStatus();
    if (isMountedRef.current) {
      setPushStatus(status);
    }

    if (status === 'unsupported') {
      toast.error('Desktop notifications require HTTPS (or localhost) and a supported browser.');
      return;
    }

    if (status === 'denied') {
      toast.error('Notifications are blocked. Allow them in your browser site settings.');
      return;
    }

    if (status === 'default' && userId) {
      const enabled = await enableWebPushForUser(userId, true);
      if (isMountedRef.current) {
        setPushStatus(enabled.status);
      }
      if (enabled.status !== 'granted') {
        toast.error('Please allow browser notifications to test desktop alerts.');
        return;
      }
    }

    const shown = await sendTestDesktopNotification();
    if (shown) {
      toast.success('Test popup sent — check your screen corner.');
    } else {
      toast.error('Could not display a desktop notification. Check browser and OS settings.');
    }
  }, [userId]);

const stopPolling = useCallback(() => {
  if (pollingIntervalRef.current) {
    clearInterval(pollingIntervalRef.current);
    pollingIntervalRef.current = null;
  }
  pollingModeRef.current = 'off';
  setIsPolling(false);
}, []);

const startPolling = useCallback((immediate = true) => {
  stopPolling();
  if (isLogin || !userId) return;

  const isConnected = isLiveConnectedRef.current;
  pollingModeRef.current = isConnected ? 'connected' : 'fallback';
  setIsPolling(true);
  if (immediate) {
    fetchNotificationsRef.current();
  }

  pollingIntervalRef.current = setInterval(() => {
    const liveConnected = isLiveConnectedRef.current;
    // Skip redundant requests while hidden and Socket.IO is healthy;
    // keep polling if Socket.IO drops while minimized so OS popups still arrive.
    if (document.hidden && liveConnected) {
      return;
    }
    fetchNotificationsRef.current();
    if (!liveConnected && !document.hidden) {
      refreshTicketCachesRef.current();
    }
  }, isConnected ? CONNECTED_NOTIFICATION_POLL_INTERVAL : FALLBACK_POLL_INTERVAL);
}, [isLogin, stopPolling, userId]);

startPollingRef.current = startPolling;

useEffect(() => {
  isMountedRef.current = true;

  if (!userId) {
    stopPolling();
    return;
  }

  startPolling(true);

  return () => {
    isMountedRef.current = false;
    stopPolling();
  };
}, [userId, startPolling, stopPolling]);

useEffect(() => {
  const handleVisibilityChange = () => {
    if (!document.hidden && userId && !isLogin) {
      startPolling(true);
      refreshTicketCaches();
    } else if (document.hidden && userId && !isLogin && !isLiveConnectedRef.current && pollingModeRef.current !== 'fallback') {
      startPolling(false);
    }
  };

  document.addEventListener('visibilitychange', handleVisibilityChange);
  return () => {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  };
  }, [startPolling, refreshTicketCaches, userId, isLogin]);

const markAsRead = async (
  id: number,
  options?: { markTicket?: boolean }
): Promise<void> => {
  const target = notificationsRef.current.find(n => n.id === id);
  const shouldMarkTicket = Boolean(options?.markTicket && target?.ticket_id);

  if (shouldMarkTicket && target?.ticket_id) {
    await markTicketNotificationsRead(target.ticket_id);
    return;
  }

  try {
    const query = options?.markTicket ? '?markTicket=true' : '';
    const res = await axiosInstance.put(`/notifications/${id}/read${query}`);
    if (!res.data) {
      throw new Error(`HTTP error! status: ${res.status}`);
    }

    const resData = res.data?.data;
    if (options?.markTicket && resData?.ticketId) {
      applyLocalTicketRead(Number(resData.ticketId), resData.unreadCount);
      return;
    }

    const wasUnread = Boolean(target && !target.read);
    const nextList = notificationsRef.current.map(n =>
      n.id === id ? { ...n, read: true } : n
    );
    notificationsRef.current = nextList;
    setNotifications(nextList);

    if (typeof resData?.unreadCount === 'number' && !Number.isNaN(resData.unreadCount)) {
      setUnreadCount(Math.max(0, resData.unreadCount));
    } else if (wasUnread) {
      setUnreadCount(prev => Math.max(0, prev - 1));
    }

    syncUnreadCommentTicketsFromList(nextList);
    window.dispatchEvent(
      new CustomEvent('notifications:changed', {
        detail: {
          type: 'read',
          scope: 'single',
          notificationIds: [id],
          ticketId: resData?.ticketId ?? target?.ticket_id ?? null,
          unreadCount: resData?.unreadCount
        }
      })
    );
  } catch (error) {
    console.error('❌ Error marking as read:', error);
    toast.error('Failed to mark notification as read');
  }
};

const markAllAsRead = async (): Promise<void> => {
  if (!userId || unreadCount === 0) return;
  try {
    const res = await axiosInstance.put(`/notifications/user/${userId}/read-all`);
    if (!res.data) {
      throw new Error(`HTTP error! status: ${res.status}`);
    }

    setNotifications(prev => {
      const next = prev.map(n => ({ ...n, read: true }));
      notificationsRef.current = next;
      return next;
    });
    setUnreadCount(0);
    setUnreadCommentTicketIds([]);
    persistUnreadComments([]);
    toast.dismiss();
    activeTicketToastsRef.current.clear();
    window.dispatchEvent(
      new CustomEvent('notifications:changed', {
        detail: { type: 'read', scope: 'all', unreadCount: 0 }
      })
    );
    toast.success('All notifications marked as read');
  } catch (error) {
    console.error('❌ Error marking all as read:', error);
    toast.error('Failed to mark all notifications as read');
  }
};

const value: NotificationContextType = {
  notifications,
  unreadCount,
  markAsRead,
  markTicketNotificationsRead,
  markAllAsRead,
  fetchNotifications,
  isPolling,
  isLiveConnected,
  pushStatus,
  isEnablingPush,
  enablePushNotifications,
  sendTestNotification,
  soundEnabled,
  toggleNotificationSound,
  unseenTicketIds,
  unreadCommentTicketIds,
  isNewTicket,
  hasNewComment,
  markTicketAsSeen,
  markCommentAsSeen,
  syncKnownTickets
};

return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
};

export const useNotifications = (): NotificationContextType => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return context;
};
