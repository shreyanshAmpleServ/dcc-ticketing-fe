import { useQuery } from '@tanstack/react-query';
import { format, subDays, subYears } from 'date-fns';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  LucideIcon,
  MoreHorizontal,
  PieChart as PieChartIcon,
  RotateCcw,
  Ticket,
  TrendingUp
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { useAuth } from 'context/AuthContext';
import { useTheme } from 'context/ThemeContext';
import { getStoredUser, isAdminUser } from 'utils/isAdminUser';
import {
  analiticsDataFn,
  dashboardFn,
  DashboardStats,
  trendsDataFn
} from '../../services/Dashboard';
import { DashboardSkeleton } from '../../components/Loader';
import TicketTable from './TicketTable';
import UrgentTicketCard from './UrgentTickets';
import heroBannerImg from '../../assets/dashboard-hero-bg.jpg';
import priorityShieldBg from '../../assets/priority-shield-bg.jpg';

type OverviewRange = '7D' | '30D' | '90D' | '1Y';

const RANGE_OPTIONS: OverviewRange[] = ['7D', '30D', '90D', '1Y'];

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatBucketLabel(dateKey: string, range: OverviewRange): string {
  const parts = dateKey.split('-').map(Number);
  const year = parts[0];
  const monthIdx = (parts[1] || 1) - 1;
  const day = parts[2];
  const month = MONTH_SHORT[monthIdx] || '';

  if (range === '1Y') {
    return `${month} ${String(year).slice(-2)}`;
  }
  return `${month} ${day || 1}`;
}

