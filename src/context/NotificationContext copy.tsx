// context/NotificationContext.tsx
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { io } from 'socket.io-client';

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
}

interface NotificationProviderProps {
  children: ReactNode;
  userId: number | null | undefined;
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

// Create context
const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider = ({ children, userId }: NotificationProviderProps) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  //   const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    if (!userId) return;

    console.log('🔌 Initializing Socket connection for user:', userId);

    // Connect to Socket.IO
    const socketInstance = io('https://ticketing_app_api.dcctz.com', {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5
    });

    socketInstance.on('connect', () => {
      console.log('✅ Socket connected:', socketInstance.id);
      socketInstance.emit('join', userId);
    });

    socketInstance.on('notification', (notification: Notification) => {
      console.log('📨 New notification received:', notification);

      // Add notification to state (avoid duplicates)
      setNotifications(prev => {
        const exists = prev.some(n => n.id === notification.id);
        if (exists) {
          console.log('⚠️ Notification already exists, skipping');
          return prev;
        }
        console.log('✅ Adding new notification to state');
        return [notification, ...prev];
      });

      // Increment unread count
      setUnreadCount(prev => prev + 1);

      // Show toast notification
      toast.success(notification.title, {
        duration: 4000,
        icon: '🔔'
      });
    });

    socketInstance.on('disconnect', (reason: string) => {
      console.log('❌ Socket disconnected:', reason);
    });

    socketInstance.on('connect_error', (error: Error) => {
      console.error('❌ Socket connection error:', error);
    });

    // setSocket(socketInstance);

    // Fetch initial notifications
    fetchNotifications();

    // Cleanup
    return () => {
      if (socketInstance) {
        console.log('🔌 Cleaning up socket connection');
        socketInstance.emit('leave', userId);
        socketInstance.disconnect();
      }
    };
  }, [userId]);

  const fetchNotifications = async (): Promise<void> => {
    if (!userId) return;

    try {
      console.log('📥 Fetching notifications for user:', userId);

      // ✅ FIXED: Correct API endpoint
      const res = await fetch(`${API_BASE_URL}/notifications/${userId}`);

      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      const data: NotificationResponse = await res.json();
      console.log('📥 Fetched notifications:', data);

      // Handle different response formats
      if (data.success && data.data) {
        setNotifications(data.data.notifications);
        setUnreadCount(data.data.unreadCount);
        console.log(`✅ Loaded ${data.data.notifications.length} notifications`);
      } else if (data.notifications && typeof data.unreadCount === 'number') {
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount);
        console.log(`✅ Loaded ${data.notifications.length} notifications`);
      }
    } catch (error) {
      console.error('❌ Error fetching notifications:', error);
      //   toast.error('Failed to load notifications');
    }
  };

  const markAsRead = async (id: number): Promise<void> => {
    try {
      console.log('📖 Marking notification as read:', id);

      // ✅ FIXED: Complete URL with base path
      const res = await fetch(`${API_BASE_URL}/notifications/${id}/read`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      // Update local state
      setNotifications(prev => prev.map(n => (n.id === id ? { ...n, read: true } : n)));
      setUnreadCount(prev => Math.max(0, prev - 1));

      console.log('✅ Notification marked as read');
    } catch (error) {
      console.error('❌ Error marking as read:', error);
      toast.error('Failed to mark notification as read');
    }
  };

  const value: NotificationContextType = {
    notifications,
    unreadCount,
    markAsRead,
    fetchNotifications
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
