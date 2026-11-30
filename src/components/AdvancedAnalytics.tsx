import React, { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Clock, Star, Target, TrendingUp, Download } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart as RechartsPieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

import {
  agentsPerformanceFn,
  analiticsDataFn,
  hourlyDataFn,
  priorityDataFn,
  trendsDataFn
} from '../services/Dashboard';

type TimeRange = '7d' | '30d' | '90d' | '1y';
type MetricKey = 'frt' | 'art' | 'sla' | 'tickets';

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
interface Ticket {
  id?: string | number;
  createdAt: string;
  firstResponseAt?: string;
  resolvedAt?: string;
  status?: string;
  priority?: string | number;
  timeSpent?: number;
}

const PRIORITY_COLOR_MAP: Record<string, string> = {
  high: '#ef4444',
  medium: '#f59e0b',
  low: '#22c55e',
  urgent: '#b91c1c',
  normal: '#3b82f6'
};

const NUMERIC_PRIORITY_MAP: Record<number, string> = {
  36: 'High',
  38: 'Medium'
};

function normalizePriorityLabel(item: PriorityDistributionItem): string {
  if (item.priority_label) return String(item.priority_label);
  if (item.label) return String(item.label);
  if (typeof item.priority === 'number') return NUMERIC_PRIORITY_MAP[item.priority] ?? String(item.priority);
  if (typeof item.priority === 'string') return item.priority;
  return 'Unknown';
}

const METRIC_TO_API: Record<MetricKey, string> = {
  frt: 'first_response_time',
  art: 'resolution_time',
  sla: 'sla_adherence',
  tickets: 'tickets_count'
};

function getDateRangeForTimeRange(timeRange: TimeRange) {
  const to = new Date();
  const from = new Date();
  if (timeRange === '7d') from.setDate(to.getDate() - 6);
  else if (timeRange === '30d') from.setDate(to.getDate() - 29);
  else if (timeRange === '90d') from.setDate(to.getDate() - 89);
  else if (timeRange === '1y') from.setFullYear(to.getFullYear() - 1);
  // return ISO start/end in UTC
  const fromIso = new Date(
    Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate(), 0, 0, 0)
  ).toISOString();
  const toIso = new Date(
    Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate(), 23, 59, 59, 999)
  ).toISOString();
  return { fromIso, toIso };
}

/* ---------- Skeleton small components ---------- */
const KpiSkeleton: React.FC = () => (
  <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 animate-pulse">
    <div className="h-6 bg-gray-200 rounded w-1/3 mb-4" />
    <div className="h-8 bg-gray-200 rounded w-2/3" />
  </div>
);

const ChartSkeleton: React.FC<{ height?: number }> = ({ height = 260 }) => (
  <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
    <div style={{ height }} className="bg-gray-100 rounded animate-pulse" />
  </div>
);

const TableSkeleton: React.FC = () => (
  <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
    <div className="space-y-2">
      <div className="h-4 bg-gray-200 rounded w-1/3 animate-pulse" />
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-6 bg-gray-100 rounded animate-pulse" />
      ))}
    </div>
  </div>
);

