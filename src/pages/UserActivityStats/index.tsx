import React, { useEffect, useState } from 'react';
import {
  Activity,
  Building2,
  Calendar,
  CheckCircle,
  Clock,
  Mail,
  Phone,
  Shield,
  Ticket,
  User as UserIcon
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { toast } from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import Loader from '../../components/Loader';
import { getCurrentUserFn } from '../../services/authentication';

const STATUS_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#6366f1', '#6b7280', '#ef4444'];
const PRIORITY_COLORS: Record<string, string> = {
  High: '#ef4444',
  Urgent: '#dc2626',
  Medium: '#f59e0b',
  Low: '#10b981',
  Normal: '#3b82f6'
};

const UserActivityStats: React.FC = () => {
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchUserStats = async () => {
      try {
        setLoading(true);
        const data = await getCurrentUserFn();
        setUserData(data?.user || null);
      } catch (error) {
        toast.error('Failed to load activity stats');
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    fetchUserStats();
  }, []);

  if (loading) {
    return <Loader variant="bars" size="md" text="Loading activity stats..." />;
  }

  if (!userData) {
    return <p className="text-center text-red-500 py-8">No activity data available</p>;
  }

  const stats = userData.activity_stats || {
    total_tickets: userData.total_tickets || 0,
    active_tickets: userData.active_tickets || 0,
    resolved_tickets: userData.resolved_tickets || 0,
    avg_response_hours: userData.avg_response_hours || 0,
    sla_compliance: userData.sla_compliance ?? 100,
    by_status: [],
    by_priority: [],
    recent_activity: []
  };

  const statusData = stats.by_status || [];
  const priorityData = stats.by_priority || [];
  const recentActivity = stats.recent_activity || [];

  const formatDateTime = (val?: string) => {
    if (!val) return 'N/A';
    const d = new Date(val);
    return isNaN(d.getTime()) ? 'N/A' : d.toLocaleString();
  };

  return (
    <div className="space-y-6">
      {/* User Details Summary */}
      <div className="bg-gray-50 rounded-xl border border-gray-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
            <UserIcon className="h-4 w-4 text-primary-600" />
            User Details
          </h3>
          <span
            className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${
              userData.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
            }`}
          >
            {userData.is_active ? 'Active' : 'Inactive'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div className="flex items-start gap-2.5">
            <UserIcon className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-gray-500">Full Name</p>
              <p className="font-medium text-gray-900 capitalize">
                {userData.first_name} {userData.last_name}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Mail className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-gray-500">Email</p>
              <p className="font-medium text-gray-900 truncate">{userData.email || 'N/A'}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Shield className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-gray-500">Role</p>
              <p className="font-medium text-gray-900 capitalize">{userData.user_role?.name || 'N/A'}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Building2 className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-gray-500">Department</p>
              <p className="font-medium text-gray-900">{userData.user_department?.department_name || 'N/A'}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Phone className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-gray-500">Phone</p>
              <p className="font-medium text-gray-900">{userData.phone || 'N/A'}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Clock className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-gray-500">Last Login</p>
              <p className="font-medium text-gray-900">{formatDateTime(userData.last_login_at)}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Calendar className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-gray-500">Member Since</p>
              <p className="font-medium text-gray-900">
                {userData.created_at ? new Date(userData.created_at).toLocaleDateString() : 'N/A'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <CheckCircle className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-gray-500">Resolved Tickets</p>
              <p className="font-medium text-gray-900">{stats.resolved_tickets}</p>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-blue-50 p-5 rounded-xl border border-blue-200">
          <div className="flex items-center">
            <Ticket className="h-8 w-8 text-blue-600" />
            <div className="ml-4">
              <p className="text-sm font-medium text-blue-600">Total Tickets</p>
              <p className="text-2xl font-bold text-blue-900">{stats.total_tickets}</p>
            </div>
          </div>
        </div>

        <div className="bg-green-50 p-5 rounded-xl border border-green-200">
          <div className="flex items-center">
            <CheckCircle className="h-8 w-8 text-green-600" />
            <div className="ml-4">
              <p className="text-sm font-medium text-green-600">Active Tickets</p>
              <p className="text-2xl font-bold text-green-700">{stats.active_tickets}</p>
            </div>
          </div>
        </div>

        <div className="bg-yellow-50 p-5 rounded-xl border border-yellow-200">
          <div className="flex items-center">
            <Clock className="h-8 w-8 text-yellow-600" />
            <div className="ml-4">
              <p className="text-sm font-medium text-yellow-700">Avg Response (h)</p>
              <p className="text-2xl font-bold text-yellow-700">{stats.avg_response_hours}</p>
            </div>
          </div>
        </div>

        <div className="bg-purple-50 p-5 rounded-xl border border-purple-200">
          <div className="flex items-center">
            <Activity className="h-8 w-8 text-purple-600" />
            <div className="ml-4">
              <p className="text-sm font-medium text-purple-600">SLA Compliance</p>
              <p className="text-2xl font-bold text-purple-700">{stats.sla_compliance}%</p>
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tickets by Status */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h4 className="text-sm font-semibold text-gray-900 mb-4">Tickets by Status</h4>
          {statusData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusData} margin={{ top: 10, right: 16, left: -10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="value" name="Tickets" radius={[6, 6, 0, 0]}>
                    {statusData.map((_: any, index: number) => (
                      <Cell key={`status-${index}`} fill={STATUS_COLORS[index % STATUS_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-gray-400">
              No status data available
            </div>
          )}
        </div>

        {/* Tickets by Priority */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h4 className="text-sm font-semibold text-gray-900 mb-4">Tickets by Priority</h4>
          {priorityData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={priorityData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={85}
                    paddingAngle={3}
                  >
                    {priorityData.map((entry: any, index: number) => (
                      <Cell
                        key={`priority-${index}`}
                        fill={PRIORITY_COLORS[entry.name] || STATUS_COLORS[index % STATUS_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-gray-400">
              No priority data available
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h4 className="text-sm font-semibold text-gray-900 mb-4">Recent Activity</h4>
        {recentActivity.length > 0 ? (
          <div className="divide-y divide-gray-100">
            {recentActivity.map((item: any) => (
              <div
                key={item.id}
                onClick={() => navigate(`/tickets/${item.id}`)}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-gray-50 px-2 rounded-lg cursor-pointer transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-primary-600">#{item.ticket_number}</span>
                    <span className="text-sm font-medium text-gray-900 truncate">{item.subject}</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Updated {formatDateTime(item.updated_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-gray-100 text-gray-700">
                    {item.priority}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${
                      (item.status || '').toLowerCase() === 'open'
                        ? 'bg-green-100 text-green-700'
                        : (item.status || '').toLowerCase() === 'closed' ||
                          (item.status || '').toLowerCase() === 'resolved'
                        ? 'bg-gray-200 text-gray-700'
                        : 'bg-yellow-100 text-yellow-700'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-400 text-center py-6">No recent ticket activity</p>
        )}
      </div>
    </div>
  );
};

export default UserActivityStats;
