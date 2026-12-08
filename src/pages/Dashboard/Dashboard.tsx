import { AlertTriangle, ArrowRight, CheckCircle, Clock, Ticket, TrendingUp } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import { dashboardFn, DashboardStats } from '../../services/Dashboard';
// import urgentIllustration from '../../assets/Urgent-rafiki.svg';
import TicketTable from './TicketTable';
import UrgentTicketCard from './UrgentTickets';
import { getStoredUser, isAdminUser } from 'utils/isAdminUser';
import { useAuth } from 'context/AuthContext';

const Dashboard: React.FC = () => {
  const { user: authUser } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const navigate = useNavigate();
  // const [tickets, setTickets] = useState<TicketType[]>([]);
  const [loading, setLoading] = useState(true);

  // const [selectedTicketKeys, setSelectedTicketKeys] = useState<React.Key[]>([]);
  // const [selected, setSelected] = useState<TicketType | null>(null);
  // const [open, setOpen] = useState(false);

  // Pagination
  // const [currentPage, setCurrentPage] = useState(1);
  // const [pageSize, setPageSize] = useState(5);
  // const [pagination, setPagination] = useState<any>(null);

  // Fetch tickets from dashboard API
  useEffect(() => {
    const activeUser = authUser || getStoredUser();
    const fetchDashboard = async (silent = false) => {
      try {
        if (!silent) setLoading(true);
        const data = await dashboardFn(
          !isAdminUser(activeUser) && activeUser?.id ? { user_id: Number(activeUser.id) } : undefined
        );
        setStats(data.stats);
      } catch (error) {
        if (!silent) {
          toast.error('Failed to load dashboard data!');
        }
        console.error(error);
      } finally {
        if (!silent) setLoading(false);
      }
    };

    fetchDashboard(false);

    const handleRealtime = () => fetchDashboard(true);
    window.addEventListener('ticket:realtime', handleRealtime);
    return () => window.removeEventListener('ticket:realtime', handleRealtime);
  }, [authUser?.id, isAdminUser(authUser)]);

  // const handleDeleteTicket = (ticket: TicketType) => {
  //   //console.log('Delete ticket', ticket.id);
  //   // TODO: Implement API call for deleting ticket
  // };

  // const handleDeleteSelected = (keys: React.Key[]) => {
  //   //console.log('Delete selected tickets', keys);
  //   // TODO: Implement API call for deleting multiple tickets
  // };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-[70vh]">
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-blue-600"></div>
      </div>
    );
  }

  if (!stats) {
    return <p className="text-center text-red-500">No data available</p>;
  }

  // Get recent 5 tickets
  // const recentTickets = tickets
  //   .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  //   .slice(0, 5);

  // // Get urgent tickets
  // const urgentTickets = tickets.filter(
  //   t => t.priority === 'high' && (t.status === 'open' || t.status === 'in-progress')
  // );

  const statCards = [
    {
      title: 'Total Tickets',
      value: stats.totalTickets,
      icon: Ticket,
      iconClass: 'bg-blue-50 text-blue-600 border-blue-100',
      valueClass: 'text-slate-900'
    },
    {
      title: 'Open Tickets',
      value: stats.openTickets,
      icon: Clock,
      iconClass: 'bg-orange-50 text-orange-600 border-orange-100',
      valueClass: 'text-orange-600'
    },
    {
      title: 'In Progress',
      value: stats.progressTickets,
      icon: TrendingUp,
      iconClass: 'bg-purple-50 text-purple-600 border-purple-100',
      valueClass: 'text-purple-600'
    },
    // {
    //   title: 'Resolved Today',
    //   value: stats.resolvedToday,
    //   icon: CheckCircle,
    //   iconClass: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    //   valueClass: 'text-emerald-600'
    // },
    {
      title: 'Total Resolved',
      value: stats.totalResolved,
      icon: CheckCircle,
      iconClass: 'bg-teal-50 text-teal-600 border-teal-100',
      valueClass: 'text-teal-700'
    },
    {
      title: 'ReOpened',
      value: stats.totalReOpenTicket,
      icon: Clock,
      iconClass: 'bg-amber-50 text-amber-600 border-amber-100',
      valueClass: 'text-amber-600'
    },
    {
      title: 'SLA Breached',
      value: stats.breachedTickets,
      icon: AlertTriangle,
      iconClass: 'bg-red-50 text-red-600 border-red-100',
      valueClass: 'text-red-600'
    }
  ];

  const currentUser = authUser || getStoredUser();
  const displayName =
    [currentUser?.first_name, currentUser?.last_name].filter(Boolean).join(' ') ||
    (currentUser as { name?: string })?.name ||
    currentUser?.username ||
    'there';

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2.5 sm:gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Hello {displayName}</h1>
          <p className="text-xs sm:text-sm text-gray-600">Here&apos;s what&apos;s happening with your support tickets today.</p>
        </div>
        <Link
          to="/tickets"
          className="hidden sm:inline-flex bg-primary-600 text-white px-4 py-2 rounded-xl hover:bg-primary-700 transition-colors items-center justify-center text-sm font-medium shrink-0 shadow-xs"
        >
          View All Tickets
          <ArrowRight className="ml-2 h-4 w-4" />
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-4">
        {statCards.map((stat, index) => (
          <StatCard
            key={index}
            title={stat.title}
            value={stat.value || 0}
            icon={stat.icon}
            iconClass={stat.iconClass}
            valueClass={stat.valueClass}
            onClick={() =>
              navigate('/tickets', {
                state: {
                  assigned_agent_id: !isAdminUser(authUser || getStoredUser())
                    ? (authUser || getStoredUser())?.id
                    : undefined,
                  resolvedToday: stat.title === 'Resolved Today',
                  getStatus:
                    stat.title === 'SLA Breached'
                      ? 'SLA Breached'
                      : stat.title === 'Open Tickets'
                        ? 'Open'
                        : stat.title === 'In Progress'
                          ? 'In Progress'
                          : stat.title === 'Resolved Today' || stat.title === 'Total Resolved'
                            ? 'Resolved'
                            : stat.title === 'ReOpened'
                              ? 'ReOpened'
                              : ''
                }
              })
            }
          />
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Tickets Table */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-md border border-gray-200 p-3.5 sm:p-6 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4">
            <h2 className="text-lg sm:text-xl font-semibold text-gray-900">Recent Tickets</h2>
            <Link
              to="/tickets"
              className="sm:hidden inline-flex items-center text-xs font-medium text-primary-600 hover:text-primary-700 shrink-0"
            >
              View All
              <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Link>
          </div>
          <TicketTable
            fetchTickets={true}
          // pageSize={5}
          // pagination={null}
          // setPageSize={() => {}}
          // setCurrentPage={() => {}}
          />
        </div>

        {/* Side Column */}
        <div className="space-y-6">
          {/* Urgent Tickets Card (showing recentTickets data) */}
          <UrgentTicketCard limit={3} />

          {/* Performance Card */}
          {/* <div className="bg-white rounded-xl shadow-md border border-gray-200 overflow-hidden">
            <div className="p-5 border-b border-gray-100">
              <h2 className="text-lg font-semibold text-gray-900">Performance</h2>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-green-500" />
                  <span className="text-gray-600 text-sm">Avg Resolution Time</span>
                </div>
                <span className="font-medium text-sm">{stats.avg_resolution_time}h</span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-blue-500" />
                  <span className="text-gray-600 text-sm">Active Agents</span>
                </div>
                <span className="font-medium text-sm">3</span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Star className="h-5 w-5 text-yellow-400" />
                  <span className="text-gray-600 text-sm">Customer Satisfaction</span>
                </div>
                <span className="font-medium text-sm">{stats.customer_satisfaction}/5</span>
              </div>
            </div>
          </div> */}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;

const useCountUp = (value: number, duration = 800) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let startTime: number | null = null;

    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      setCount(Math.floor(progress * value));
      if (progress < 1) requestAnimationFrame(step);
    };

    requestAnimationFrame(step);
  }, [value, duration]);

  return count;
};

