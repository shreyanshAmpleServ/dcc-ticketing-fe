// context/NotificationContext.tsx
import axiosInstance from 'configs/axios';
import { createContext, ReactNode, useContext, useEffect, useState, useCallback, useRef } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from './AuthContext';
import { useLocation } from 'react-router-dom';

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
  fetchNotifications: () => Promise<void>;
  isPolling: boolean;
}

interface NotificationProviderProps {
  children: ReactNode;
  // userId: number | null | undefined;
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

// API Configuration
const API_BASE_URL = 'https://ticketing_app_api.dcctz.com/api/v1';
// const API_BASE_URL = 'http://localhost:4000/api/v1';
const POLLING_INTERVAL = 30000; // Poll every 10 seconds

// Create context
const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider = ({ children }: NotificationProviderProps) => {
  const { user } = useAuth();
  const userId = user?.id;
  const { pathname } = useLocation();
  const isLogin = pathname.includes('/login');

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isPolling, setIsPolling] = useState<boolean>(false);
  const [lastNotificationId, setLastNotificationId] = useState<number>(0);

  const pollingIntervalRef = useRef<any>(null);
  const isMountedRef = useRef<boolean>(true);

  // Fetch notifications from API
  const fetchNotifications = useCallback(async (): Promise<void> => {
    if (!userId) return;

    try {
      const res = await axiosInstance.get(`${API_BASE_URL}/notifications/${userId}`);
      // const res = await fetch(`${API_BASE_URL}/notifications/${userId}`, {
      //   headers: {
      //     'Content-Type': 'application/json'
      //   },
      //   credentials: 'include' // Include cookies if needed
      // });

      if (!res.data) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      const data: NotificationResponse = await res.data;

      if (!isMountedRef.current) return;

      // Handle different response formats
      if (data.success && data.data) {
        const newNotifications = data.data.notifications;
        const newUnreadCount = data.data.unreadCount;

        // Check for new notifications
        if (newNotifications.length > 0) {
          const latestId = newNotifications[0].id;

          // If there are new notifications since last check
          if (lastNotificationId > 0 && latestId > lastNotificationId) {
            // Find notifications that are new
            const newerNotifications = newNotifications.filter(n => n.id > lastNotificationId && !n.read);

            // Show toast for each new notification
            newerNotifications.forEach(notification => {
              toast.success(notification.title, {
                duration: 4000,
                icon: getNotificationIcon(notification.type)
              });
            });
          }

          setLastNotificationId(latestId);
        }

        setNotifications(newNotifications);
        setUnreadCount(newUnreadCount);
      } else if (data.notifications && typeof data.unreadCount === 'number') {
        const newNotifications = data.notifications;
        const newUnreadCount = data.unreadCount;

        if (newNotifications.length > 0) {
          const latestId = newNotifications[0].id;

          if (lastNotificationId > 0 && latestId > lastNotificationId) {
            const newerNotifications = newNotifications.filter(n => n.id > lastNotificationId && !n.read);

            newerNotifications.forEach(notification => {
              toast.success(notification.title, {
                duration: 4000,
                icon: getNotificationIcon(notification.type)
              });
            });
          }

          setLastNotificationId(latestId);
        }

        setNotifications(newNotifications);
        setUnreadCount(newUnreadCount);
      }
    } catch (error) {
      console.error('❌ Error fetching notifications:', error);
    }
  }, [userId, lastNotificationId]);

  // Start polling
  const startPolling = useCallback(() => {
    if (pollingIntervalRef.current) return;
    if (isLogin) return;

    setIsPolling(true);
    fetchNotifications();

    pollingIntervalRef.current = setInterval(() => {
      fetchNotifications();
    }, POLLING_INTERVAL);
  }, [fetchNotifications]);

  // Stop polling
  const stopPolling = useCallback(() => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
      setIsPolling(false);
      // console.log('⏹️ Stopped notification polling');
    }
  }, []);

  // Initialize polling when userId changes
  useEffect(() => {
    isMountedRef.current = true;

    if (!userId) {
      stopPolling();
      return;
    }

    startPolling();

    // Cleanup on unmount
    return () => {
      isMountedRef.current = false;
      stopPolling();
    };
  }, [userId, startPolling, stopPolling]);

  // Handle visibility change (pause polling when tab is hidden)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        // console.log('📴 Tab hidden, stopping polling');
        stopPolling();
      } else {
        // console.log('📱 Tab visible, resuming polling');
        startPolling();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [startPolling, stopPolling]);

  // Mark notification as read
  const markAsRead = async (id: number): Promise<void> => {
    try {
      const res = await axiosInstance.put(`${API_BASE_URL}/notifications/${id}/read`);
      // const res = await fetch(`${API_BASE_URL}/notifications/${id}/read`, {
      //   method: 'PUT',
      //   headers: {
      //     'Content-Type': 'application/json'
      //   },
      //   credentials: 'include'
      // });

      if (!res.data) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      // Update local state immediately
      setNotifications(prev => prev.map(n => (n.id === id ? { ...n, read: true } : n)));
      setUnreadCount(prev => Math.max(0, prev - 1));

      console.log('✅ Notification marked as read:', id);
    } catch (error) {
      console.error('❌ Error marking as read:', error);
      toast.error('Failed to mark notification as read');
    }
  };

  // Helper function to get icon based on notification type
  const getNotificationIcon = (type: string): string => {
    const icons: Record<string, string> = {
      new_ticket: '🎫',
      ticket_assigned: '📋',
      sla_warning: '⚠️',
      sla_breach: '🚨',
      escalation: '⬆️',
      customer_feedback: '⭐',
      new_comment: '💬'
    };
    return icons[type] || '🔔';
  };

  const value: NotificationContextType = {
    notifications,
    unreadCount,
    markAsRead,
    fetchNotifications,
    isPolling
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
