// pages/NotificationsPage.tsx
import axiosInstance from 'configs/axios';
import { ArrowLeft, Bell, CheckCheck, ChevronLeft, ChevronRight, Filter } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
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

interface PaginationData {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasMore: boolean;
}

// interface NotificationResponse {
//   success: boolean;
//   data: {
//     notifications: Notification[];
//     unreadCount: number;
//     pagination: PaginationData;
//   };
// }

// const API_BASE_URL = 'http://localhost:4000/api/v1';
const API_BASE_URL = 'https://ticketing_app_api.dcctz.com/api/v1';

const NotificationsPage = () => {
  const navigate = useNavigate();
  const storedUser = localStorage.getItem('user');

  const userId = storedUser ? JSON.parse(storedUser)?.id : 1; // Get from auth context

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [unreadCount, setUnreadCount] = useState<number>(0);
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
    fetchNotifications(currentPage, filter);
  }, [currentPage, filter]);

  const fetchNotifications = async (page: number, filterType: string) => {
    setLoading(true);
    try {
      const url = `${API_BASE_URL}/notifications/${userId}?page=${page}&pageSize=20&filter=${filterType}`;
      const response = await axiosInstance.get(url);
      // const data: NotificationResponse = await response.json();
      const data = response.data;

      if (data.success) {
        setNotifications(data.data.notifications);
        setUnreadCount(data.data.unreadCount);
        setPagination(data.data.pagination);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
      toast.error('Failed to load notifications');
    } finally {
      setLoading(false);
    }
  };

  const handleNotificationClick = async (notification: Notification) => {
    if (!notification.read) {
      await markAsRead(notification.id);
    }

    if (notification.ticket_id) {
      navigate(`/tickets/${notification.ticket_id}`);
    }
  };

  const markAsRead = async (id: number) => {
    try {
      const response = await axiosInstance.put(`${API_BASE_URL}/notifications/${id}/read`);

      if (response.data) {
        setNotifications(prev => prev.map(n => (n.id === id ? { ...n, read: true } : n)));
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
    } catch (error) {
      console.error('Error marking as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const response = await axiosInstance.put(`${API_BASE_URL}/notifications/user/${userId}/read-all`);
      // const response = await fetch(`${API_BASE_URL}/notifications/user/${userId}/read-all`, {
      //   method: 'PUT',
      //   headers: { 'Content-Type': 'application/json' }
      // });

      if (response.data) {
        setNotifications(prev => prev.map(n => ({ ...n, read: true })));
        setUnreadCount(0);
        toast.success('All notifications marked as read');
      }
    } catch (error) {
      console.error('Error marking all as read:', error);
      toast.error('Failed to mark all as read');
    }
  };

  //   const deleteNotification = async (id: number) => {
  //     if (!confirm('Are you sure you want to delete this notification?')) return;

  //     try {
  //       const response = await fetch(`${API_BASE_URL}/notifications/${id}`, {
  //         method: 'DELETE'
  //       });

  //       if (response.ok) {
  //         setNotifications(prev => prev.filter(n => n.id !== id));
  //         toast.success('Notification deleted');

  //         // Refresh if current page is now empty
  //         if (notifications.length === 1 && currentPage > 1) {
  //           setCurrentPage(currentPage - 1);
  //         } else {
  //           fetchNotifications(currentPage, filter);
  //         }
  //       }
  //     } catch (error) {
  //       console.error('Error deleting notification:', error);
  //       toast.error('Failed to delete notification');
  //     }
  //   };

  const formatTimeAgo = (date: Date | string): string => {
    const now = new Date();
    const notificationDate = new Date(date);
    const seconds = Math.floor((now.getTime() - notificationDate.getTime()) / 1000);

    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
    return notificationDate.toLocaleDateString();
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

  const getTypeBadgeColor = (type: string): string => {
    const colors: Record<string, string> = {
      new_ticket: 'bg-green-100 text-green-800',
      ticket_assigned: 'bg-blue-100 text-blue-800',
      sla_warning: 'bg-orange-100 text-orange-800',
      sla_breach: 'bg-red-100 text-red-800',
      escalation: 'bg-purple-100 text-purple-800',
      customer_feedback: 'bg-yellow-100 text-yellow-800',
      new_comment: 'bg-gray-100 text-gray-800'
    };
    return colors[type] || 'bg-gray-100 text-gray-800';
  };

  return (
    <div className="h-full bg-white overflow-scroll !relative ">
      {/* Header */}
      <div className="bg-white border-b  border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button onClick={() => navigate(-1)} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <ArrowLeft size={24} />
              </button>
              <div>
                <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                  <Bell size={28} />
                  Notifications
                </h1>
                <p className="text-sm text-gray-600 mt-1">
                  {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up!'}
                </p>
              </div>
            </div>

            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <CheckCheck size={20} />
                Mark all as read
              </button>
            )}
          </div>

          {/* Filters */}
          <div className="flex items-center gap-2 mt-4">
            <Filter size={18} className="text-gray-500" />
            <button
              onClick={() => {
                setFilter('all');
                setCurrentPage(1);
              }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === 'all' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              All
            </button>
            <button
              onClick={() => {
                setFilter('unread');
                setCurrentPage(1);
              }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === 'unread' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Unread
            </button>
            <button
              onClick={() => {
                setFilter('read');
                setCurrentPage(1);
              }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === 'read' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Read
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        ) : notifications.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-12 text-center">
            <Bell size={64} className="mx-auto mb-4 text-gray-300" />
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No notifications</h3>
            <p className="text-gray-600">
              {filter === 'unread'
                ? "You're all caught up! No unread notifications."
                : filter === 'read'
                ? 'No read notifications yet.'
                : "You don't have any notifications yet."}
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow-sm divide-y divide-gray-200">
            {notifications.map((notification, index) => {
              // Check if this is the first read notification
              const isFirstRead = notification.read && (index === 0 || !notifications[index - 1].read);

              return (
                <div key={notification.id}>
                  {/* Separator */}
                  {isFirstRead && filter === 'all' && (
                    <div className="bg-gray-50 px-6 py-2 text-xs font-semibold text-gray-600 uppercase">
                      Earlier Notifications
                    </div>
                  )}

                  {/* Notification Item */}
                  <div className={`p-6 hover:bg-gray-50 transition-colors ${!notification.read ? 'bg-blue-50' : ''}`}>
                    <div className="flex items-start gap-4">
                      {/* Icon */}
                      <div className="text-3xl flex-shrink-0">{getTypeIcon(notification.type)}</div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-4 mb-2">
                          <div onClick={() => handleNotificationClick(notification)} className="flex-1 cursor-pointer">
                            <div className="flex items-center gap-2 mb-1">
                              <h3
                                className={`text-base font-semibold ${
                                  !notification.read ? 'text-gray-900' : 'text-gray-700'
                                }`}
                              >
                                {notification.title}
                              </h3>
                              {!notification.read && <div className="w-2 h-2 bg-blue-600 rounded-full"></div>}
                            </div>
                            <p className="text-sm text-gray-600 mb-2">{notification.message}</p>
                            <div className="flex items-center gap-3">
                              <span
                                className={`text-xs px-2 py-1 rounded-full font-medium ${getTypeBadgeColor(
                                  notification.type
                                )}`}
                              >
                                {notification.type.replace(/_/g, ' ')}
                              </span>
                              <span className="text-xs text-gray-500">{formatTimeAgo(notification.created_at)}</span>
                            </div>
                          </div>

                          {/* Actions */}
                          {/* <button
                            onClick={() => deleteNotification(notification.id)}
                            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete notification"
                          >
                            <Trash2 size={18} />
                          </button> */}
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
          <div className="mt-6 flex items-center justify-between bg-white rounded-lg shadow-sm p-4">
            <div className="text-sm text-gray-600">
              Showing {(currentPage - 1) * pagination.pageSize + 1} to{' '}
              {Math.min(currentPage * pagination.pageSize, pagination.totalCount)} of {pagination.totalCount}{' '}
              notifications
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="p-2 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft size={20} />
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
                      onClick={() => setCurrentPage(pageNum)}
                      className={`w-10 h-10 rounded-lg font-medium transition-colors ${
                        currentPage === pageNum ? 'bg-blue-600 text-white' : 'text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => setCurrentPage(prev => Math.min(pagination.totalPages, prev + 1))}
                disabled={currentPage === pagination.totalPages}
                className="p-2 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default NotificationsPage;
