import { useQuery } from '@tanstack/react-query';
import { useAuth } from 'context/AuthContext';
import { format } from 'date-fns';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import {
  Activity,
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Layers,
  Star,
  Target,
  Ticket as TicketIcon,
  TrendingUp,
  Users
} from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart as RechartsPieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { isAdminUser } from 'utils/isAdminUser';

import {
  agentsPerformanceFn,
  analiticsDataFn,
  hourlyDataFn,
  priorityDataFn,
  trendsDataFn
} from '../services/Dashboard';
import { usersOptionFn } from '../services/users';

type TimeRange = '7d' | '30d' | '90d' | '1y' | 'all';
type MetricKey = 'tickets' | 'frt' | 'art' | 'sla';

interface PriorityDistributionItem {
  priority?: number | string;
  count?: number;
  value?: number;
  priority_label?: string;
  label?: string;
}

interface PrioritiesApiData {
  range?: { from: string; to: string };
  distribution?: PriorityDistributionItem[];
}

interface TrendSeriesItem {
  date: string;
  value: number | null;
}

interface TrendsApiData {
  metric?: string;
  interval?: string;
  range?: { from: string; to: string };
  series?: TrendSeriesItem[];
}

const PRIORITY_COLOR_MAP: Record<string, string> = {
  critical: '#b91c1c',
  urgent: '#dc2626',
  high: '#ef4444',
  medium: '#f59e0b',
  normal: '#3b82f6',
  low: '#10b981'
};

const STATUS_COLORS = ['#10b981', '#3b82f6', '#14b8a6', '#64748b', '#8b5cf6', '#f59e0b'];

function normalizePriorityLabel(item: PriorityDistributionItem): string {
  if (item.priority_label) return String(item.priority_label);
  if (item.label) return String(item.label);
  if (typeof item.priority === 'string') return item.priority;
  return item.priority ? `Priority #${item.priority}` : 'Unknown';
}

const METRIC_TO_API: Record<MetricKey, string> = {
  tickets: 'tickets_count',
  frt: 'first_response_time',
  art: 'resolution_time',
  sla: 'sla_adherence'
};

function getDateRangeForTimeRange(timeRange: TimeRange) {
  const to = new Date();
  const from = new Date();
  if (timeRange === '7d') from.setDate(to.getDate() - 6);
  else if (timeRange === '30d') from.setDate(to.getDate() - 29);
  else if (timeRange === '90d') from.setDate(to.getDate() - 89);
  else if (timeRange === '1y') from.setFullYear(to.getFullYear() - 1);
  else if (timeRange === 'all') from.setFullYear(2020, 0, 1);

  const fromIso = new Date(
    Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate(), 0, 0, 0)
  ).toISOString();
  const toIso = new Date(
    Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate(), 23, 59, 59, 999)
  ).toISOString();
  return { fromIso, toIso };
}

const formatMinutes = (minutes: number) => {
  const m = Math.max(0, Math.round(minutes || 0));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return `${h}h ${rem}m`;
};

const formatTrendDate = (raw: string) => {
  if (!raw) return '';
  if (/^\d{4}-\d{2}$/.test(raw)) {
    const [y, m] = raw.split('-').map(Number);
    return format(new Date(y, m - 1, 1), 'MMM yyyy');
  }
  const d = new Date(raw);
  return isNaN(d.getTime()) ? raw : format(d, 'MMM d');
};

const KpiSkeleton: React.FC = () => (
  <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 animate-pulse">
    <div className="h-4 bg-slate-200 rounded w-1/2 mb-3" />
    <div className="h-8 bg-slate-200 rounded w-2/3" />
  </div>
);

const ChartSkeleton: React.FC<{ height?: number }> = ({ height = 250 }) => (
  <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
    <div style={{ height }} className="bg-slate-100 rounded animate-pulse" />
  </div>
);

const TableSkeleton: React.FC = () => (
  <div className="p-5 space-y-2.5">
    <div className="h-4 bg-slate-200 rounded w-1/3 animate-pulse" />
    {[1, 2, 3, 4].map(i => (
      <div key={i} className="h-7 bg-slate-100 rounded animate-pulse" />
    ))}
  </div>
);

