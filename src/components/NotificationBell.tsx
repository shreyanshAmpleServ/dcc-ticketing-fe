// NotificationBell.tsx
import React, { useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { useNotifications } from 'context/NotificationContext'; // replace with your path
import { useNavigate } from 'react-router-dom';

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
  const { notifications = [], unreadCount = 0, markAsRead = async () => {} } = useNotifications();
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNotificationClick = async (notification: Notification): Promise<void> => {
    if (!notification.read) {
      await markAsRead(notification.id);
    }

    if (notification.ticket_id) {
      navigate(`/tickets/${notification.ticket_id}`);
      setIsOpen(false);
    }
  };

  const formatTimeAgo = (date: Date | string): string => {
    const now = new Date();
    const notificationDate = new Date(date);
    const seconds = Math.floor((now.getTime() - notificationDate.getTime()) / 1000);

    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
  };

  const getTypeIcon = (type: string): string => {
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

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 text-gray-600 hover:bg-gray-100 rounded-full transition-colors duration-200"
        aria-label="Notifications"
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="absolute top-0 right-0 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-semibold">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 bg-slate-900/20 z-[55] sm:hidden"
            onClick={() => setIsOpen(false)}
          />
          <div className="fixed left-3 right-3 top-[68px] sm:left-auto sm:right-0 sm:top-auto sm:absolute sm:mt-2 sm:w-96 bg-white rounded-2xl sm:rounded-xl shadow-2xl border border-slate-200 z-[60] max-h-[calc(100vh-5.5rem)] sm:max-h-[500px] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 sm:p-4 border-b border-gray-200">
              <h3 className="font-semibold text-gray-900 text-sm sm:text-base">
                Notifications
                {unreadCount > 0 && <span className="ml-2 text-xs sm:text-sm text-gray-500">({unreadCount} unread)</span>}
              </h3>
              <button onClick={() => setIsOpen(false)} className="p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100">
                <X size={18} />
              </button>
            </div>

          <div className="overflow-y-auto flex-1">
            {notifications.length === 0 ? (
              <div className="p-8 text-center">
                <Bell size={48} className="mx-auto mb-4 text-gray-300" />
                <p className="text-gray-500">No notifications yet</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {notifications.map(notification => (
                  <div
                    key={notification.id}
                    onClick={() => handleNotificationClick(notification)}
                    className={`p-4 cursor-pointer transition-colors ${
                      !notification.read ? 'bg-blue-50 hover:bg-blue-100' : 'hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="text-2xl flex-shrink-0">{getTypeIcon(notification.type)}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h4
                            className={`text-sm font-medium ${!notification.read ? 'text-gray-900' : 'text-gray-700'}`}
                          >
                            {notification.title}
                          </h4>
                          {!notification.read && <div className="w-2 h-2 bg-blue-600 rounded-full mt-1" />}
                        </div>
                        <p className="text-sm text-gray-600 mt-1 line-clamp-2">{notification.message}</p>
                        <p className="text-xs text-gray-400 mt-2">{formatTimeAgo(notification.created_at)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {notifications.length > 0 && (
            <div className="p-3 border-t border-gray-200">
              <button
                onClick={() => {
                  navigate('/notifications');
                  setIsOpen(false);
                }}
                className="w-full text-sm text-blue-600 hover:text-blue-700 font-medium"
              >
                View all notifications
              </button>
            </div>
          )}
          </div>
        </>
      )}
    </div>
  );
};

export default NotificationBell;