function toIsoDateOnly(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function calcDeltaPct(current: number, previous: number): number {
  if (previous <= 0) {
    return current > 0 ? 100 : 0;
  }
  return Math.round(((current - previous) / previous) * 100);
}

function getRangeBounds(endDate: Date, range: OverviewRange) {
  const to = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  let from = subDays(to, 29);
  let interval: 'day' | 'week' | 'month' = 'day';

  if (range === '7D') {
    from = subDays(to, 6);
    interval = 'day';
  } else if (range === '30D') {
    from = subDays(to, 29);
    interval = 'day';
  } else if (range === '90D') {
    from = subDays(to, 89);
    interval = 'week';
  } else if (range === '1Y') {
    from = subYears(to, 1);
    interval = 'month';
  }

  return {
    from: toIsoDateOnly(from),
    to: toIsoDateOnly(to),
    interval
  };
}

interface SparklineDef {
  line: string;
  fillTop: string;
  points: number[];
}

function buildSmoothSparklinePaths(values: number[], width = 180, height = 34) {
  const safe = values.length >= 2 ? values : [2, 3, 2, 4, 3, 5];
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const range = max - min || 1;
  const padTop = 6;
  const padBottom = 3;
  const innerH = height - padTop - padBottom;

  const coords = safe.map((v, i) => ({
    x: (i / (safe.length - 1)) * width,
    y: padTop + (1 - (v - min) / range) * innerH
  }));

  let linePath = `M ${coords[0].x.toFixed(2)},${coords[0].y.toFixed(2)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(2);
    linePath += ` C ${cx},${p0.y.toFixed(2)} ${cx},${p1.y.toFixed(2)} ${p1.x.toFixed(2)},${p1.y.toFixed(2)}`;
  }

  const areaPath = `${linePath} L ${width},${height} L 0,${height} Z`;
  return { linePath, areaPath };
}

const Dashboard: React.FC = () => {
  const { user: authUser } = useAuth();
  const navigate = useNavigate();
  const { darkMode } = useTheme();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedRange, setSelectedRange] = useState<OverviewRange>('30D');
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [dateMenuOpen, setDateMenuOpen] = useState(false);
  const [distMenuOpen, setDistMenuOpen] = useState(false);
  const [activeDistIndex, setActiveDistIndex] = useState<number | null>(null);
  const dateMenuRef = useRef<HTMLDivElement | null>(null);
  const distMenuRef = useRef<HTMLDivElement | null>(null);

  const activeUser = authUser || getStoredUser();
  const isAdmin = isAdminUser(activeUser);
  const scopedUserId = !isAdmin && activeUser?.id ? Number(activeUser.id) : undefined;

  useEffect(() => {
    const fetchDashboard = async (silent = false) => {
      try {
        if (!silent) setLoading(true);
        const data = await dashboardFn(scopedUserId ? { user_id: scopedUserId } : undefined);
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
  }, [scopedUserId]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dateMenuRef.current && !dateMenuRef.current.contains(e.target as Node)) {
        setDateMenuOpen(false);
      }
      if (distMenuRef.current && !distMenuRef.current.contains(e.target as Node)) {
        setDistMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Live Trend Series for Ticket Overview chart
  const rangeBounds = useMemo(
    () => getRangeBounds(selectedDate, selectedRange),
    [selectedDate, selectedRange]
  );

  const { data: trendsRes, isLoading: trendsLoading } = useQuery({
    queryKey: ['dashboard-overview-trends', scopedUserId, rangeBounds.from, rangeBounds.to, rangeBounds.interval],
    queryFn: () =>
      trendsDataFn({
        metric: 'tickets_count',
        interval: rangeBounds.interval,
        from: rangeBounds.from,
        to: rangeBounds.to,
        ...(scopedUserId ? { user_id: scopedUserId } : {})
      } as any),
    staleTime: 60_000
  });

  // Period-over-period analytics (current 30d vs previous 30d) for KPI deltas
  const curFrom = useMemo(() => toIsoDateOnly(subDays(selectedDate, 29)), [selectedDate]);
  const curTo = useMemo(() => toIsoDateOnly(selectedDate), [selectedDate]);
  const prevFrom = useMemo(() => toIsoDateOnly(subDays(selectedDate, 59)), [selectedDate]);
  const prevTo = useMemo(() => toIsoDateOnly(subDays(selectedDate, 30)), [selectedDate]);

  const { data: curAnalytics } = useQuery({
    queryKey: ['dashboard-delta-cur', scopedUserId, curFrom, curTo],
    queryFn: () =>
      analiticsDataFn({
        from: curFrom,
        to: curTo,
        ...(scopedUserId ? { user_id: scopedUserId } : {})
      }),
    staleTime: 60_000
  });

  const { data: prevAnalytics } = useQuery({
    queryKey: ['dashboard-delta-prev', scopedUserId, prevFrom, prevTo],
    queryFn: () =>
      analiticsDataFn({
        from: prevFrom,
        to: prevTo,
        ...(scopedUserId ? { user_id: scopedUserId } : {})
      }),
    staleTime: 60_000
  });

  const chartData = useMemo(() => {
    const rawSeries: Array<{ date: string; value: number | null }> =
      trendsRes?.data?.series || [];
    if (rawSeries.length === 0) return [];
    return rawSeries.map(point => ({
      date: point.date,
      label: formatBucketLabel(point.date, selectedRange),
      tickets: Number(point.value ?? 0)
    }));
  }, [trendsRes, selectedRange]);

  const totalSparkPoints = useMemo(() => {
    const vals = chartData.slice(-10).map(d => d.tickets);
    if (vals.length >= 4 && vals.some(v => v > 0)) return vals;
    return [18, 22, 20, 26, 23, 30, 34, 29, 36];
  }, [chartData]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (!stats) {
    return <p className="text-center text-rose-500 py-12 font-medium">No data available</p>;
  }

  const curTotals = curAnalytics?.data?.totals;
  const prevTotals = prevAnalytics?.data?.totals;

  const deltaTotal = curTotals && prevTotals ? calcDeltaPct(curTotals.tickets_count || 0, prevTotals.tickets_count || 0) : 0;
  const deltaOpen = curTotals && prevTotals ? calcDeltaPct(curTotals.open_count || 0, prevTotals.open_count || 0) : 0;
  const deltaProgress = curTotals && prevTotals ? calcDeltaPct(curTotals.in_progress_count || 0, prevTotals.in_progress_count || 0) : 0;
  const deltaResolved = curTotals && prevTotals ? calcDeltaPct(curTotals.resolved_count || 0, prevTotals.resolved_count || 0) : 0;
  const deltaBreached = curTotals && prevTotals ? calcDeltaPct(curTotals.breached_count || 0, prevTotals.breached_count || 0) : 0;

  const statCards: Array<{
    title: string;
    value: number;
    delta: number;
    icon: LucideIcon;
    iconBg: string;
    iconColor: string;
    iconGlow: string;
    spark: SparklineDef;
    navStatus: string;
  }> = [
    {
      title: 'Total Tickets',
      value: stats.totalTickets || 0,
      delta: deltaTotal,
      icon: Ticket,
      iconBg: darkMode
        ? 'linear-gradient(145deg, rgba(59,130,246,0.24) 0%, rgba(37,99,235,0.14) 100%)'
        : 'linear-gradient(145deg, #eef4ff 0%, #d2e4ff 100%)',
      iconColor: darkMode ? '#7fb3ff' : '#2563eb',
      iconGlow: 'rgba(59, 130, 246, 0.32)',
      spark: { line: '#4b7cf3', fillTop: '#5b8df9', points: totalSparkPoints },
      navStatus: ''
    },
    {
      title: 'Open Tickets',
      value: stats.openTickets || 0,
      delta: deltaOpen,
      icon: CheckCircle2,
      iconBg: darkMode
        ? 'linear-gradient(145deg, rgba(16,185,129,0.24) 0%, rgba(5,150,105,0.14) 100%)'
        : 'linear-gradient(145deg, #e7fcf1 0%, #c6f6dd 100%)',
      iconColor: darkMode ? '#6ee7b7' : '#059669',
      iconGlow: 'rgba(16, 185, 129, 0.32)',
      spark: { line: '#10b981', fillTop: '#34d399', points: [14, 18, 16, 22, 19, 25, 29, 24, 32] },
      navStatus: 'Open'
    },
    {
      title: 'In Progress',
      value: stats.progressTickets || 0,
      delta: deltaProgress,
      icon: Clock,
      iconBg: darkMode
        ? 'linear-gradient(145deg, rgba(139,92,246,0.26) 0%, rgba(124,58,237,0.15) 100%)'
        : 'linear-gradient(145deg, #f3edff 0%, #e0d1ff 100%)',
      iconColor: darkMode ? '#c4b5fd' : '#7c3aed',
      iconGlow: 'rgba(124, 58, 237, 0.3)',
      spark: { line: '#8b5cf6', fillTop: '#a78bfa', points: [10, 14, 18, 12, 15, 21, 17, 26, 22] },
      navStatus: 'In Progress'
    },
    {
      title: 'Resolved',
      value: stats.totalResolved || 0,
      delta: deltaResolved,
      icon: CheckCircle2,
      iconBg: darkMode
        ? 'linear-gradient(145deg, rgba(16,185,129,0.24) 0%, rgba(5,150,105,0.14) 100%)'
        : 'linear-gradient(145deg, #e7fcf1 0%, #c6f6dd 100%)',
      iconColor: darkMode ? '#6ee7b7' : '#059669',
      iconGlow: 'rgba(16, 185, 129, 0.32)',
      spark: { line: '#10b981', fillTop: '#34d399', points: [11, 12, 13, 12, 15, 18, 16, 22, 23] },
      navStatus: 'Resolved'
    },
    {
      title: 'ReOpened',
      value: stats.totalReOpenTicket || 0,
      delta: 0,
      icon: RotateCcw,
      iconBg: darkMode
        ? 'linear-gradient(145deg, rgba(249,115,22,0.24) 0%, rgba(234,88,12,0.14) 100%)'
        : 'linear-gradient(145deg, #fff3e6 0%, #ffddba 100%)',
      iconColor: darkMode ? '#fdba74' : '#ea580c',
      iconGlow: 'rgba(249, 115, 22, 0.32)',
      spark: { line: '#f59e0b', fillTop: '#fbbf24', points: [9, 11, 10, 13, 15, 12, 18, 24, 21] },
      navStatus: 'ReOpened'
    },
    {
      title: 'SLA Breached',
      value: stats.breachedTickets || 0,
      delta: deltaBreached,
      icon: AlertTriangle,
      iconBg: darkMode
        ? 'linear-gradient(145deg, rgba(244,63,94,0.25) 0%, rgba(220,38,38,0.14) 100%)'
        : 'linear-gradient(145deg, #ffeaed 0%, #ffccd5 100%)',
      iconColor: darkMode ? '#fda4af' : '#dc2626',
      iconGlow: 'rgba(244, 63, 94, 0.32)',
      spark: { line: '#f43f5e', fillTop: '#fb7185', points: [12, 16, 13, 15, 19, 17, 26, 33, 29] },
      navStatus: 'SLA Breached'
    }
  ];

  const totalBase = stats.totalTickets || 0;
  const pctOfTotal = (count: number) => (totalBase > 0 ? Math.round((count / totalBase) * 100) : 0);

  const distributionItems = [
    { name: 'Open', value: stats.openTickets || 0, color: '#3b82f6', navStatus: 'Open' },
    { name: 'In Progress', value: stats.progressTickets || 0, color: '#10b981', navStatus: 'In Progress' },
    { name: 'Resolved', value: stats.totalResolved || 0, color: '#f59e0b', navStatus: 'Resolved' },
    { name: 'ReOpened', value: stats.totalReOpenTicket || 0, color: '#8b5cf6', navStatus: 'ReOpened' },
    { name: 'SLA Breached', value: stats.breachedTickets || 0, color: '#f43f5e', navStatus: 'SLA Breached' }
  ];

  const pieSlices = distributionItems.filter(i => i.value > 0);
  const safePieData = pieSlices.length > 0 ? pieSlices : [{ name: 'No tickets', value: 1, color: '#e2e8f0', navStatus: '' }];
  const activeDistItem =
    activeDistIndex !== null && distributionItems[activeDistIndex]
      ? distributionItems[activeDistIndex]
      : null;

  const displayName =
    [activeUser?.first_name, activeUser?.last_name].filter(Boolean).join(' ') ||
    (activeUser as { name?: string })?.name ||
    activeUser?.username ||
    'there';

  const navigateFilteredTickets = (getStatus: string) => {
    navigate('/tickets', {
      state: {
        assigned_agent_id: !isAdmin ? activeUser?.id : undefined,
        resolvedToday: false,
        getStatus
      }
    });
  };

  return (
    <div className="space-y-4 pb-2">
      {/* 1. Hero Welcome Banner */}
      <section className="dash-hero-gradient relative rounded-[20px] min-h-[132px] sm:min-h-[144px] shadow-[0_6px_26px_-6px_rgba(99,102,241,0.18)] border border-white/75 overflow-visible">
        {/* Background illustration clipped to rounded edges */}
        <div className="absolute inset-0 rounded-[20px] overflow-hidden pointer-events-none">
          <img
            src={heroBannerImg}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-[86%_50%] sm:object-[80%_48%]"
          />
          <div
            aria-hidden="true"
            className="dash-hero-overlay absolute inset-0"
            style={{
              background:
                'linear-gradient(95deg, rgba(235,241,254,0.92) 0%, rgba(220,231,253,0.78) 38%, rgba(202,213,253,0.22) 62%, rgba(183,174,252,0) 100%)'
            }}
          />
        </div>

        <div className="relative z-10 px-5 sm:px-7 py-5 sm:py-6 flex flex-col justify-center">
          <h1 className="text-[21px] sm:text-[26px] font-extrabold text-[#0f172a] tracking-[-0.02em] leading-tight">
            Hello {displayName}{' '}
            <span className="inline-block origin-[70%_70%]" role="img" aria-label="wave">
              👋
            </span>
          </h1>
          <p className="text-[12.5px] sm:text-[13.5px] font-medium text-slate-600 mt-1 max-w-[460px]">
            Here&apos;s what&apos;s happening with your support tickets today.
          </p>

          {/* Interactive Date Pill */}
          <div className="relative mt-3 w-fit" ref={dateMenuRef}>
            <button
              type="button"
              onClick={() => setDateMenuOpen(prev => !prev)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[10px] bg-white/85 hover:bg-white backdrop-blur-md border border-white/95 shadow-[0_3px_12px_rgba(30,41,82,0.08)] text-[12px] font-semibold text-slate-800 transition-all"
            >
              <Calendar className="h-3.5 w-3.5 text-slate-700" strokeWidth={2.2} />
              <span>{format(selectedDate, 'EEE, dd MMM yyyy')}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-slate-500 transition-transform ${dateMenuOpen ? 'rotate-180' : ''}`}
                strokeWidth={2.2}
              />
            </button>

            {dateMenuOpen && (
              <div className="dash-card absolute left-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200/80 p-3 z-40 space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Reference Date
                </p>
                <input
                  type="date"
                  value={toIsoDateOnly(selectedDate)}
                  max={toIsoDateOnly(new Date())}
                  onChange={e => {
                    if (e.target.value) {
                      const [y, m, d] = e.target.value.split('-').map(Number);
                      setSelectedDate(new Date(y, m - 1, d));
                      setDateMenuOpen(false);
                    }
                  }}
                  className="w-full px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
                <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                  {[
                    { label: 'Today', days: 0 },
                    { label: '-7d', days: 7 },
                    { label: '-30d', days: 30 }
                  ].map(preset => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setSelectedDate(subDays(new Date(), preset.days));
                        setDateMenuOpen(false);
                      }}
                      className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-[11px] font-semibold text-slate-600 transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. KPI Stat Cards Row (6 Cards) */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {statCards.map((card, index) => (
          <StatCard
            key={card.title}
            idSuffix={`kpi-${index}`}
            title={card.title}
            value={card.value}
            delta={card.delta}
            icon={card.icon}
            iconBg={card.iconBg}
            iconColor={card.iconColor}
            iconGlow={card.iconGlow}
            spark={card.spark}
            onClick={() => navigateFilteredTickets(card.navStatus)}
          />
        ))}
      </section>

      {/* 3. Middle Analytics Row */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1.08fr)_minmax(0,1.02fr)] 2xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1.1fr)_minmax(0,1fr)] gap-4 items-stretch">
        {/* A. Ticket Overview Smooth Area Chart */}
        <div className="md:col-span-2 xl:col-span-1 dash-card rounded-[18px] p-4 sm:p-5 flex flex-col min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="dash-text-primary flex items-center gap-2 text-[15px] font-bold text-[#0f172a] tracking-tight">
              <span className="h-7 w-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <BarChart3 className="h-4 w-4" strokeWidth={2.2} />
              </span>
              <span>Ticket Overview</span>
            </h2>

            {/* Segmented Range Switcher */}
            <div className="inline-flex items-center p-1 rounded-[11px] bg-[#f3f5fc] border border-slate-200/70 gap-0.5">
              {RANGE_OPTIONS.map(range => {
                const active = selectedRange === range;
                return (
                  <button
                    key={range}
                    type="button"
                    onClick={() => setSelectedRange(range)}
                    className={`px-2.5 py-1 rounded-[8px] text-[11.5px] transition-all ${
                      active
                        ? 'text-white font-semibold shadow-[0_4px_12px_rgba(79,70,229,0.35)]'
                        : 'text-slate-600 font-medium hover:text-slate-900'
                    }`}
                    style={
                      active
                        ? { background: 'linear-gradient(90deg, #4f46e5 0%, #6d5dfc 100%)' }
                        : undefined
                    }
                  >
                    {range}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 min-h-[210px] w-full">
            {trendsLoading ? (
              <div className="h-full min-h-[210px] flex items-center justify-center">
                <div className="w-full h-[180px] rounded-xl skeleton-shimmer-soft" />
              </div>
            ) : chartData.length === 0 ? (
              <div className="h-full min-h-[210px] flex flex-col items-center justify-center text-slate-400 text-sm gap-2">
                <TrendingUp className="h-6 w-6 opacity-50" />
                <span>No ticket trend data for this range</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={218}>
                <AreaChart data={chartData} margin={{ top: 14, right: 12, left: -18, bottom: 2 }}>
                  <defs>
                    <linearGradient id="ticketOverviewFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6355f6" stopOpacity={0.34} />
                      <stop offset="55%" stopColor="#7c6cff" stopOpacity={0.14} />
                      <stop offset="100%" stopColor="#8b7dff" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    stroke={darkMode ? 'rgba(148,163,214,0.14)' : '#e9edf7'}
                    strokeDasharray="0"
                    vertical={true}
                    horizontal={true}
                  />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: darkMode ? '#94a3b8' : '#475569', fontSize: 11, fontWeight: 500 }}
                    dy={6}
                    minTickGap={22}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                    tick={{ fill: darkMode ? '#94a3b8' : '#475569', fontSize: 11, fontWeight: 500 }}
                  />
                  <Tooltip
                    cursor={{ stroke: '#8b7dff', strokeWidth: 1, strokeDasharray: '4 4' }}
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const datum = payload[0].payload;
                      return (
                        <div className="bg-white rounded-[10px] px-3 py-1.5 shadow-[0_10px_28px_rgba(30,41,82,0.14)] border border-slate-100 flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full bg-[#5b4be7] shrink-0" />
                          <div className="leading-tight">
                            <div className="text-[12.5px] font-bold text-slate-900 whitespace-nowrap">
                              {datum.tickets} {datum.tickets === 1 ? 'Ticket' : 'Tickets'}
                            </div>
                            <div className="text-[10px] font-medium text-slate-400">{datum.label}</div>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="tickets"
                    stroke="#5b4be7"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#ticketOverviewFill)"
                    dot={props => {
                      const { cx, cy, index } = props;
                      if (cx == null || cy == null) return <g key={`empty-${index}`} />;
                      const showDot =
                        chartData.length <= 14 ||
                        index % Math.max(1, Math.floor(chartData.length / 7)) === 0 ||
                        index === chartData.length - 1;
                      if (!showDot) return <g key={`skip-${index}`} />;
                      return (
                        <circle
                          key={`dot-${index}`}
                          cx={cx}
                          cy={cy}
                          r={4}
                          fill="#5b4be7"
                          stroke={darkMode ? '#141b36' : '#ffffff'}
                          strokeWidth={2}
                        />
                      );
                    }}
                    activeDot={{ r: 5.5, fill: '#5b4be7', stroke: darkMode ? '#141b36' : '#ffffff', strokeWidth: 2.5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* B. Ticket Status Distribution Donut Card */}
        <div className="dash-card rounded-[18px] p-4 sm:p-5 flex flex-col min-w-0">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="dash-text-primary flex items-center gap-1.5 text-[13.5px] font-bold text-[#0f172a] tracking-tight min-w-0 whitespace-nowrap">
              <span className="h-6 w-6 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <PieChartIcon className="h-3.5 w-3.5" strokeWidth={2.3} />
              </span>
              <span>Ticket Status Distribution</span>
            </h2>

            <div className="relative shrink-0" ref={distMenuRef}>
              <button
                type="button"
                onClick={() => setDistMenuOpen(prev => !prev)}
                aria-label="Distribution options"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
              {distMenuOpen && (
                <div className="dash-card absolute right-0 mt-1 w-40 bg-white rounded-xl shadow-xl border border-slate-200/80 py-1 z-30">
                  <Link
                    to="/tickets"
                    onClick={() => setDistMenuOpen(false)}
                    className="block px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 no-underline"
                  >
                    View All Tickets
                  </Link>
                  <Link
                    to="/analytics"
                    onClick={() => setDistMenuOpen(false)}
                    className="block px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 no-underline"
                  >
                    Open Analytics
                  </Link>
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center gap-4">
            {/* Donut Chart — hovering a slice updates center readout so nothing overlaps */}
            <div className="relative h-[156px] w-[156px] shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={safePieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={72}
                    paddingAngle={pieSlices.length > 1 ? 2 : 0}
                    cornerRadius={pieSlices.length > 1 ? 3 : 0}
                    startAngle={90}
                    endAngle={-270}
                    stroke="none"
                    isAnimationActive={true}
                    onMouseEnter={entry => {
                      const idx = distributionItems.findIndex(d => d.name === entry?.name);
                      setActiveDistIndex(idx >= 0 ? idx : null);
                    }}
                    onMouseLeave={() => setActiveDistIndex(null)}
                    onClick={entry => {
                      if (entry?.navStatus) navigateFilteredTickets(entry.navStatus);
                    }}
                  >
                    {safePieData.map(entry => {
                      const isDimmed = activeDistItem !== null && activeDistItem.name !== entry.name;
                      return (
                        <Cell
                          key={entry.name}
                          fill={entry.color}
                          fillOpacity={isDimmed ? 0.28 : 1}
                          style={{
                            cursor: entry.navStatus ? 'pointer' : 'default',
                            transition: 'fill-opacity 180ms ease'
                          }}
                        />
                      );
                    })}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
                {activeDistItem ? (
                  <>
                    <span
                      className="text-[24px] font-extrabold leading-none tabular-nums"
                      style={{ color: activeDistItem.color }}
                    >
                      {activeDistItem.value}
                    </span>
                    <span className="dash-text-primary text-[10.5px] font-semibold text-slate-700 mt-1 leading-tight truncate max-w-[88px]">
                      {activeDistItem.name}
                    </span>
                    <span className="dash-text-secondary text-[10px] font-medium text-slate-500 mt-0.5 tabular-nums">
                      {pctOfTotal(activeDistItem.value)}% of total
                    </span>
                  </>
                ) : (
                  <>
                    <span className="dash-text-primary text-[26px] font-extrabold text-[#0f172a] leading-none tabular-nums">
                      {totalBase}
                    </span>
                    <span className="dash-text-secondary text-[11px] font-semibold text-slate-500 mt-1">
                      Total
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Interactive Full-Width Legend */}
            <ul className="w-full space-y-1">
              {distributionItems.map((item, idx) => {
                const isActive = activeDistIndex === idx;
                return (
                  <li key={item.name}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveDistIndex(idx)}
                      onMouseLeave={() => setActiveDistIndex(null)}
                      onFocus={() => setActiveDistIndex(idx)}
                      onBlur={() => setActiveDistIndex(null)}
                      onClick={() => navigateFilteredTickets(item.navStatus)}
                      className={`w-full flex items-center justify-between gap-3 text-left rounded-lg px-2 py-1 transition-colors ${
                        isActive ? 'bg-slate-100/90 dark:bg-white/[0.08]' : 'hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="dash-text-secondary text-[12px] font-medium text-slate-700 truncate">
                          {item.name}
                        </span>
                      </span>
                      <span className="dash-text-primary text-[12px] font-bold text-slate-900 whitespace-nowrap tabular-nums shrink-0">
                        {item.value}{' '}
                        <span className="dash-text-secondary font-medium text-slate-500">
                          ({pctOfTotal(item.value)}%)
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* C. Urgent Tickets Blush Gradient Card */}
        <div className="min-w-0 h-full flex flex-col">
          <UrgentTicketCard limit={3} />
        </div>
      </section>

      {/* 4. Bottom Row: Recent Tickets + Priority Promo Card */}
      <section className="grid grid-cols-1 xl:grid-cols-[minmax(0,2.85fr)_minmax(0,1.02fr)] gap-4 items-stretch">
        {/* A. Recent Tickets Card */}
        <div className="dash-card rounded-[18px] p-4 sm:p-5 min-w-0 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="dash-text-primary flex items-center gap-2 text-[15px] font-bold text-[#0f172a] tracking-tight">
              <span className="h-7 w-7 rounded-lg bg-indigo-50 text-[#5b4be7] flex items-center justify-center shrink-0">
                <Ticket className="h-4 w-4" strokeWidth={2.2} />
              </span>
              <span>Recent Tickets</span>
            </h2>
            <Link
              to="/tickets"
              className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#4f46e5] hover:text-[#3730a3] transition-colors no-underline shrink-0"
            >
              View All
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.4} />
            </Link>
          </div>
          <TicketTable fetchTickets={true} limit={5} />
        </div>

        {/* B. Your Support Our Priority Card */}
        <div className="relative rounded-[18px] overflow-hidden min-h-[246px] shadow-[0_14px_34px_-10px_rgba(15,23,66,0.55)] border border-indigo-400/20 flex flex-col justify-between p-6">
          <img
            src={priorityShieldBg}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-[76%_50%]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(100deg, rgba(6,11,36,0.88) 0%, rgba(10,17,52,0.55) 45%, rgba(16,32,96,0.12) 100%)'
            }}
          />

          <div className="relative z-10 max-w-[65%]">
            <h3 className="text-[22px] sm:text-[23px] font-bold text-white leading-[1.2] tracking-tight">
              Your Support
              <br />
              Our <span className="text-[#a58cff]">Priority</span>
            </h3>
            <p className="text-[12.5px] font-medium text-blue-100/85 mt-2">
              Quick. Reliable. Always.
            </p>
          </div>

          <div className="relative z-10 pt-5">
            <Link
              to="/tickets"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white hover:bg-blue-50 text-[#0f172a] text-[12.5px] font-bold shadow-[0_8px_22px_rgba(0,0,0,0.28)] transition-all hover:scale-[1.02] active:scale-[0.98] no-underline"
            >
              Get Support
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Dashboard;

const useCountUp = (value: number, duration = 700) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let startTime: number | null = null;
    let rafId = 0;

    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      setCount(Math.floor(progress * value));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setCount(value);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, duration]);

  return count;
};

interface StatCardProps {
  idSuffix: string;
  title: string;
  value: number;
  delta: number;
  icon: LucideIcon;
  iconBg: string;
  iconColor: string;
  iconGlow: string;
  spark: SparklineDef;
  onClick: () => void;
}

const StatCard: React.FC<StatCardProps> = ({
  idSuffix,
  title,
  value,
  delta,
  icon: Icon,
  iconBg,
  iconColor,
  iconGlow,
  spark,
  onClick
}) => {
  const animatedValue = useCountUp(value);
  const { linePath, areaPath } = useMemo(
    () => buildSmoothSparklinePaths(spark.points, 180, 32),
    [spark.points]
  );

  const isNegative = delta < 0;
  const deltaColor =
    title === 'ReOpened'
      ? 'text-orange-500'
      : isNegative
        ? 'text-rose-500'
        : title === 'SLA Breached'
          ? 'text-rose-600'
          : 'text-emerald-600';

  const deltaLabel = `${isNegative ? '↓' : '↑'} ${delta >= 0 ? `+${delta}%` : `${delta}%`}`;
  const gradId = `spark-grad-${idSuffix}`;

  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className="dash-card relative rounded-[16px] overflow-hidden cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_26px_-6px_rgba(30,41,82,0.12)] flex flex-col justify-between min-h-[106px]"
    >
      <div className="px-3.5 pt-3.5 pb-1 flex items-center gap-3">
        <div
          className="dash-kpi-icon-shadow h-10 w-10 rounded-[12px] flex items-center justify-center shrink-0"
          style={
            {
              background: iconBg,
              color: iconColor,
              '--kpi-glow': iconGlow
            } as React.CSSProperties
          }
        >
          <Icon className="h-[20px] w-[20px]" strokeWidth={2.35} />
        </div>

        <div className="min-w-0 flex-1">
          <p className="dash-text-secondary text-[11px] font-semibold text-slate-600 truncate leading-tight">
            {title}
          </p>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="dash-text-primary text-[22px] sm:text-[24px] font-extrabold text-[#0f172a] leading-none tracking-tight tabular-nums">
              {animatedValue}
            </span>
            <span className={`text-[10.5px] font-bold whitespace-nowrap leading-none ${deltaColor}`}>
              {deltaLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom full-width smooth SVG area sparkline */}
      <svg
        viewBox="0 0 180 32"
        preserveAspectRatio="none"
        className="w-full h-[30px] block mt-1"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={spark.fillTop} stopOpacity={0.34} />
            <stop offset="100%" stopColor={spark.fillTop} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={spark.line}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