const AdvancedAnalytics: React.FC<{ tickets?: any[] }> = () => {
  const navigate = useNavigate();
  const { user: authUser } = useAuth();
  const isAdmin = isAdminUser(authUser);

  const [timeRange, setTimeRange] = useState<TimeRange>('30d');
  const [selectedMetric, setSelectedMetric] = useState<MetricKey>('tickets');
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const { fromIso, toIso } = useMemo(() => getDateRangeForTimeRange(timeRange), [timeRange]);
  const trendInterval: 'day' | 'month' = timeRange === '1y' || timeRange === 'all' ? 'month' : 'day';

  const dashboardRef = useRef<HTMLDivElement | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  const scopeQuery = selectedAgentId ? { user_id: selectedAgentId } : {};

  const { data: usersOptResp } = useQuery({
    queryKey: ['analytics-agent-options'],
    queryFn: () => usersOptionFn({ page: 1, limit: 200 }),
    enabled: isAdmin
  });
  const agentOptions = usersOptResp?.data || [];

  const { data: analiticsResp, isLoading: analiticsLoading } = useQuery<{ data?: any }, Error>({
    queryKey: ['analiticsData', fromIso, toIso, selectedAgentId],
    queryFn: () => analiticsDataFn({ from: fromIso, to: toIso, ...scopeQuery }),
    staleTime: 1000 * 60
  });

  const { data: prioritiesResp, isLoading: prioritiesLoading } = useQuery<{ data?: PrioritiesApiData }, Error>({
    queryKey: ['priorityData', fromIso, toIso, selectedAgentId],
    queryFn: () => priorityDataFn({ from: fromIso, to: toIso, ...scopeQuery }),
    staleTime: 1000 * 60
  });

  const { data: hourlyResp, isLoading: hourlyLoading } = useQuery<{ data?: any }, Error>({
    queryKey: ['hourlyData', fromIso, toIso, selectedAgentId],
    queryFn: () => hourlyDataFn({ from: fromIso, to: toIso, ...scopeQuery }),
    staleTime: 1000 * 60
  });

  const { data: agentsPerfResp, isLoading: agentsLoading } = useQuery<{ data?: any }, Error>({
    queryKey: ['agentsPerformance', fromIso, toIso, selectedAgentId],
    queryFn: () => agentsPerformanceFn({ from: fromIso, to: toIso, ...scopeQuery }),
    staleTime: 1000 * 60
  });

  const apiMetric = METRIC_TO_API[selectedMetric];
  const {
    data: trendsResp,
    isLoading: trendsLoading,
    error: trendsError
  } = useQuery<{ data?: TrendsApiData }, Error>({
    queryKey: ['trendsData', apiMetric, trendInterval, fromIso, toIso, selectedAgentId],
    queryFn: () =>
      trendsDataFn({
        metric: apiMetric,
        interval: trendInterval,
        from: fromIso,
        to: toIso,
        ...scopeQuery
      } as any),
    staleTime: 1000 * 30
  });

  const trendData = useMemo(() => {
    const series: TrendSeriesItem[] = trendsResp?.data?.series ?? [];
    return series.map(s => ({
      date: s.date,
      label: formatTrendDate(s.date),
      value: s.value
    }));
  }, [trendsResp]);

  const metricsData = analiticsResp?.data || {};
  const totals = metricsData.totals || {};
  const frtInfo = metricsData.first_response_time || {};
  const resInfo = metricsData.resolution_time || {};
  const slaInfo = metricsData.sla || {};
  const csatInfo = metricsData.customer_satisfaction || {};

  const kpiCards = [
    {
      title: 'First Response Time',
      value: frtInfo.samples ? frtInfo.human || `${frtInfo.avg_minutes ?? 0}m` : '—',
      subtext: `${frtInfo.samples || 0} ticket${frtInfo.samples === 1 ? '' : 's'} with first reply`,
      icon: Clock,
      color: 'bg-blue-600'
    },
    {
      title: 'Avg Resolution Time',
      value: resInfo.samples ? resInfo.human || `${resInfo.avg_hours ?? 0}h` : '—',
      subtext:
        resInfo.samples > 0
          ? `${resInfo.avg_hours ?? Number(((resInfo.avg_minutes || 0) / 60).toFixed(2))}h avg (${resInfo.samples} resolved)`
          : 'No resolved/closed tickets in range',
      icon: TrendingUp,
      color: 'bg-emerald-600'
    },
    {
      title: 'SLA Adherence',
      value: `${slaInfo.percent ?? 100}%`,
      subtext: `${slaInfo.within_sla ?? 0} within SLA · ${slaInfo.breached_count ?? 0} breached`,
      icon: Target,
      color: 'bg-indigo-600'
    },
    {
      title: 'Customer Satisfaction',
      value: csatInfo.avg_rating !== null && csatInfo.avg_rating !== undefined ? `${csatInfo.avg_rating}/5` : 'No Ratings',
      subtext: csatInfo.samples ? `Based on ${csatInfo.samples} rating${csatInfo.samples === 1 ? '' : 's'}` : 'Awaiting feedback',
      icon: Star,
      color: 'bg-amber-500'
    }
  ];

  const priorityData = useMemo(() => {
    const apiDistribution = prioritiesResp?.data?.distribution;
    if (!Array.isArray(apiDistribution)) return [];
    return apiDistribution.map((item, idx) => {
      const name = normalizePriorityLabel(item);
      const key = name.toLowerCase();
      const value = Number(item.count ?? item.value ?? 0);
      return {
        name,
        value,
        color: PRIORITY_COLOR_MAP[key] ?? STATUS_COLORS[idx % STATUS_COLORS.length]
      };
    });
  }, [prioritiesResp]);

  const statusBreakdown: Array<{ name: string; count: number }> = metricsData.status_breakdown || [];
  const categoryBreakdown: Array<{ name: string; count: number }> = metricsData.category_breakdown || [];
  const sourceBreakdown: Array<{ name: string; count: number }> = metricsData.source_breakdown || [];
  const topCustomers: any[] = metricsData.top_customers || [];
  const agentsList: any[] = agentsPerfResp?.data?.agents || [];

  const hourlySeries = useMemo(() => {
    return (hourlyResp?.data?.series ?? []).map((h: any) => ({
      hour: `${String(h.hour).padStart(2, '0')}:00`,
      tickets: h.count
    }));
  }, [hourlyResp]);

  function tooltipFormatter(value: any) {
    if (value === null || value === undefined) return ['No data', ''];
    if (selectedMetric === 'frt') return [`${value} min`, 'First Response Time'];
    if (selectedMetric === 'art') return [`${value}h`, 'Avg Resolution Time'];
    if (selectedMetric === 'sla') return [`${Number(value).toFixed(1)}%`, 'SLA Adherence'];
    return [String(value), 'Tickets'];
  }

  const handleExportPdf = async () => {
    if (!dashboardRef.current) return;
    setExportingPdf(true);
    try {
      const canvas = await html2canvas(dashboardRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        windowWidth: document.documentElement.scrollWidth,
        windowHeight: document.documentElement.scrollHeight
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'pt',
        format: 'a4'
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgProps = (pdf as any).getImageProperties(imgData);
      const ratio = Math.min(pageWidth / imgProps.width, pageHeight / imgProps.height);

      pdf.addImage(
        imgData,
        'PNG',
        (pageWidth - imgProps.width * ratio) / 2,
        16,
        imgProps.width * ratio,
        imgProps.height * ratio
      );
      pdf.save(`analytics_${fromIso.slice(0, 10)}_to_${toIso.slice(0, 10)}.pdf`);
    } catch (err) {
      console.error('PDF export failed', err);
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Advanced Analytics &amp; Performance</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Real-time ticket volume, SLA health, customer demand, and agent performance
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && (
            <select
              value={selectedAgentId}
              onChange={e => setSelectedAgentId(e.target.value)}
              className="border border-slate-200 bg-white rounded-lg px-3 py-2 text-xs sm:text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Agents (Team)</option>
              {agentOptions.map((u: any) => (
                <option key={u.id} value={String(u.id)}>
                  {`${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email}
                </option>
              ))}
            </select>
          )}

          <select
            value={timeRange}
            onChange={e => setTimeRange(e.target.value as TimeRange)}
            className="border border-slate-200 bg-white rounded-lg px-3 py-2 text-xs sm:text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="1y">Last 12 months</option>
            <option value="all">All Time</option>
          </select>

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exportingPdf}
            className="bg-blue-600 text-white px-3.5 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center text-xs sm:text-sm font-medium disabled:opacity-50"
          >
            <Download className="mr-1.5 h-4 w-4" />
            {exportingPdf ? 'Exporting...' : 'Export PDF'}
          </button>
        </div>
      </div>

      {/* Printable Report Area */}
      <div ref={dashboardRef} className="space-y-4">
        {/* Top 4 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {analiticsLoading
            ? Array.from({ length: 4 }).map((_, i) => <KpiSkeleton key={i} />)
            : kpiCards.map((kpi, idx) => {
                const Icon = kpi.icon;
                return (
                  <div
                    key={idx}
                    className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-500">{kpi.title}</p>
                      <p className="text-2xl font-bold text-slate-900 mt-1 truncate">{kpi.value}</p>
                      <p className="text-[11px] text-slate-400 mt-1 truncate">{kpi.subtext}</p>
                    </div>
                    <div className={`${kpi.color} p-2.5 rounded-xl shrink-0`}>
                      <Icon className="h-5 w-5 text-white" />
                    </div>
                  </div>
                );
              })}
        </div>

        {/* Ticket Volume & Health Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
            <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
              <TicketIcon className="h-3.5 w-3.5 text-blue-500" />
              Total Tickets
            </span>
            <p className="text-lg font-bold text-slate-900 mt-0.5">{totals.tickets_count ?? 0}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
            <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
              <Activity className="h-3.5 w-3.5 text-emerald-500" />
              Open
            </span>
            <p className="text-lg font-bold text-emerald-700 mt-0.5">{totals.open_count ?? 0}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
            <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
              <Layers className="h-3.5 w-3.5 text-blue-500" />
              In Progress
            </span>
            <p className="text-lg font-bold text-blue-700 mt-0.5">{totals.in_progress_count ?? 0}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
            <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
              Resolved / Closed
            </span>
            <p className="text-lg font-bold text-teal-700 mt-0.5">
              {(totals.resolved_count ?? 0) + (totals.closed_count ?? 0)}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
            <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
              <AlertTriangle className="h-3.5 w-3.5 text-red-500" />
              Unassigned / Breached
            </span>
            <p className="text-lg font-bold text-red-600 mt-0.5">
              {totals.unassigned_count ?? 0} / {totals.breached_count ?? 0}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
            <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-indigo-500" />
              Time Logged
            </span>
            <p className="text-lg font-bold text-slate-900 mt-0.5">
              {formatMinutes(totals.total_time_spent_minutes ?? 0)}
            </p>
          </div>
        </div>

        {/* Charts Row 1: Ticket Trends & Priority Distribution */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {trendsLoading ? (
            <div className="lg:col-span-7">
              <ChartSkeleton />
            </div>
          ) : (
            <div className="lg:col-span-7 bg-white rounded-xl shadow-sm border border-slate-200 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Ticket Trends</h2>
                  <p className="text-xs text-slate-500">
                    {trendInterval === 'month' ? 'Monthly' : 'Daily'} progression for selected range
                  </p>
                </div>
                <select
                  value={selectedMetric}
                  onChange={e => setSelectedMetric(e.target.value as MetricKey)}
                  className="text-xs sm:text-sm border border-slate-200 bg-slate-50 rounded-lg px-2.5 py-1.5 text-slate-700"
                >
                  <option value="tickets">Tickets Created</option>
                  <option value="frt">First Response Time (min)</option>
                  <option value="art">Avg Resolution Time (h)</option>
                  <option value="sla">SLA Compliance (%)</option>
                </select>
              </div>

              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} minTickGap={18} />
                    <YAxis
                      allowDecimals={selectedMetric !== 'tickets'}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickFormatter={v => (selectedMetric === 'sla' ? `${v}%` : selectedMetric === 'art' ? `${v}h` : String(v))}
                    />
                    <Tooltip formatter={v => tooltipFormatter(v)} />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke="#2563eb"
                      strokeWidth={2}
                      fill="#3b82f6"
                      fillOpacity={0.22}
                      dot={{ r: 3, fill: '#2563eb' }}
                      activeDot={{ r: 5 }}
                      connectNulls={true}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              {trendsError && <p className="text-xs text-red-500 mt-2">Error loading trends</p>}
            </div>
          )}

          {prioritiesLoading ? (
            <div className="lg:col-span-5">
              <ChartSkeleton />
            </div>
          ) : (
            <div className="lg:col-span-5 bg-white rounded-xl shadow-sm border border-slate-200 p-5">
              <div className="mb-3">
                <h2 className="text-base font-semibold text-slate-900">Priority Distribution</h2>
                <p className="text-xs text-slate-500">Breakdown by configured SLA priority</p>
              </div>

              {priorityData.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                  No tickets in the selected time range.
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsPieChart>
                      <Pie
                        data={priorityData}
                        cx="50%"
                        cy="46%"
                        innerRadius={48}
                        outerRadius={76}
                        paddingAngle={2}
                        dataKey="value"
                      >
                        {priorityData.map((entry, i) => (
                          <Cell key={`cell-${i}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val: any, name: any) => [`${val} tickets`, name]} />
                      <Legend
                        verticalAlign="bottom"
                        wrapperStyle={{ fontSize: '12px' }}
                        formatter={(value: string, entry: any) => `${value} (${entry?.payload?.value ?? 0})`}
                      />
                    </RechartsPieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Charts Row 2: Status, Support Type/Source & Hourly Volume */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 bg-white rounded-xl shadow-sm border border-slate-200 p-5">
            <h2 className="text-base font-semibold text-slate-900 mb-1">Status &amp; Support Type</h2>
            <p className="text-xs text-slate-500 mb-3">Current workflow distribution</p>

            <div className="space-y-3">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Ticket Status
                </span>
                {statusBreakdown.length === 0 ? (
                  <p className="text-xs text-slate-400">No data</p>
                ) : (
                  <div className="space-y-1.5">
                    {statusBreakdown.map(s => {
                      const pct = totals.tickets_count ? Math.round((s.count / totals.tickets_count) * 100) : 0;
                      return (
                        <div key={s.name} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-slate-700">{s.name}</span>
                            <span className="font-semibold text-slate-900">
                              {s.count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                            <div className="h-full bg-blue-600 rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  By Support Type
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {categoryBreakdown.length === 0 ? (
                    <span className="text-xs text-slate-400">—</span>
                  ) : (
                    categoryBreakdown.map(c => (
                      <span
                        key={c.name}
                        className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-medium"
                      >
                        {c.name}: {c.count}
                      </span>
                    ))
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                  By Source
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {sourceBreakdown.length === 0 ? (
                    <span className="text-xs text-slate-400">—</span>
                  ) : (
                    sourceBreakdown.map(s => (
                      <span
                        key={s.name}
                        className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-xs font-medium"
                      >
                        {s.name}: {s.count}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {hourlyLoading ? (
            <div className="lg:col-span-8">
              <ChartSkeleton />
            </div>
          ) : (
            <div className="lg:col-span-8 bg-white rounded-xl shadow-sm border border-slate-200 p-5">
              <div className="mb-3">
                <h2 className="text-base font-semibold text-slate-900">Hourly Ticket Volume</h2>
                <p className="text-xs text-slate-500">Tickets created by hour of day (UTC)</p>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hourlySeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="hour" tick={{ fontSize: 11, fill: '#64748b' }} interval={2} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip />
                    <Bar dataKey="tickets" name="Tickets Created" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>

        {/* Agent Performance Chart & Detailed Leaderboard */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {agentsLoading ? (
            <div className="lg:col-span-5">
              <ChartSkeleton height={270} />
            </div>
          ) : (
            <div className="lg:col-span-5 bg-white rounded-xl shadow-sm border border-slate-200 p-5">
              <div className="flex items-center gap-2 mb-1">
                <Award className="h-4 w-4 text-blue-600" />
                <h2 className="text-base font-semibold text-slate-900">Agent Performance Comparison</h2>
              </div>
              <p className="text-xs text-slate-500 mb-3">Assigned vs Resolved &amp; SLA Compliance %</p>

              {agentsList.length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={agentsList} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="totalTickets" fill="#94a3b8" name="Assigned" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="resolvedTickets" fill="#2563eb" name="Resolved/Closed" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="slaCompliance" fill="#10b981" name="SLA %" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                  No assigned agent ticket data in selected range.
                </div>
              )}
            </div>
          )}

          {/* Top Customers Table */}
          <div className="lg:col-span-7 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-600" />
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Top Customers by Ticket Volume</h2>
                  <p className="text-[11px] text-slate-500">Click any customer to open details &amp; full report</p>
                </div>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">Customer</th>
                    <th className="px-3 py-2.5 text-right">Total</th>
                    <th className="px-3 py-2.5 text-right">Active</th>
                    <th className="px-3 py-2.5 text-right">Resolved</th>
                    <th className="px-3 py-2.5 text-right">Breached</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {topCustomers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        No customer ticket activity in selected range.
                      </td>
                    </tr>
                  ) : (
                    topCustomers.map((c, i) => (
                      <tr
                        key={`${c.customerId ?? c.name}-${i}`}
                        onClick={() => c.customerId && navigate(`/customers/${c.customerId}?tab=report`)}
                        className={c.customerId ? 'cursor-pointer hover:bg-blue-50/50 transition-colors' : ''}
                      >
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-800 flex items-center gap-1">
                            <span>{c.name}</span>
                            {c.customerId && <ExternalLink className="h-3 w-3 text-blue-600 opacity-70" />}
                          </div>
                          {c.email && <div className="text-[11px] text-slate-400">{c.email}</div>}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-slate-900">{c.totalTickets}</td>
                        <td className="px-3 py-2.5 text-right text-amber-700 font-medium">{c.openTickets}</td>
                        <td className="px-3 py-2.5 text-right text-emerald-700 font-medium">{c.resolvedTickets}</td>
                        <td className="px-3 py-2.5 text-right text-red-600 font-medium">{c.slaBreached}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Detailed Agent Performance Table */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Detailed Agent &amp; User Performance</h2>
              <p className="text-[11px] text-slate-500">
                Click any agent to open their detailed profile and year/month ticket report
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            {agentsLoading ? (
              <TableSkeleton />
            ) : (
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[11px]">
                  <tr>
                    <th className="px-4 py-2.5 text-left">Agent / User</th>
                    <th className="px-3 py-2.5 text-right">Assigned</th>
                    <th className="px-3 py-2.5 text-right">Active</th>
                    <th className="px-3 py-2.5 text-right">Resolved</th>
                    <th className="px-3 py-2.5 text-right">Res. Rate</th>
                    <th className="px-3 py-2.5 text-right">Avg FRT</th>
                    <th className="px-3 py-2.5 text-right">Avg Res</th>
                    <th className="px-3 py-2.5 text-right">Replies</th>
                    <th className="px-3 py-2.5 text-right">Time</th>
                    <th className="px-3 py-2.5 text-right">SLA %</th>
                    <th className="px-3 py-2.5 text-right">CSAT</th>
                    <th className="px-4 py-2.5 text-right">Score</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-100">
                  {agentsList.length > 0 ? (
                    agentsList.map((a: any) => (
                      <tr
                        key={a.agentId}
                        onClick={() => navigate(`/users/${a.agentId}?tab=report`)}
                        className="hover:bg-blue-50/50 cursor-pointer transition-colors"
                      >
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <div className="font-semibold text-slate-900 flex items-center gap-1">
                            <span>{a.name}</span>
                            <ExternalLink className="h-3 w-3 text-blue-600 opacity-70" />
                          </div>
                          {(a.role || a.department) && (
                            <div className="text-[11px] text-slate-400">
                              {[a.role, a.department].filter(Boolean).join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-slate-900">{a.totalTickets}</td>
                        <td className="px-3 py-2.5 text-right text-amber-700">
                          {(a.openTickets ?? 0) + (a.inProgressTickets ?? 0)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-emerald-700 font-semibold">{a.resolvedTickets}</td>
                        <td className="px-3 py-2.5 text-right text-slate-700">{a.resolutionRate ?? 0}%</td>
                        <td className="px-3 py-2.5 text-right text-slate-700">{a.avgResponseTime ?? 0}m</td>
                        <td className="px-3 py-2.5 text-right text-slate-700">{a.avgResolutionTime ?? 0}h</td>
                        <td className="px-3 py-2.5 text-right text-slate-700">{a.commentsCount ?? 0}</td>
                        <td className="px-3 py-2.5 text-right text-slate-700">
                          {formatMinutes(a.timeSpentMinutes ?? 0)}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              a.slaCompliance >= 90
                                ? 'text-emerald-600'
                                : a.slaCompliance >= 75
                                  ? 'text-amber-600'
                                  : 'text-red-600'
                            }`}
                          >
                            {a.slaCompliance}%
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-700">
                          {a.customerSatisfaction !== null && a.customerSatisfaction !== undefined
                            ? `${a.customerSatisfaction}/5`
                            : '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              (a.performanceScore ?? 0) >= 80
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : (a.performanceScore ?? 0) >= 60
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                  : 'bg-red-50 text-red-700 border border-red-200'
                            }`}
                          >
                            {a.performanceScore ?? 0}/100
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={12} className="px-4 py-8 text-center text-slate-400">
                        No agent performance data available for this range.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdvancedAnalytics;
