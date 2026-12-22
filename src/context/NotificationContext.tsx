// context/NotificationContext.tsx
import axiosInstance from 'configs/axios';
import { createContext, ReactNode, useContext, useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  enableWebPushForUser,
  getInitialWebPushStatus,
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

// Types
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

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  markAsRead: (id: number) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  fetchNotifications: () => Promise<void>;
  isPolling: boolean;
  isLiveConnected: boolean;
  pushStatus: WebPushStatus;
  isEnablingPush: boolean;
  enablePushNotifications: () => Promise<void>;
  soundEnabled: boolean;
  toggleNotificationSound: () => void;
  unseenTicketIds: number[];
  isNewTicket: (ticketId?: number | null) => boolean;
  markTicketAsSeen: (ticketId?: number | null) => void;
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
  'https://ticketing_app_api.dcctz.com/api/v1/';
const getSocketOrigin = (apiUrl: string): string => {
  try {
    return new URL(apiUrl).origin;
  } catch {
    return 'https://ticketing_app_api.dcctz.com';
  }
};
const SOCKET_URL = getSocketOrigin(RAW_API_URL);
const FALLBACK_POLL_INTERVAL = 15000;
const CONNECTED_NOTIFICATION_POLL_INTERVAL = 30000;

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
  const seenTicketIdsRef = useRef<Set<number>>(new Set());
  const baselineTimeRef = useRef<number>(Date.now());
  const lastNotificationIdRef = useRef<number>(0);
  const pollingIntervalRef = useRef<any>(null);
  const socketRef = useRef<Socket | null>(null);
  const seenCreatedTicketIdsRef = useRef<Set<number>>(new Set());
  const seenNotificationIdsRef = useRef<Set<number>>(new Set());
  const isMountedRef = useRef<boolean>(true);
  const isLiveConnectedRef = useRef<boolean>(false);
  const isFetchingNotificationsRef = useRef<boolean>(false);

  const storageKeys = useMemo(
    () =>
      userId
        ? {
            unseen: `unseen_ticket_ids_${userId}`,
            seen: `seen_ticket_ids_${userId}`,
            baseline: `ticket_seen_baseline_${userId}`
          }
        : null,
    [userId]
  );

  useEffect(() => {
    if (!storageKeys) {
      setUnseenTicketIds([]);
      seenTicketIdsRef.current = new Set();
      return;
    }

    try {
      const savedUnseen = JSON.parse(localStorage.getItem(storageKeys.unseen) || '[]');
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
    }
  }, [userId]);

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
    },
    [persistUnseen, storageKeys]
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
      ticketNumber?: string | number | null;
      source?: string | null;
      customer?: string | null;
      actionLabel?: string;
      duration?: number;
      onView?: () => void;
    }) => {
      const duration = options.duration ?? 6000;
      const position = isPhoneView() ? 'bottom-center' : 'bottom-right';
      toast.custom(
        t => (
          <NotificationToast
            visible={t.visible}
            type={options.type}
            title={options.title}
            subtitle={options.subtitle}
            ticketNumber={options.ticketNumber}
            source={options.source}
            customer={options.customer}
            actionLabel={options.actionLabel}
            durationMs={duration}
            onView={
              options.onView
                ? () => {
                    toast.dismiss(t.id);
                    options.onView?.();
                  }
                : undefined
            }
            onDismiss={() => toast.dismiss(t.id)}
          />
        ),
        { duration, position }
      );
    },
    []
  );

  const refreshTicketCaches = useCallback(
    (ticketId?: number) => {
      queryClient.invalidateQueries({ queryKey: ['ticket'] }, { cancelRefetch: false });
      queryClient.invalidateQueries({ queryKey: ['tickets'] }, { cancelRefetch: false });
      queryClient.invalidateQueries({ queryKey: ['ticket-list'] }, { cancelRefetch: false });
      queryClient.invalidateQueries({ queryKey: ['ticket-search'] }, { cancelRefetch: false });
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
                      showNotificationToast({
                        type: notification.type,
                        title: notification.title,
                        subtitle: notification.message,
                        ticketNumber: notification.ticket_id,
                        actionLabel: 'View ticket',
                        duration: 5500,
                        onView: notification.ticket_id
                          ? () => navigateRef.current(`/tickets/${notification.ticket_id}`)
                          : () => navigateRef.current('/notifications')
                      });
                    });
                    playNotificationSound();
                  }
            }

            lastNotificationIdRef.current = latestId;
          }

            setNotifications(newNotifications);
            setUnreadCount(newUnreadCount);
          } catch (error) {
            console.error('❌ Error fetching notifications:', error);
          } finally {
            isFetchingNotificationsRef.current = false;
          }
        }, [userId, showNotificationToast]);

  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const refreshTicketCachesRef = useRef(refreshTicketCaches);
  refreshTicketCachesRef.current = refreshTicketCaches;
  const fetchNotificationsRef = useRef(fetchNotifications);
  fetchNotificationsRef.current = fetchNotifications;
  const addUnseenTicketIdRef = useRef(addUnseenTicketId);
  addUnseenTicketIdRef.current = addUnseenTicketId;
  const showNotificationToastRef = useRef(showNotificationToast);
  showNotificationToastRef.current = showNotificationToast;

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

    const socket = io(SOCKET_URL, {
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
    });

    socket.on('disconnect', () => {
      isLiveConnectedRef.current = false;
      setIsLiveConnected(false);
    });

    socket.on('connect_error', () => {
      isLiveConnectedRef.current = false;
      setIsLiveConnected(false);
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

        showNotificationToastRef.current({
          type: 'new_ticket',
          title: payload.subject || 'New Support Request',
          ticketNumber: payload.ticket_number || ticketId,
          customer: payload.customer_name || payload.customer_email || undefined,
          source: payload.source || 'Inbound Ticket',
          actionLabel: 'View ticket',
          duration: 6000,
          onView: () => navigateRef.current(`/tickets/${ticketId}`)
        });
      }

    refreshTicketCachesRef.current(ticketId || undefined);
    fetchNotificationsRef.current();
  });

    socket.on('ticket:updated', (payload: any) => {
      refreshTicketCachesRef.current(payload?.id ? Number(payload.id) : undefined);
      fetchNotificationsRef.current();
});