type StatCardProps = {
  title: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  iconClass?: string;
  valueClass?: string;
  className?: string;
  onClick: () => void;
};

const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  icon: Icon,
  iconClass = 'bg-blue-50 text-blue-600 border-blue-100',
  valueClass = 'text-gray-900',
  className = '',
  onClick
}) => {
  const animatedValue = useCountUp(value);

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl shadow-xs p-2.5 sm:p-3 border border-slate-200/80 cursor-pointer hover:shadow-md hover:border-slate-300 transition flex flex-col justify-between gap-1.5 sm:gap-2 ${className}`}
    >
      <div className="flex items-center justify-between gap-1.5">
        <p className="text-[11px] sm:text-[13px] font-medium text-slate-600 truncate">{title}</p>
        <span className={`h-6 w-6 sm:h-7 sm:w-7 rounded-lg border flex items-center justify-center shrink-0 ${iconClass}`}>
          <Icon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
        </span>
      </div>
      <p className={`text-xl sm:text-3xl font-bold leading-none ${valueClass}`}>{animatedValue}</p>
    </div>
  );
};

// <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-7 gap-4">
//   {statCards.map((stat, index) => (
//     <div key={index} className="bg-white rounded-lg shadow-sm p-2.5 border border-gray-200">
//       <div
//         className="flex items-center justify-center"
//         onClick={() =>
//           navigate('/tickets', {
//             state: {
//               assigned_agent_id:
//                 JSON.parse(localStorage.getItem('user') as any)?.role_name.toLowerCase() !== 'admin'
//                   ? JSON.parse(localStorage.getItem('user') as any)?.id
//                   : undefined,
//               getStatus:
//                 stat.title === 'SLA Breached'
//                   ? 'SLA Breached'
//                   : stat.title === 'Open Tickets'
//                     ? 'Open'
//                     : stat.title === 'In Progress'
//                       ? 'In Progress'
//                       : stat.title === 'Resolved Today'
//                         ? 'Resolved'
//                         : stat.title === 'ReOpened'
//                           ? 'ReOpened'
//                           : ''
//             }
//           })
//         }
//       >
//         <div>
//           <p className="text-sm font-medium whitespace-nowrap text-gray-600">{stat.title}</p>
//           <p className="text-3xl text-center font-bold text-gray-900 mt-2">{useCountUp(stat.value || 0)}</p>
//           {/* <p className="text-sm text-green-600 mt-1">{stat.change} from last week</p> */}
//         </div>
//         {/* <div className={`${stat.color} p-3 rounded-lg`}>
//           <stat.icon className="h-6 w-6 text-white" />
//         </div> */}
//       </div>
//     </div>
//   ))}
// </div>
