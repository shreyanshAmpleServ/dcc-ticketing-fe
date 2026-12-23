import { format } from 'date-fns';
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Search,
  Ticket as TicketIcon
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from 'context/ThemeContext';
import { formatTableTicketStatus, getZendeskStatusBadgeClass } from 'utils/formatTicketStatus';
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

export interface TicketReportPayload {
  selected_year: number | 'all';
  current_year: number;
  monthly_year: number;
  available_years: number[];
  summary: {
    total_tickets: number;
    this_year_tickets: number;
    selected_year_tickets: number;
    open_count: number;
    in_progress_count: number;
    resolved_count: number;
    closed_count: number;
    other_status_count: number;
    sla_within_count: number;
    sla_met_count: number;
    sla_breached_count: number;
    sla_paused_count: number;
    sla_compliance_percent: number;
    avg_resolution_hours: number;
    total_time_spent_minutes: number;
    avg_csat_rating: number | null;
  };
  yearly_report: Array<{
    year: number;
    total: number;
    open: number;
    in_progress: number;
    resolved: number;
    closed: number;
    other: number;
    sla_breached: number;
    time_spent_minutes: number;
  }>;
  monthly_report: Array<{
    month_index: number;
    month: string;
    year: number;
    total: number;
    open: number;
    in_progress: number;
    resolved: number;
    closed: number;
    other: number;
    sla_breached: number;
    time_spent_minutes: number;
  }>;
  status_breakdown: Array<{ name: string; count: number }>;
  priority_breakdown: Array<{ name: string; count: number }>;
  category_breakdown: Array<{ name: string; count: number }>;
  source_breakdown: Array<{ name: string; count: number }>;
  tickets: any[];
}

interface TicketReportPanelProps {
  report?: TicketReportPayload;
  isLoading: boolean;
  selectedYear: string;
  onYearChange: (year: string) => void;
  entityType: 'customer' | 'user';
  extraCard?: {
    label: string;
    value: string | number;
    subtext?: string;
  };
}

const CHART_COLORS = ['#2563eb', '#10b981', '#f59e0b', '#6366f1', '#ef4444', '#64748b', '#06b6d4'];

const formatMinutes = (minutes: number) => {
  const mins = Math.max(0, Math.round(minutes || 0));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
};

const getStatusBadgeClass = (status: string) =>
  getZendeskStatusBadgeClass(status, { isTable: true });

const getSlaBadgeClass = (sla: string) => {
  switch ((sla || '').toLowerCase()) {
    case 'breached':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'met':
    case 'within':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'paused':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    default:
      return 'bg-slate-50 text-slate-600 border-slate-200';
  }
};