socket.on('notification', (notif: Notification) => {
  if (!notif?.id) return;
  if (seenNotificationIdsRef.current.has(notif.id)) return;
  if (seenNotificationIdsRef.current.size > 300) {
    seenNotificationIdsRef.current.clear();
  }
  seenNotificationIdsRef.current.add(notif.id);
  setNotifications(prev => (prev.some(n => n.id === notif.id) ? prev : [notif, ...prev]));
  if (!notif.read) {
    setUnreadCount(prev => prev + 1);
  }
  lastNotificationIdRef.current = Math.max(lastNotificationIdRef.current, notif.id);
  playNotificationSound();
  showNotificationToastRef.current({
    type: notif.type,
    title: notif.title,
    subtitle: notif.message,
    ticketNumber: notif.ticket_id,
    actionLabel: notif.ticket_id ? 'View ticket' : 'Open',
    duration: 5500,
    onView: () => navigateRef.current(notif.ticket_id ? `/tickets/${notif.ticket_id}` : '/notifications')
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
      const body = payload.notification?.body || data.body || data.message || '';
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

      playNotificationSound();

      showNotificationToastRef.current({
        type,
        title,
        subtitle: body,
        ticketNumber: ticketId || null,
        actionLabel: ticketId ? 'View ticket' : 'Open',
        duration: 6000,
        onView: () => navigateRef.current(safePath)
      });

      refreshTicketCachesRef.current(ticketId || undefined);
      fetchNotificationsRef.current();
    });

    return unsubscribe;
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
              ? 'Browser push notifications enabled'
              : 'Push token generated (backend registration endpoint pending)'
          );
        } else {
          toast.error('Could not retrieve Firebase push token');
        }
      } else if (result.status === 'denied') {
        toast.error('Notifications are blocked. Please allow them in your browser settings.');
      } else if (result.status === 'missing_vapid_key') {
        toast.error('Missing VITE_FIREBASE_VAPID_KEY in frontend environment config.');
      } else if (result.status === 'unsupported') {
        toast.error('Push notifications require HTTPS (or localhost) and a supported browser.');
      }
    } finally {
      if (isMountedRef.current) {
        setIsEnablingPush(false);
      }
    }
  }, [userId, isEnablingPush]);

const stopPolling = useCallback(() => {
  if (pollingIntervalRef.current) {
    clearInterval(pollingIntervalRef.current);
    pollingIntervalRef.current = null;
    setIsPolling(false);
  }
}, []);

const startPolling = useCallback(() => {
  stopPolling();
  if (isLogin || !userId) return;

  setIsPolling(true);
  fetchNotificationsRef.current();

  pollingIntervalRef.current = setInterval(() => {
    fetchNotificationsRef.current();
    // If socket is disconnected, silently sync ticket lists/dashboard as fallback
    if (!isLiveConnectedRef.current) {
      refreshTicketCachesRef.current();
    }
  }, isLiveConnectedRef.current ? CONNECTED_NOTIFICATION_POLL_INTERVAL : FALLBACK_POLL_INTERVAL);
}, [isLogin, stopPolling, userId]);

useEffect(() => {
  isMountedRef.current = true;

  if (!userId) {
    stopPolling();
    return;
  }

  startPolling();

  return () => {
    isMountedRef.current = false;
    stopPolling();
  };
}, [userId, startPolling, stopPolling]);

useEffect(() => {
  const handleVisibilityChange = () => {
    if (document.hidden) {
      stopPolling();
    } else {
      startPolling();
      refreshTicketCaches();
    }
  };

  document.addEventListener('visibilitychange', handleVisibilityChange);
  return () => {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  };
  }, [startPolling, stopPolling, refreshTicketCaches]);

const markAsRead = async (id: number): Promise<void> => {
  try {
    const res = await axiosInstance.put(`/notifications/${id}/read`);
    if (!res.data) {
      throw new Error(`HTTP error! status: ${res.status}`);
    }

    setNotifications(prev => prev.map(n => (n.id === id ? { ...n, read: true } : n)));
    setUnreadCount(prev => Math.max(0, prev - 1));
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

    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    setUnreadCount(0);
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
  markAllAsRead,
  fetchNotifications,
  isPolling,
  isLiveConnected,
  pushStatus,
  isEnablingPush,
  enablePushNotifications,
  soundEnabled,
  toggleNotificationSound,
  unseenTicketIds,
  isNewTicket,
  markTicketAsSeen,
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