/* ---------- Main component ---------- */
const AdvancedAnalytics: React.FC<{ tickets?: Ticket[] }> = ({ tickets = [] }) => {
  const [timeRange, setTimeRange] = useState<TimeRange>('30d');
  const [selectedMetric, setSelectedMetric] = useState<MetricKey>('frt');
  const { fromIso, toIso } = useMemo(() => getDateRangeForTimeRange(timeRange), [timeRange]);

  // ref for the printable dashboard area
  const dashboardRef = useRef<HTMLDivElement | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  // Queries (object form with generics) — ADDED isLoading aliases
  const { data: analiticsResp, isLoading: analiticsLoading } = useQuery<{ data?: any }, Error>({
    queryKey: ['analiticsData', fromIso, toIso],
    queryFn: () => analiticsDataFn({ from: fromIso, to: toIso } as any),
    staleTime: 1000 * 60 * 2
  });

  const { data: prioritiesResp, isLoading: prioritiesLoading } = useQuery<{ data?: PrioritiesApiData }, Error>({
    queryKey: ['priorityData', fromIso, toIso],
    queryFn: () => priorityDataFn({ from: fromIso, to: toIso } as any),
    staleTime: 1000 * 60 * 2
  });

  const { data: hourlyResp, isLoading: hourlyLoading } = useQuery<{ data?: any }, Error>({
    queryKey: ['hourlyData', fromIso, toIso],
    queryFn: () => hourlyDataFn({ from: fromIso, to: toIso } as any),
    staleTime: 1000 * 30
  });

  const { data: agentsPerfResp, isLoading: agentsLoading } = useQuery<{ data?: any }, Error>({
    queryKey: ['agentsPerformance', fromIso, toIso],
    queryFn: () => agentsPerformanceFn({ from: fromIso, to: toIso } as any),
    staleTime: 1000 * 60
  });

  const apiMetric = METRIC_TO_API[selectedMetric];
  const {
    data: trendsResp,
    isLoading: trendsLoading,
    error: trendsError
  } = useQuery<{ data?: TrendsApiData }, Error>({
    queryKey: ['trendsData', apiMetric, fromIso, toIso],
    queryFn: () => trendsDataFn({ metric: apiMetric, interval: 'day', from: fromIso, to: toIso }),
    staleTime: 1000 * 30
  });

  const trendData: TrendSeriesItem[] = useMemo(() => {
    const series: TrendSeriesItem[] = trendsResp?.data?.series ?? [];
    return series.map(s => ({ date: s.date, value: s.value }));
  }, [trendsResp]);

  const frt = analiticsResp?.data?.first_response_time?.avg_minutes ?? 0;
  const art = analiticsResp?.data?.resolution_time?.avg_minutes ?? 0;
  const slaAdherence = analiticsResp?.data?.sla?.percent ?? 0;

  const kpiCards = [
    { title: 'First Response Time', value: `${frt} min`, icon: Clock, color: 'bg-blue-500' },
    { title: 'Avg Resolution Time', value: `${art}h`, icon: TrendingUp, color: 'bg-green-500' },
    { title: 'SLA Adherence', value: `${slaAdherence}%`, icon: Target, color: 'bg-purple-500' },
    { title: 'Customer Satisfaction', value: '4.6/5', icon: Star, color: 'bg-yellow-500' }
  ];

  const apiDistribution = prioritiesResp?.data?.distribution;
  const priorityData =
    Array.isArray(apiDistribution) && apiDistribution.length > 0
      ? apiDistribution.map(item => {
          const name = normalizePriorityLabel(item);
          const key = name.toLowerCase();
          const value = Number(item.count ?? item.value ?? 0);
          return { name, value, color: PRIORITY_COLOR_MAP[key] ?? '#8884d8' };
        })
      : [
          {
            name: 'High',
            value: tickets.filter(t => String(t.priority).toLowerCase() === 'high').length,
            color: PRIORITY_COLOR_MAP.high
          },
          {
            name: 'Medium',
            value: tickets.filter(t => String(t.priority).toLowerCase() === 'medium').length,
            color: PRIORITY_COLOR_MAP.medium
          },
          {
            name: 'Low',
            value: tickets.filter(t => String(t.priority).toLowerCase() === 'low').length,
            color: PRIORITY_COLOR_MAP.low
          }
        ];

  function tooltipFormatter(value: any) {
    if (value === null || value === undefined) return ['No data', ''];
    if (selectedMetric === 'frt' || selectedMetric === 'art') {
      return [`${value} min`, selectedMetric === 'frt' ? 'First Response Time' : 'Avg Resolution Time'];
    }
    if (selectedMetric === 'sla') {
      return [`${Number(value).toFixed(2)}%`, 'SLA %'];
    }
    return [String(value), 'Tickets'];
  }

  // PDF export: capture dashboardRef and export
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
      const imgWidth = imgProps.width;
      const imgHeight = imgProps.height;
      const ratio = Math.min(pageWidth / imgWidth, pageHeight / imgHeight);

      const displayWidth = imgWidth * ratio;
      const displayHeight = imgHeight * ratio;

      pdf.addImage(imgData, 'PNG', (pageWidth - displayWidth) / 2, 20, displayWidth, displayHeight);
      const filename = `analytics_${fromIso.slice(0, 10)}_to_${toIso.slice(0, 10)}.pdf`;
      pdf.save(filename);
    } catch (err) {
      console.error('PDF export failed', err);
      alert('Failed to generate PDF (see console).');
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Advanced Analytics</h1>
          <p className="text-gray-600">Comprehensive performance metrics and insights</p>
        </div>

        <div className="flex items-center space-x-3">
          <select
            value={timeRange}
            onChange={e => setTimeRange(e.target.value as TimeRange)}
            className="border border-gray-300 rounded-md px-3 py-2 focus:outline-none"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="1y">Last year</option>
          </select>

          <button
            onClick={handleExportPdf}
            disabled={exportingPdf}
            className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors flex items-center disabled:opacity-50"
            title="Export visible dashboard to PDF"
          >
            <Download className="mr-2 h-4 w-4" />
            {exportingPdf ? 'Exporting...' : 'Export PDF'}
          </button>
        </div>
      </div>

      {/* Printable dashboard area */}
      <div ref={dashboardRef} style={{ padding: 8, background: 'white' }}>
        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
          {analiticsLoading
            ? Array.from({ length: 4 }).map((_, i) => <KpiSkeleton key={i} />)
            : kpiCards.map((kpi, index) => {
                const Icon = kpi.icon;
                return (
                  <div key={index} className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">{kpi.title}</p>
                        <p className="text-3xl font-bold text-gray-900 mt-2">{kpi.value}</p>
                      </div>
                      <div className={`${kpi.color} p-3 rounded-lg`}>
                        <Icon className="h-6 w-6 text-white" />
                      </div>
                    </div>
                  </div>
                );
              })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Trends */}
          {trendsLoading ? (
            <ChartSkeleton />
          ) : (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900">Ticket Trends</h2>
                <select
                  value={selectedMetric}
                  onChange={e => setSelectedMetric(e.target.value as MetricKey)}
                  className="text-sm border border-gray-300 rounded-md px-2 py-1"
                >
                  <option value="frt">First Response Time</option>
                  <option value="art">Avg Resolution Time</option>
                  <option value="sla">SLA Compliance</option>
                  <option value="tickets">Tickets Count</option>
                </select>
              </div>

              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={trendData as any}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis tickFormatter={v => (selectedMetric === 'sla' ? `${v}%` : v)} />
                  <Tooltip formatter={v => tooltipFormatter(v)} />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#3b82f6"
                    fill="#3b82f6"
                    fillOpacity={0.6}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
              {trendsError && <p className="text-sm text-red-500 mt-2">Error loading trends</p>}
            </div>
          )}

          {/* Priority */}
          {prioritiesLoading ? (
            <ChartSkeleton />
          ) : (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Priority Distribution</h2>
              <ResponsiveContainer width="100%" height={260}>
                <RechartsPieChart>
                  <Pie
                    data={priorityData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent, value }) => `${name} ${value} (${(percent * 100).toFixed(0)}%)`}
                    outerRadius={80}
                    dataKey="value"
                  >
                    {priorityData.map((entry, i) => (
                      <Cell key={`cell-${i}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </RechartsPieChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Agent Performance */}
          {agentsLoading ? (
            <ChartSkeleton height={220} />
          ) : (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Agent Performance</h2>
              {agentsPerfResp?.data?.agents && agentsPerfResp.data.agents.length > 0 ? (
                <div style={{ width: '100%', height: 220 }}>
                  <ResponsiveContainer>
                    <BarChart data={agentsPerfResp.data.agents}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip formatter={(value: any, name: any) => [value, name]} />
                      <Bar dataKey="resolvedTickets" fill="#3b82f6" name="Resolved Tickets" />
                      <Bar dataKey="slaCompliance" fill="#22c55e" name="SLA Compliance (%)" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="text-sm text-gray-500">No agent data available.</div>
              )}
            </div>
          )}

          {/* Hourly */}
          {hourlyLoading ? (
            <ChartSkeleton />
          ) : (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Hourly Ticket Volume</h2>
              <ResponsiveContainer width="100%" height={260}>
                <LineChart
                  data={
                    (hourlyResp?.data?.series ?? []).map((h: any) => ({
                      hour: `${String(h.hour).padStart(2, '0')}:00`,
                      tickets: h.count
                    })) ||
                    Array.from({ length: 24 }, (_, hour) => {
                      const hourTickets = tickets.filter(t => new Date(t.createdAt).getUTCHours() === hour);
                      return { hour: `${hour}:00`, tickets: hourTickets.length };
                    })
                  }
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="hour" />
                  <YAxis />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="tickets"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    name="Tickets Created"
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Agent table */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mt-4">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Detailed Agent Performance</h2>
          <div className="overflow-x-auto">
            {agentsLoading ? (
              <TableSkeleton />
            ) : (
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Agent
                    </th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Total
                    </th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Resolved
                    </th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Avg Resolution (h)
                    </th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      SLA %
                    </th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Cust. Satisfaction
                    </th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Avg Resp (min)
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {agentsPerfResp?.data?.agents?.length ? (
                    agentsPerfResp.data.agents.map((a: any) => (
                      <tr key={a.agentId} className="hover:bg-gray-50">
                        <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">{a.name}</td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">{a.totalTickets}</td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">{a.resolvedTickets}</td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">{a.avgResolutionTime}</td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm">
                          <span
                            className={`font-medium ${
                              a.slaCompliance >= 90
                                ? 'text-green-600'
                                : a.slaCompliance >= 80
                                ? 'text-yellow-600'
                                : 'text-red-600'
                            }`}
                          >
                            {a.slaCompliance}%
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                          {a.customerSatisfaction ?? '—'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">{a.avgResponseTime} min</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="px-4 py-4 text-sm text-gray-500">
                        No agent data available.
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

// import React, { useMemo, useState } from 'react';
// import { useQuery } from '@tanstack/react-query';
// import { Clock, Star, Target, TrendingUp, Download } from 'lucide-react';
// import {
//   Area,
//   AreaChart,
//   Bar,
//   BarChart,
//   CartesianGrid,
//   Cell,
//   Line,
//   LineChart,
//   Pie,
//   PieChart as RechartsPieChart,
//   ResponsiveContainer,
//   Tooltip,
//   XAxis,
//   YAxis
// } from 'recharts';

// // <-- UPDATED IMPORT PATH: adjust this if your services folder is located differently
// import {
//   agentsPerformanceFn,
//   analiticsDataFn,
//   hourlyDataFn,
//   priorityDataFn,
//   trendsDataFn
// } from '../services/Dashboard';

// type TimeRange = '7d' | '30d' | '90d' | '1y';
// type MetricKey = 'frt' | 'art' | 'sla' | 'tickets';

// interface PriorityDistributionItem {
//   priority?: number | string;
//   count?: number;
//   value?: number;
//   priority_label?: string;
//   label?: string;
// }
// interface PrioritiesApiData {
//   range?: { from: string; to: string };
//   distribution?: PriorityDistributionItem[];
// }
// interface TrendSeriesItem {
//   date: string;
//   value: number | null;
// }
// interface TrendsApiData {
//   metric?: string;
//   interval?: string;
//   range?: { from: string; to: string };
//   series?: TrendSeriesItem[];
// }
// interface Ticket {
//   id?: string | number;
//   createdAt: string;
//   firstResponseAt?: string;
//   resolvedAt?: string;
//   status?: string;
//   priority?: string | number;
//   timeSpent?: number;
// }

// interface AgentPerformance {
//   totalTickets: number;
//   resolvedTickets: number;
//   avgResolutionTime: number;
//   slaCompliance: number;
//   customerSatisfaction: number;
//   responseTime: number;
// }
// interface Agent {
//   id?: string | number;
//   name: string;
//   performance: AgentPerformance;
// }

// interface AdvancedAnalyticsProps {
//   tickets?: Ticket[];
//   agents?: Agent[];
// }

// /* ---------- Helpers ---------- */
// const PRIORITY_COLOR_MAP: Record<string, string> = {
//   high: '#ef4444',
//   medium: '#f59e0b',
//   low: '#22c55e',
//   urgent: '#b91c1c',
//   normal: '#3b82f6'
// };

// const NUMERIC_PRIORITY_MAP: Record<number, string> = {
//   36: 'High',
//   38: 'Medium'
// };

// function normalizePriorityLabel(item: PriorityDistributionItem): string {
//   if (item.priority_label) return String(item.priority_label);
//   if (item.label) return String(item.label);
//   if (typeof item.priority === 'number') return NUMERIC_PRIORITY_MAP[item.priority] ?? String(item.priority);
//   if (typeof item.priority === 'string') return item.priority;
//   return 'Unknown';
// }

// const METRIC_TO_API: Record<MetricKey, string> = {
//   frt: 'first_response_time',
//   art: 'resolution_time',
//   sla: 'sla_adherence',
//   tickets: 'tickets_count'
// };

// function getDateRangeForTimeRange(timeRange: TimeRange) {
//   const to = new Date();
//   const from = new Date();
//   if (timeRange === '7d') from.setDate(to.getDate() - 6);
//   else if (timeRange === '30d') from.setDate(to.getDate() - 29);
//   else if (timeRange === '90d') from.setDate(to.getDate() - 89);
//   else if (timeRange === '1y') from.setFullYear(to.getFullYear() - 1);
//   return { from: from.toISOString(), to: to.toISOString() };
// }

// /* ---------- Component ---------- */
// const AdvancedAnalytics: React.FC<AdvancedAnalyticsProps> = ({ tickets = [] }) => {
//   const [timeRange, setTimeRange] = useState<TimeRange>('30d');
//   const [selectedMetric, setSelectedMetric] = useState<MetricKey>('frt');
//   const { from: rangeFromIso, to: rangeToIso } = useMemo(() => getDateRangeForTimeRange(timeRange), [timeRange]);

//   // Analytics + Priority queries (unchanged; they still use your service functions)
//   const { data: analiticsResp } = useQuery({
//     queryKey: ['analiticsData'],
//     queryFn: () => analiticsDataFn(),
//     staleTime: 1000 * 60 * 2
//   });

//   const { data: prioritiesResp } = useQuery<{ data?: PrioritiesApiData }, Error>({
//     queryKey: ['priorityData'],
//     queryFn: () => priorityDataFn(),
//     staleTime: 1000 * 60 * 2
//   });
//   const { data: hourlyResp } = useQuery<{ data?: any }, Error>({
//     queryKey: ['hourlyData', rangeFromIso, rangeToIso],
//     queryFn: () => hourlyDataFn({ from: rangeFromIso, to: rangeToIso }),
//     staleTime: 1000 * 30
//   });

//   const { data: agentsPerfResp } = useQuery<{ data?: any }>({
//     queryKey: ['agentsPerformance', rangeFromIso, rangeToIso],
//     queryFn: () => agentsPerformanceFn({ from: rangeFromIso, to: rangeToIso }),
//     staleTime: 1000 * 60
//   });
//   // ---------- Trends: dynamic, uses backend series
//   const apiMetric = METRIC_TO_API[selectedMetric];
//   const { from, to } = useMemo(() => getDateRangeForTimeRange(timeRange), [timeRange]);

//   // useQuery keyed by metric + range so react-query caches properly
//   const {
//     data: trendsResp,
//     isLoading: trendsLoading,
//     error: trendsError
//   } = useQuery<{ data?: TrendsApiData }, Error>({
//     queryKey: ['trendsData', apiMetric, from, to],
//     queryFn: () =>
//       trendsDataFn({
//         metric: apiMetric,
//         interval: 'day',
//         from,
//         to
//       }),
//     // keepPreviousData: true,
//     staleTime: 1000 * 30
//   });

//   // map backend series => chart-friendly data, keep nulls to show gaps
//   const trendData = useMemo(() => {
//     const series: TrendSeriesItem[] = trendsResp?.data?.series ?? [];
//     return series.map(s => ({ date: s.date, value: s.value }));
//   }, [trendsResp]);
//   console.log('Trend Data:', trendData);

//   // rest of component (KPIs, priority pie, agent charts) left intact
//   const calculateFRT = (): number => {
//     const withFRT = tickets.filter(t => !!t.firstResponseAt);
//     if (withFRT.length === 0) return 0;
//     const total = withFRT.reduce((acc, t) => {
//       const c = new Date(t.createdAt).getTime();
//       const f = new Date(t.firstResponseAt!).getTime();
//       return acc + (f - c) / (1000 * 60);
//     }, 0);
//     return Math.round((total / withFRT.length) * 100) / 100;
//   };

//   const calculateART = (): number => {
//     const resolved = tickets.filter(t => !!t.resolvedAt);
//     if (resolved.length === 0) return 0;
//     const total = resolved.reduce((acc, t) => {
//       const c = new Date(t.createdAt).getTime();
//       const r = new Date(t.resolvedAt!).getTime();
//       return acc + (r - c) / (1000 * 60 * 60);
//     }, 0);
//     return Math.round((total / resolved.length) * 100) / 100;
//   };

//   const frt = analiticsResp?.data?.first_response_time?.avg_minutes ?? calculateFRT();
//   const art = analiticsResp?.data?.resolution_time?.avg_minutes ?? calculateART();
//   const slaAdherence = analiticsResp?.data?.sla?.percent ?? 0;

//   const kpiCards = [
//     { title: 'First Response Time', value: `${frt} min`, icon: Clock, color: 'bg-blue-500' },
//     { title: 'Avg Resolution Time', value: `${art}h`, icon: TrendingUp, color: 'bg-green-500' },
//     { title: 'SLA Adherence', value: `${slaAdherence}%`, icon: Target, color: 'bg-purple-500' },
//     { title: 'Customer Satisfaction', value: '4.6/5', icon: Star, color: 'bg-yellow-500' }
//   ];

//   const apiDistribution = prioritiesResp?.data?.distribution;
//   const priorityDataFromApi =
//     Array.isArray(apiDistribution) && apiDistribution.length > 0
//       ? apiDistribution.map(item => {
//           const name = normalizePriorityLabel(item);
//           const key = name.toLowerCase();
//           const value = Number(item.count ?? item.value ?? 0);
//           return { name, value, color: PRIORITY_COLOR_MAP[key] ?? '#8884d8' };
//         })
//       : null;

//   const priorityDataFallback = [
//     {
//       name: 'High',
//       value: tickets.filter(t => String(t.priority).toLowerCase() === 'high').length,
//       color: PRIORITY_COLOR_MAP.high
//     },
//     {
//       name: 'Medium',
//       value: tickets.filter(t => String(t.priority).toLowerCase() === 'medium').length,
//       color: PRIORITY_COLOR_MAP.medium
//     },
//     {
//       name: 'Low',
//       value: tickets.filter(t => String(t.priority).toLowerCase() === 'low').length,
//       color: PRIORITY_COLOR_MAP.low
//     }
//   ];

//   const priorityData = priorityDataFromApi ?? priorityDataFallback;

//   // const agentPerformanceData = (agents || []).map(agent => ({
//   //   name: agent.name,
//   //   totalTickets: agent.performance?.totalTickets ?? 0,
//   //   resolvedTickets: agent.performance?.resolvedTickets ?? 0,
//   //   avgResolutionTime: agent.performance?.avgResolutionTime ?? 0,
//   //   slaCompliance: agent.performance?.slaCompliance ?? 0,
//   //   customerSatisfaction: agent.performance?.customerSatisfaction ?? 0,
//   //   responseTime: agent.performance?.responseTime ?? 0
//   // }));

//   function tooltipFormatter(value: any) {
//     if (value === null || value === undefined) return ['No data', ''];
//     if (selectedMetric === 'frt' || selectedMetric === 'art') {
//       return [`${value} min`, selectedMetric === 'frt' ? 'First Response Time' : 'Avg Resolution Time'];
//     }
//     if (selectedMetric === 'sla') {
//       return [`${Number(value).toFixed(2)}%`, 'SLA %'];
//     }
//     return [String(value), 'Tickets'];
//   }

//   return (
//     <div className="space-y-6">
//       {/* Header */}
//       <div className="flex justify-between items-center">
//         <div>
//           <h1 className="text-2xl font-bold text-gray-900">Advanced Analytics</h1>
//           <p className="text-gray-600">Comprehensive performance metrics and insights</p>
//           {prioritiesResp?.data?.range && (
//             <p className="text-xs text-gray-500 mt-1">
//               Priority data range: {new Date(prioritiesResp.data.range.from).toLocaleDateString()} —{' '}
//               {new Date(prioritiesResp.data.range.to).toLocaleDateString()}
//             </p>
//           )}
//         </div>

//         <div className="flex items-center space-x-3">
//           <select
//             value={timeRange}
//             onChange={e => setTimeRange(e.target.value as TimeRange)}
//             className="border border-gray-300 rounded-md px-3 py-2 focus:outline-none"
//           >
//             <option value="7d">Last 7 days</option>
//             <option value="30d">Last 30 days</option>
//             <option value="90d">Last 90 days</option>
//             <option value="1y">Last year</option>
//           </select>
//           <button className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors flex items-center">
//             <Download className="mr-2 h-4 w-4" />
//             Export
//           </button>
//         </div>
//       </div>

//       {/* KPI Cards */}
//       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
//         {kpiCards.map((kpi, index) => {
//           const Icon = kpi.icon;
//           return (
//             <div key={index} className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
//               <div className="flex items-center justify-between">
//                 <div>
//                   <p className="text-sm font-medium text-gray-600">{kpi.title}</p>
//                   <p className="text-3xl font-bold text-gray-900 mt-2">{kpi.value}</p>
//                 </div>
//                 <div className={`${kpi.color} p-3 rounded-lg`}>
//                   <Icon className="h-6 w-6 text-white" />
//                 </div>
//               </div>
//             </div>
//           );
//         })}
//       </div>

//       <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
//         {/* Trends (UPDATED: dynamic, uses backend series) */}
//         <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
//           <div className="flex items-center justify-between mb-4">
//             <h2 className="text-lg font-semibold text-gray-900">Ticket Trends</h2>
//             <select
//               value={selectedMetric}
//               onChange={e => setSelectedMetric(e.target.value as MetricKey)}
//               className="text-sm border border-gray-300 rounded-md px-2 py-1"
//             >
//               <option value="frt">First Response Time</option>
//               <option value="art">Avg Resolution Time</option>
//               <option value="sla">SLA Compliance</option>
//               <option value="tickets">Tickets Count</option>
//             </select>
//           </div>

//           <ResponsiveContainer width="100%" height={300}>
//             <AreaChart data={trendData as any}>
//               <CartesianGrid strokeDasharray="3 3" />
//               <XAxis dataKey="date" />
//               <YAxis tickFormatter={v => (selectedMetric === 'sla' ? `${v}%` : v)} />
//               <Tooltip formatter={v => tooltipFormatter(v)} />
//               <Area
//                 type="monotone"
//                 dataKey="value"
//                 stroke="#3b82f6"
//                 fill="#3b82f6"
//                 fillOpacity={0.6}
//                 name={
//                   selectedMetric === 'frt'
//                     ? 'First response time (min)'
//                     : selectedMetric === 'art'
//                     ? 'Average resolution time (min)'
//                     : selectedMetric === 'sla'
//                     ? 'SLA (%)'
//                     : 'Tickets'
//                 }
//                 connectNulls={false}
//                 isAnimationActive={false}
//               />
//             </AreaChart>
//           </ResponsiveContainer>

//           {trendsLoading && <p className="text-sm text-gray-500 mt-2">Loading trends...</p>}
//           {trendsError && <p className="text-sm text-red-500 mt-2">Error loading trends</p>}
//         </div>

//         {/* Priority Distribution */}
//         <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
//           <h2 className="text-lg font-semibold text-gray-900 mb-4">Priority Distribution</h2>
//           <ResponsiveContainer width="100%" height={300}>
//             <RechartsPieChart>
//               <Pie
//                 data={priorityData}
//                 cx="50%"
//                 cy="50%"
//                 labelLine={false}
//                 label={({ name, percent, value }) => `${name} ${value} (${(percent * 100).toFixed(0)}%)`}
//                 outerRadius={80}
//                 dataKey="value"
//               >
//                 {priorityData.map((entry, i) => (
//                   <Cell key={`cell-${i}`} fill={entry.color} />
//                 ))}
//               </Pie>
//               <Tooltip />
//             </RechartsPieChart>
//           </ResponsiveContainer>
//         </div>

//         {/* Agent Performance */}
//         {/* <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
//           <h2 className="text-lg font-semibold text-gray-900 mb-4">Agent Performance</h2>
//           {agentPerformanceData.length === 0 ? (
//             <div className="text-sm text-gray-500">No agent data available.</div>
//           ) : (
//             <ResponsiveContainer width="100%" height={300}>
//               <BarChart data={agentPerformanceData}>
//                 <CartesianGrid strokeDasharray="3 3" />
//                 <XAxis dataKey="name" />
//                 <YAxis />
//                 <Tooltip />
//                 <Bar dataKey="resolvedTickets" fill="#3b82f6" name="Resolved Tickets" />
//                 <Bar dataKey="slaCompliance" fill="#22c55e" name="SLA Compliance %" />
//               </BarChart>
//             </ResponsiveContainer>
//           )}
//         </div> */}
//         {/* Agent Performance */}
//         <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
//           <h2 className="text-lg font-semibold text-gray-900 mb-4">Agent Performance</h2>

//           {/* Loading / Error */}
//           {/* {agentsPerfLoading && <div className="text-sm text-gray-500">Loading agent performance...</div>}
//           {agentsPerfError && <div className="text-sm text-red-500">Error loading agent performance</div>} */}

//           {/* When no data */}
//           {/* {!agentsPerfLoading && (!agentsPerfResp?.data?.agents || agentsPerfResp.data.agents.length === 0) && (
//             <div className="text-sm text-gray-500">No agent data available.</div>
//           )} */}

//           {/* Chart + Table */}
//           {agentsPerfResp?.data?.agents && agentsPerfResp.data.agents.length > 0 && (
//             <>
//               {/* Small bar chart for resolvedTickets */}
//               <div style={{ width: '100%', height: 260 }}>
//                 <ResponsiveContainer>
//                   <BarChart data={agentsPerfResp.data.agents}>
//                     <CartesianGrid strokeDasharray="3 3" />
//                     <XAxis dataKey="name" />
//                     <YAxis />
//                     <Tooltip formatter={(value: any, name: any) => [value, name]} />
//                     <Bar dataKey="resolvedTickets" fill="#3b82f6" name="Resolved Tickets" />
//                     <Bar dataKey="slaCompliance" fill="#22c55e" name="SLA Compliance (%)" />
//                   </BarChart>
//                 </ResponsiveContainer>
//               </div>
//             </>
//           )}
//         </div>

//         {/* Hourly Ticket Volume */}
//         <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
//           <h2 className="text-lg font-semibold text-gray-900 mb-4">Hourly Ticket Volume</h2>

//           <ResponsiveContainer width="100%" height={300}>
//             <LineChart
//               data={
//                 // prefer API data if present
//                 (hourlyResp?.data?.series ?? null)?.map((h: any) => ({
//                   hour: `${String(h.hour).padStart(2, '0')}:00`,
//                   tickets: h.count
//                 })) ||
//                 // fallback to tickets prop if API not available
//                 Array.from({ length: 24 }, (_, hour) => {
//                   const hourTickets = tickets.filter(t => new Date(t.createdAt).getUTCHours() === hour);
//                   return { hour: `${hour}:00`, tickets: hourTickets.length };
//                 })
//               }
//             >
//               <CartesianGrid strokeDasharray="3 3" />
//               <XAxis dataKey="hour" />
//               <YAxis />
//               <Tooltip />
//               <Line
//                 type="monotone"
//                 dataKey="tickets"
//                 stroke="#f59e0b"
//                 strokeWidth={2}
//                 name="Tickets Created"
//                 dot={{ r: 3 }}
//               />
//             </LineChart>
//           </ResponsiveContainer>

//           {/* {hourlyLoading && <p className="text-sm text-gray-500 mt-2">Loading hourly data...</p>}
//   {hourlyError && <p className="text-sm text-red-500 mt-2">Error loading hourly data</p>} */}
//         </div>
//       </div>

//       {/* Agent table */}
//       <div className="bg-white rounded-lg shadow-sm border border-gray-200">
//         <div className="p-6 border-b border-gray-200">
//           <h2 className="text-lg font-semibold text-gray-900">Detailed Agent Performance</h2>
//         </div>
//         {/* Table */}
//         <div className="overflow-x-auto">
//           <table className="min-w-full divide-y divide-gray-200">
//             <thead className="bg-gray-50">
//               <tr>
//                 <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                   Agent
//                 </th>
//                 <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                   Total
//                 </th>
//                 <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                   Resolved
//                 </th>
//                 <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                   Avg Resolution (h)
//                 </th>
//                 <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                   SLA %
//                 </th>
//                 <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                   Cust. Satisfaction
//                 </th>
//                 <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                   Avg Resp (min)
//                 </th>
//               </tr>
//             </thead>
//             <tbody className="bg-white divide-y divide-gray-200">
//               {agentsPerfResp?.data?.agents.map((a: any, idx: number) => (
//                 <tr key={a.agentId} className="hover:bg-gray-50">
//                   <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">{a.name}</td>
//                   <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">{a.totalTickets}</td>
//                   <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">{a.resolvedTickets}</td>
//                   <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">{a.avgResolutionTime}</td>
//                   <td className="px-4 py-3 whitespace-nowrap text-sm">
//                     <span
//                       className={`font-medium ${
//                         a.slaCompliance >= 90
//                           ? 'text-green-600'
//                           : a.slaCompliance >= 80
//                           ? 'text-yellow-600'
//                           : 'text-red-600'
//                       }`}
//                     >
//                       {a.slaCompliance}%
//                     </span>
//                   </td>
//                   <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">{a.customerSatisfaction ?? '—'}</td>
//                   <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">{a.avgResponseTime} min</td>
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>
//         {/* <div className="overflow-x-auto">
//           <table className="min-w-full divide-y divide-gray-200">
//             <thead className="bg-gray-50">
//               <tr>
//                 <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                   Agent
//                 </th>
//                 <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                   Total Tickets
//                 </th>
//                 <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                   Resolved
//                 </th>
//                 <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                   Avg Resolution Time
//                 </th>
//                 <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                   SLA Compliance
//                 </th>
//                 <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                   Customer Satisfaction
//                 </th>
//                 <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                   Avg Response Time
//                 </th>
//                 <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                   Performance Score
//                 </th>
//               </tr>
//             </thead>
//             <tbody className="bg-white divide-y divide-gray-200">
//               {agentPerformanceData.length === 0 ? (
//                 <tr>
//                   <td colSpan={8} className="px-6 py-4 text-sm text-gray-500">
//                     No agent data available.
//                   </td>
//                 </tr>
//               ) : (
//                 agentPerformanceData.map((agent, idx) => {
//                   const performanceScore =
//                     (agent.slaCompliance || 0) * 0.4 +
//                     (agent.customerSatisfaction || 0) * 20 * 0.3 +
//                     Math.max(0, 100 - (agent.responseTime || 0)) * 0.3;
//                   return (
//                     <tr key={idx} className="hover:bg-gray-50">
//                       <td className="px-6 py-4 whitespace-nowrap">
//                         <div className="text-sm font-medium text-gray-900">{agent.name}</div>
//                       </td>
//                       <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{agent.totalTickets}</td>
//                       <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{agent.resolvedTickets}</td>
//                       <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{agent.avgResolutionTime}h</td>
//                       <td className="px-6 py-4 whitespace-nowrap">
//                         <div className="flex items-center">
//                           <span
//                             className={`text-sm font-medium ${
//                               agent.slaCompliance >= 90
//                                 ? 'text-green-600'
//                                 : agent.slaCompliance >= 80
//                                 ? 'text-yellow-600'
//                                 : 'text-red-600'
//                             }`}
//                           >
//                             {agent.slaCompliance}%
//                           </span>
//                         </div>
//                       </td>
//                       <td className="px-6 py-4 whitespace-nowrap">
//                         <div className="flex items-center">
//                           <Star className="h-4 w-4 text-yellow-400 mr-1" />
//                           <span className="text-sm text-gray-900">{agent.customerSatisfaction}</span>
//                         </div>
//                       </td>
//                       <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{agent.responseTime} min</td>
//                       <td className="px-6 py-4 whitespace-nowrap">
//                         <span
//                           className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
//                             performanceScore >= 80
//                               ? 'bg-green-100 text-green-800'
//                               : performanceScore >= 60
//                               ? 'bg-yellow-100 text-yellow-800'
//                               : 'bg-red-100 text-red-800'
//                           }`}
//                         >
//                           {Math.round(performanceScore)}
//                         </span>
//                       </td>
//                     </tr>
//                   );
//                 })
//               )}
//             </tbody>
//           </table>
//         </div> */}
//       </div>
//     </div>
//   );
// };

// export default AdvancedAnalytics;