const TicketReportPanel: React.FC<TicketReportPanelProps> = ({
  report,
  isLoading,
  selectedYear,
  onYearChange,
  entityType,
  extraCard
}) => {
  const navigate = useNavigate();
  const { darkMode } = useTheme();
  const chartGridColor = darkMode ? 'rgba(148,163,214,0.14)' : '#e2e8f0';
  const chartTickColor = darkMode ? '#94a3b8' : '#64748b';
  const chartTooltipStyle: React.CSSProperties = darkMode
    ? {
        backgroundColor: '#182142',
        border: '1px solid rgba(148,163,214,0.24)',
        borderRadius: '10px',
        color: '#f1f5f9',
        fontSize: '12px'
      }
    : { borderRadius: '10px', fontSize: '12px' };
  const [tableStatusFilter, setTableStatusFilter] = useState('All');
  const [tableSearch, setTableSearch] = useState('');

  const filteredTickets = useMemo(() => {
    const raw = report?.tickets || [];
    const q = tableSearch.trim().toLowerCase();
    return raw.filter(t => {
      if (tableStatusFilter !== 'All') {
        if (tableStatusFilter === 'SLA Breached') {
          if ((t.sla_status || '').toLowerCase() !== 'breached') return false;
        } else if ((t.status || '').toLowerCase() !== tableStatusFilter.toLowerCase()) {
          return false;
        }
      }
      if (!q) return true;
      return (
        String(t.ticket_number || '')
          .toLowerCase()
          .includes(q) ||
        String(t.subject || '')
          .toLowerCase()
          .includes(q) ||
        String(t.categories?.category_name || '')
          .toLowerCase()
          .includes(q) ||
        String(t.customers?.first_name || t.customer_name || '')
          .toLowerCase()
          .includes(q) ||
        String(t.agents_user?.first_name || '')
          .toLowerCase()
          .includes(q)
      );
    });
  }, [report?.tickets, tableStatusFilter, tableSearch]);

  if (isLoading && !report) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
              <div className="h-3.5 w-20 rounded skeleton-shimmer-soft" />
              <div className="h-7 w-14 rounded skeleton-shimmer" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 h-72 flex flex-col justify-between">
            <div className="h-4 w-36 rounded skeleton-shimmer" />
            <div className="h-56 w-full rounded-lg skeleton-shimmer-soft" />
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 h-72 flex flex-col justify-between">
            <div className="h-4 w-36 rounded skeleton-shimmer" />
            <div className="h-56 w-full rounded-lg skeleton-shimmer-soft" />
          </div>
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        No report data available.
      </div>
    );
  }

  const { summary } = report;
  const availableYears = report.available_years || [new Date().getFullYear()];
  const yearlyChartData = [...(report.yearly_report || [])].sort((a, b) => a.year - b.year);
  const monthlyChartData = report.monthly_report || [];

  return (
    <div className="space-y-5">
      {/* Top Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-blue-600" />
          <span className="text-sm font-semibold text-slate-800">
            Ticket Analytics &amp; Breakdown
          </span>
          <span className="text-xs text-slate-500">
            ({selectedYear === 'all' ? 'All Years' : `Year ${selectedYear}`})
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-slate-400" />
          <label className="text-xs font-medium text-slate-600">Year:</label>
          <select
            value={selectedYear}
            onChange={e => onYearChange(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Years</option>
            {availableYears.map(y => (
              <option key={y} value={String(y)}>
                {y} {y === report.current_year ? '(This Year)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>All-Time Tickets</span>
            <TicketIcon className="h-4 w-4 text-blue-500" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1">{summary.total_tickets}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Across all years</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>This Year ({report.current_year})</span>
            <Calendar className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-bold text-indigo-700 mt-1">{summary.this_year_tickets}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Created in {report.current_year}</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Open / In Progress</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="text-2xl font-bold text-amber-700 mt-1">
            {summary.open_count + summary.in_progress_count}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {summary.open_count} Open · {summary.in_progress_count} In Progress
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Resolved / Closed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-bold text-emerald-700 mt-1">
            {summary.resolved_count + summary.closed_count}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Avg Res: {summary.avg_resolution_hours}h
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>SLA Compliance</span>
            <AlertTriangle
              className={`h-4 w-4 ${summary.sla_breached_count > 0 ? 'text-red-500' : 'text-emerald-500'}`}
            />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1">{summary.sla_compliance_percent}%</p>
          <p className="text-[11px] text-red-600 mt-0.5">
            {summary.sla_breached_count} SLA breached
          </p>
        </div>

        {extraCard ? (
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{extraCard.label}</span>
              <Clock className="h-4 w-4 text-slate-400" />
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-1">{extraCard.value}</p>
            {extraCard.subtext && (
              <p className="text-[11px] text-slate-400 mt-0.5">{extraCard.subtext}</p>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Time Logged</span>
              <Clock className="h-4 w-4 text-slate-400" />
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {formatMinutes(summary.total_time_spent_minutes)}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {summary.avg_csat_rating !== null ? `CSAT: ${summary.avg_csat_rating}/5` : 'No CSAT ratings'}
            </p>
          </div>
        )}
      </div>

      {/* Graphs Row 1: Monthly Trend & Yearly Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Month-wise Tickets ({report.monthly_year})
              </h3>
              <p className="text-xs text-slate-500">Monthly ticket volume by resolution status</p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: chartTickColor }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: chartTickColor }} />
                <Tooltip contentStyle={chartTooltipStyle} itemStyle={{ color: darkMode ? '#e2e8f0' : '#0f172a' }} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="open" name="Open" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
                <Bar dataKey="in_progress" name="In Progress" stackId="a" fill="#3b82f6" />
                <Bar dataKey="resolved" name="Resolved" stackId="a" fill="#14b8a6" />
                <Bar dataKey="closed" name="Closed" stackId="a" fill="#64748b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-slate-900">Year-wise Volume</h3>
            <p className="text-xs text-slate-500">Total vs SLA breached per year</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={yearlyChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: chartTickColor }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: chartTickColor }} />
                <Tooltip contentStyle={chartTooltipStyle} itemStyle={{ color: darkMode ? '#e2e8f0' : '#0f172a' }} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="total" name="Total" fill="#2563eb" radius={[4, 4, 0, 0]} />
                <Bar dataKey="sla_breached" name="Breached" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Graphs Row 2: Status Pie, Priority & Support Type */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Status Distribution</h3>
          {report.status_breakdown.length === 0 ? (
            <p className="text-xs text-slate-400 py-16 text-center">No tickets in selected period.</p>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={report.status_breakdown}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={78}
                    paddingAngle={2}
                  >
                    {report.status_breakdown.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={chartTooltipStyle} itemStyle={{ color: darkMode ? '#e2e8f0' : '#0f172a' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Priority Breakdown</h3>
          {report.priority_breakdown.length === 0 ? (
            <p className="text-xs text-slate-400 py-16 text-center">No priority data.</p>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.priority_breakdown} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: chartTickColor }} />
                  <YAxis type="category" dataKey="name" width={75} tick={{ fontSize: 11, fill: chartTickColor }} />
                  <Tooltip contentStyle={chartTooltipStyle} itemStyle={{ color: darkMode ? '#e2e8f0' : '#0f172a' }} />
                  <Bar dataKey="count" name="Tickets" fill="#6366f1" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Support Type / Source</h3>
          <div className="space-y-3 mt-3 max-h-56 overflow-y-auto pr-1">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                By Support Type
              </p>
              {report.category_breakdown.length === 0 ? (
                <p className="text-xs text-slate-400">—</p>
              ) : (
                <div className="space-y-1.5">
                  {report.category_breakdown.map(item => (
                    <div key={item.name} className="flex items-center justify-between text-xs bg-slate-50 px-2.5 py-1.5 rounded-lg">
                      <span className="text-slate-700 font-medium truncate">{item.name}</span>
                      <span className="font-bold text-slate-900 ml-2">{item.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                By Source
              </p>
              {report.source_breakdown.length === 0 ? (
                <p className="text-xs text-slate-400">—</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {report.source_breakdown.map(item => (
                    <span
                      key={item.name}
                      className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-medium"
                    >
                      {item.name}: {item.count}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Year-wise & Month-wise Summary Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Year-wise Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
            <h3 className="text-sm font-semibold text-slate-900">Year-wise Summary Table</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5">Year</th>
                  <th className="px-3 py-2.5 text-right">Total</th>
                  <th className="px-3 py-2.5 text-right">Open</th>
                  <th className="px-3 py-2.5 text-right">In Prog</th>
                  <th className="px-3 py-2.5 text-right">Resolved</th>
                  <th className="px-3 py-2.5 text-right">Closed</th>
                  <th className="px-3 py-2.5 text-right">Breached</th>
                  <th className="px-3 py-2.5 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.yearly_report.map(row => (
                  <tr
                    key={row.year}
                    onClick={() => onYearChange(String(row.year))}
                    className={`cursor-pointer hover:bg-blue-50/50 transition-colors ${
                      String(row.year) === selectedYear ? 'bg-blue-50/70 font-semibold' : ''
                    }`}
                  >
                    <td className="px-3 py-2 text-slate-900 font-semibold">
                      {row.year} {row.year === report.current_year ? '(Current)' : ''}
                    </td>
                    <td className="px-3 py-2 text-right font-bold text-blue-700">{row.total}</td>
                    <td className="px-3 py-2 text-right text-emerald-700">{row.open}</td>
                    <td className="px-3 py-2 text-right text-blue-600">{row.in_progress}</td>
                    <td className="px-3 py-2 text-right text-teal-700">{row.resolved}</td>
                    <td className="px-3 py-2 text-right text-slate-700">{row.closed}</td>
                    <td className="px-3 py-2 text-right text-red-600">{row.sla_breached}</td>
                    <td className="px-3 py-2 text-right text-slate-600">
                      {formatMinutes(row.time_spent_minutes)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Month-wise Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
            <h3 className="text-sm font-semibold text-slate-900">
              Month-wise Summary Table ({report.monthly_year})
            </h3>
          </div>
          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="px-3 py-2.5">Month</th>
                  <th className="px-3 py-2.5 text-right">Total</th>
                  <th className="px-3 py-2.5 text-right">Open</th>
                  <th className="px-3 py-2.5 text-right">In Prog</th>
                  <th className="px-3 py-2.5 text-right">Resolved</th>
                  <th className="px-3 py-2.5 text-right">Closed</th>
                  <th className="px-3 py-2.5 text-right">Breached</th>
                  <th className="px-3 py-2.5 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.monthly_report.map(row => (
                  <tr key={row.month_index} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-medium text-slate-800">{row.month}</td>
                    <td className="px-3 py-2 text-right font-bold text-blue-700">{row.total}</td>
                    <td className="px-3 py-2 text-right text-emerald-700">{row.open}</td>
                    <td className="px-3 py-2 text-right text-blue-600">{row.in_progress}</td>
                    <td className="px-3 py-2 text-right text-teal-700">{row.resolved}</td>
                    <td className="px-3 py-2 text-right text-slate-700">{row.closed}</td>
                    <td className="px-3 py-2 text-right text-red-600">{row.sla_breached}</td>
                    <td className="px-3 py-2 text-right text-slate-600">
                      {formatMinutes(row.time_spent_minutes)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Detailed Tickets Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Tickets ({filteredTickets.length})
            </h3>
            <p className="text-[11px] text-slate-500">Click any ticket to view full conversation</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={tableSearch}
                onChange={e => setTableSearch(e.target.value)}
                placeholder="Search tickets..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <select
              value={tableStatusFilter}
              onChange={e => setTableStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {['All', 'New', 'Open', 'In Progress', 'Resolved', 'Closed', 'Merged', 'SLA Breached'].map(s => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Ticket #</th>
                <th className="px-3 py-2.5">Subject</th>
                <th className="px-3 py-2.5">
                  {entityType === 'customer' ? 'Assigned Agent' : 'Customer'}
                </th>
                <th className="px-3 py-2.5">Support Type</th>
                <th className="px-3 py-2.5">Priority</th>
                <th className="px-3 py-2.5">SLA</th>
                <th className="px-3 py-2.5">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTickets.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    No tickets match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredTickets.map(t => {
                  const agentName = t.agents_user
                    ? `${t.agents_user.first_name || ''} ${t.agents_user.last_name || ''}`.trim()
                    : 'Unassigned';
                  const custName = t.customers
                    ? `${t.customers.first_name || ''} ${t.customers.last_name || ''}`.trim()
                    : t.customer_name || t.customer_email || '—';

                  return (
                    <tr
                      key={t.id}
                      onClick={() => navigate(`/tickets/${t.id}`)}
                      className="cursor-pointer hover:bg-blue-50/50 transition-colors"
                    >
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${getStatusBadgeClass(
                            t.status
                          )}`}
                        >
                          {formatTableTicketStatus(t.status)}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-mono font-semibold text-blue-700 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          #{t.ticket_number}
                          <ExternalLink className="h-3 w-3 opacity-60" />
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-medium text-slate-800 max-w-xs truncate">
                        {t.subject}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                        {entityType === 'customer' ? agentName : custName}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                        {t.categories?.category_name || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                        {t.sla_priority?.priority || '—'}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${getSlaBadgeClass(
                            t.sla_status
                          )}`}
                        >
                          {t.sla_status || 'Within'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-500 whitespace-nowrap">
                        {t.created_at ? format(new Date(t.created_at), 'MMM d, yyyy · hh:mm a') : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default TicketReportPanel;
