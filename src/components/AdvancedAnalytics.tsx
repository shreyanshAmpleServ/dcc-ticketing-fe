import { useQuery } from '@tanstack/react-query';
import { useAuth } from 'context/AuthContext';
import { useTheme } from 'context/ThemeContext';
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
  FileText,
  Layers,
  Star,
  Target,
  Ticket as TicketIcon,
  TrendingUp,
  Users,
  X
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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

type TimeRange =
  | 'today'
  | 'this_week'
  | '7d'
  | 'this_month'
  | 'last_month'
  | '30d'
  | 'this_quarter'
  | '90d'
  | 'this_year'
  | 'last_year'
  | '1y'
  | 'all';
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
  const now = new Date();
  let from = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let to = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  switch (timeRange) {
    case 'today':
      break;
    case 'this_week': {
      const day = now.getDay();
      const diffToMonday = day === 0 ? 6 : day - 1;
      from.setDate(now.getDate() - diffToMonday);
      break;
    }
    case '7d':
      from.setDate(now.getDate() - 6);
      break;
    case 'this_month':
      from = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case 'last_month':
      from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      to = new Date(now.getFullYear(), now.getMonth(), 0);
      break;
    case '30d':
      from.setDate(now.getDate() - 29);
      break;
    case 'this_quarter': {
      const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
      from = new Date(now.getFullYear(), quarterStartMonth, 1);
      break;
    }
    case '90d':
      from.setDate(now.getDate() - 89);
      break;
    case 'this_year':
      from = new Date(now.getFullYear(), 0, 1);
      break;
    case 'last_year':
      from = new Date(now.getFullYear() - 1, 0, 1);
      to = new Date(now.getFullYear() - 1, 11, 31);
      break;
    case '1y':
      from.setFullYear(now.getFullYear() - 1);
      break;
    case 'all':
      from = new Date(2020, 0, 1);
      break;
  }

  const fromIso = new Date(
    Date.UTC(from.getFullYear(), from.getMonth(), from.getDate(), 0, 0, 0)
  ).toISOString();
  const toIso = new Date(
    Date.UTC(to.getFullYear(), to.getMonth(), to.getDate(), 23, 59, 59, 999)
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
  <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
    <div className="h-4 skeleton-shimmer rounded w-1/2 mb-3" />
    <div className="h-8 skeleton-shimmer rounded w-2/3" />
  </div>
);

const ChartSkeleton: React.FC<{ height?: number }> = ({ height = 250 }) => (
  <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
    <div style={{ height }} className="skeleton-shimmer-soft rounded-lg" />
  </div>
);

const TableSkeleton: React.FC = () => (
  <div className="p-5 space-y-2.5">
    <div className="h-4 skeleton-shimmer rounded w-1/3" />
    {[1, 2, 3, 4].map(i => (
      <div key={i} className="h-7 skeleton-shimmer-soft rounded" />
    ))}
  </div>
);

const AdvancedAnalytics: React.FC<{ tickets?: any[] }> = () => {
  const navigate = useNavigate();
  const { user: authUser } = useAuth();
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
  const isAdmin = isAdminUser(authUser);

  const [timeRange, setTimeRange] = useState<TimeRange>('30d');
  const [selectedMetric, setSelectedMetric] = useState<MetricKey>('tickets');
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const { fromIso, toIso } = useMemo(() => getDateRangeForTimeRange(timeRange), [timeRange]);
  const trendInterval: 'day' | 'month' =
    timeRange === '1y' ||
    timeRange === 'this_year' ||
    timeRange === 'last_year' ||
    timeRange === 'all'
      ? 'month'
      : 'day';

  const dashboardRef = useRef<HTMLDivElement | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfPageImages, setPdfPageImages] = useState<string[]>([]);
  const [pdfFilename, setPdfFilename] = useState<string>('');
  const [pdfOrientation, setPdfOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const pdfDocRef = useRef<jsPDF | null>(null);

  useEffect(() => {
    if (pdfPageImages.length === 0) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [pdfPageImages.length]);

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

  const findSafeBreakY = (
    canvas: HTMLCanvasElement,
    startY: number,
    maxEndY: number
  ): number => {
    if (maxEndY >= canvas.height) return canvas.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return maxEndY;

    const minY = Math.max(startY + 120, maxEndY - Math.floor((maxEndY - startY) * 0.35));
    const sampleStep = Math.max(1, Math.floor(canvas.width / 120));

    for (let y = maxEndY; y >= minY; y -= 2) {
      const rowData = ctx.getImageData(0, y, canvas.width, 1).data;
      let totalSamples = 0;
      let bgSamples = 0;

      for (let x = 0; x < canvas.width; x += sampleStep) {
        const idx = x * 4;
        const r = rowData[idx];
        const g = rowData[idx + 1];
        const b = rowData[idx + 2];
        totalSamples += 1;
        // Match light page/card background (#f8fafc or #ffffff) so we don't slice through charts or text
        if (r >= 245 && g >= 247 && b >= 248) {
          bgSamples += 1;
        }
      }

      if (totalSamples > 0 && bgSamples / totalSamples >= 0.985) {
        return y;
      }
    }

    return maxEndY;
  };

  const generatePdfPreview = async (orientation: 'portrait' | 'landscape' = pdfOrientation) => {
    if (!dashboardRef.current) return;
    setExportingPdf(true);
    try {
      const captureWidth = 1120;
      const canvas = await html2canvas(dashboardRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#f8fafc',
        windowWidth: captureWidth,
        windowHeight: document.documentElement.scrollHeight,
        onclone: (clonedDoc, clonedEl) => {
          clonedEl.style.width = `${captureWidth}px`;
          clonedEl.style.padding = '16px';
          clonedEl.style.backgroundColor = '#f8fafc';

          // Prevent html2canvas from clipping text on .truncate elements
          clonedEl.querySelectorAll('.truncate').forEach(node => {
            const el = node as HTMLElement;
            el.style.overflow = 'visible';
            el.style.textOverflow = 'clip';
            el.style.whiteSpace = 'normal';
            el.style.lineHeight = '1.35';
          });

          // Expand horizontally scrollable table wrappers so columns aren't cut off
          clonedEl.querySelectorAll('.overflow-x-auto').forEach(node => {
            const el = node as HTMLElement;
            el.style.overflow = 'visible';
          });

          // Replace <select> elements with clean text badges so selected labels aren't clipped
          clonedEl.querySelectorAll('select').forEach(selectEl => {
            const selectedText =
              selectEl.options[selectEl.selectedIndex]?.text || selectEl.value || '';
            const badge = clonedDoc.createElement('span');
            badge.textContent = selectedText;
            badge.style.display = 'inline-flex';
            badge.style.alignItems = 'center';
            badge.style.padding = '4px 10px';
            badge.style.border = '1px solid #e2e8f0';
            badge.style.borderRadius = '8px';
            badge.style.backgroundColor = '#f8fafc';
            badge.style.color = '#334155';
            badge.style.fontSize = '12px';
            badge.style.fontWeight = '500';
            badge.style.lineHeight = '1.4';
            selectEl.parentNode?.replaceChild(badge, selectEl);
          });
        }
      });

      const pdf = new jsPDF({
        orientation,
        unit: 'pt',
        format: 'a4'
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 24;
      const footerHeight = 22;
      const headerHeight = 52;
      const contentWidth = pageWidth - margin * 2;

      const selectedAgentObj = agentOptions.find((u: any) => String(u.id) === selectedAgentId);
      const scopeLabel = selectedAgentId
        ? `${selectedAgentObj?.first_name || ''} ${selectedAgentObj?.last_name || ''}`.trim() ||
          selectedAgentObj?.email ||
          'Selected Agent'
        : 'All Agents (Team)';
      const generatedAt = format(new Date(), 'yyyy-MM-dd HH:mm');
      const dateRangeLabel = `${fromIso.slice(0, 10)} to ${toIso.slice(0, 10)}`;
      const metaLine = `Date Range: ${dateRangeLabel}   |   Scope: ${scopeLabel}   |   Generated: ${generatedAt}`;

      // Draw clean report header on page 1
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(15);
      pdf.setTextColor(15, 23, 42);
      pdf.text('Advanced Analytics & Performance Report', margin, margin + 14);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(71, 85, 105);
      pdf.text(metaLine, margin, margin + 30);

      pdf.setDrawColor(226, 232, 240);
      pdf.setLineWidth(0.75);
      pdf.line(margin, margin + 40, pageWidth - margin, margin + 40);

      // Compute clean page slices first so we know totalPages for preview images
      const scaleFactor = contentWidth / canvas.width;
      const slices: Array<{ sourceY: number; sliceHeightPx: number; topY: number }> = [];
      let sourceY = 0;
      let pageIndex = 0;

      while (sourceY < canvas.height) {
        const topY = pageIndex === 0 ? margin + headerHeight : margin;
        const availableHeightPt = pageHeight - topY - margin - footerHeight;
        const maxSliceHeightPx = Math.min(
          Math.floor(availableHeightPt / scaleFactor),
          canvas.height - sourceY
        );
        const rawEndY = sourceY + maxSliceHeightPx;
        const safeEndY =
          rawEndY >= canvas.height ? canvas.height : findSafeBreakY(canvas, sourceY, rawEndY);
        const sliceHeightPx = Math.max(1, safeEndY - sourceY);

        slices.push({ sourceY, sliceHeightPx, topY });
        sourceY += sliceHeightPx;
        pageIndex += 1;
      }

      const totalPages = slices.length;
      const previewImages: string[] = [];
      const previewScale = 2;

      slices.forEach((slice, idx) => {
        if (idx > 0) {
          pdf.addPage();
        }

        const sliceCanvas = document.createElement('canvas');
        sliceCanvas.width = canvas.width;
        sliceCanvas.height = slice.sliceHeightPx;
        const sliceCtx = sliceCanvas.getContext('2d');
        if (sliceCtx) {
          sliceCtx.fillStyle = '#f8fafc';
          sliceCtx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
          sliceCtx.drawImage(
            canvas,
            0,
            slice.sourceY,
            canvas.width,
            slice.sliceHeightPx,
            0,
            0,
            canvas.width,
            slice.sliceHeightPx
          );
        }

        const sliceImgData = sliceCanvas.toDataURL('image/png');
        const renderedHeightPt = slice.sliceHeightPx * scaleFactor;
        pdf.addImage(sliceImgData, 'PNG', margin, slice.topY, contentWidth, renderedHeightPt);

        // Render matching A4 page card image for crash-free WebView/mobile preview
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = Math.round(pageWidth * previewScale);
        pageCanvas.height = Math.round(pageHeight * previewScale);
        const pCtx = pageCanvas.getContext('2d');
        if (pCtx) {
          pCtx.scale(previewScale, previewScale);
          pCtx.fillStyle = '#ffffff';
          pCtx.fillRect(0, 0, pageWidth, pageHeight);

          if (idx === 0) {
            pCtx.fillStyle = '#0f172a';
            pCtx.font = 'bold 15px Helvetica, Arial, sans-serif';
            pCtx.fillText('Advanced Analytics & Performance Report', margin, margin + 14);

            pCtx.fillStyle = '#475569';
            pCtx.font = 'normal 9px Helvetica, Arial, sans-serif';
            pCtx.fillText(metaLine, margin, margin + 30);

            pCtx.strokeStyle = '#e2e8f0';
            pCtx.lineWidth = 0.75;
            pCtx.beginPath();
            pCtx.moveTo(margin, margin + 40);
            pCtx.lineTo(pageWidth - margin, margin + 40);
            pCtx.stroke();
          }

          pCtx.drawImage(
            sliceCanvas,
            0,
            0,
            sliceCanvas.width,
            sliceCanvas.height,
            margin,
            slice.topY,
            contentWidth,
            renderedHeightPt
          );

          pCtx.fillStyle = '#94a3b8';
          pCtx.font = 'normal 8px Helvetica, Arial, sans-serif';
          pCtx.fillText('DCC Ticketing Analytics', margin, pageHeight - 12);
          const pageText = `Page ${idx + 1} of ${totalPages}`;
          const textWidth = pCtx.measureText(pageText).width;
          pCtx.fillText(pageText, pageWidth - margin - textWidth, pageHeight - 12);

          previewImages.push(pageCanvas.toDataURL('image/jpeg', 0.92));
        }
      });

      // Add subtle footer with page numbers on every PDF page
      for (let i = 1; i <= totalPages; i++) {
        pdf.setPage(i);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(148, 163, 184);
        pdf.text('DCC Ticketing Analytics', margin, pageHeight - 12);
        pdf.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 12, { align: 'right' });
      }

      pdfDocRef.current = pdf;
      setPdfPageImages(previewImages);
      setPdfFilename(`analytics_${fromIso.slice(0, 10)}_to_${toIso.slice(0, 10)}.pdf`);
    } catch (err) {
      console.error('PDF export failed', err);
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportPdf = () => generatePdfPreview(pdfOrientation);

  const handleOrientationChange = (nextOrientation: 'portrait' | 'landscape') => {
    setPdfOrientation(nextOrientation);
    generatePdfPreview(nextOrientation);
  };

  const handleDownloadPdf = () => {
    if (!pdfDocRef.current) return;
    pdfDocRef.current.save(pdfFilename || 'analytics_report.pdf');
  };

  const handleClosePreview = () => {
    pdfDocRef.current = null;
    setPdfPageImages([]);
  };

  return (
    <div className="space-y-3 sm:space-y-4 pb-4 sm:pb-0">
      {/* Header */}
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3 w-full">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-bold text-slate-900 tracking-tight">
              Advanced Analytics &amp; Performance
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Real-time ticket volume, SLA health, customer demand, and agent performance
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exportingPdf}
            title="Export PDF"
            aria-label="Export PDF"
            className="sm:hidden shrink-0 justify-center bg-blue-600 text-white px-3 py-2 rounded-xl hover:bg-blue-700 active:scale-[0.98] transition-all flex items-center gap-1.5 text-xs font-medium shadow-sm disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exportingPdf ? 'Preparing...' : 'PDF'}</span>
          </button>
        </div>

        <div className={`grid ${isAdmin ? 'grid-cols-2' : 'grid-cols-1'} sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full`}>
          {isAdmin && (
            <select
              value={selectedAgentId}
              onChange={e => setSelectedAgentId(e.target.value)}
              className="w-full sm:w-auto border border-slate-200 bg-white rounded-xl sm:rounded-lg px-2.5 sm:px-3 py-2.5 sm:py-2 text-xs sm:text-sm text-slate-700 shadow-sm sm:shadow-none focus:outline-none focus:ring-2 focus:ring-blue-500"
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
            className="w-full sm:w-auto border border-slate-200 bg-white rounded-xl sm:rounded-lg px-2.5 sm:px-3 py-2.5 sm:py-2 text-xs sm:text-sm text-slate-700 shadow-sm sm:shadow-none focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="today">Today</option>
            <option value="this_week">This Week</option>
            <option value="7d">Last 7 days</option>
            <option value="this_month">This Month</option>
            <option value="last_month">Last Month</option>
            <option value="30d">Last 30 days</option>
            <option value="this_quarter">This Quarter</option>
            <option value="90d">Last 90 days</option>
            <option value="this_year">This Year</option>
            <option value="last_year">Last Year</option>
            <option value="1y">Last 12 months</option>
            <option value="all">All Time</option>
          </select>

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exportingPdf}
            title="Export PDF"
            aria-label="Export PDF"
            className="hidden sm:flex shrink-0 justify-center bg-blue-600 text-white px-3.5 py-2 rounded-lg hover:bg-blue-700 active:scale-[0.98] transition-all items-center text-sm font-medium shadow-sm disabled:opacity-50"
          >
            <Download className="h-4 w-4 mr-1.5" />
            <span>{exportingPdf ? 'Exporting...' : 'Export PDF'}</span>
          </button>
        </div>
      </div>

      {/* Printable Report Area */}
      <div ref={dashboardRef} className="space-y-3 sm:space-y-4">
        {/* Top 4 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {analiticsLoading
            ? Array.from({ length: 4 }).map((_, i) => <KpiSkeleton key={i} />)
            : kpiCards.map((kpi, idx) => {
                const Icon = kpi.icon;
                return (
                  <div
                    key={idx}
                    className="bg-white rounded-2xl sm:rounded-xl shadow-sm border border-slate-200/80 p-3.5 sm:p-5 flex items-start sm:items-center justify-between gap-2.5 sm:gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">{kpi.title}</p>
                      <p className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 truncate">{kpi.value}</p>
                      <p className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5 sm:mt-1 truncate">{kpi.subtext}</p>
                    </div>
                    <div className={`${kpi.color} p-2 sm:p-2.5 rounded-xl shrink-0 shadow-sm`}>
                      <Icon className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
                    </div>
                  </div>
                );
              })}
        </div>

        {/* Ticket Volume & Health Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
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
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: chartTickColor }} minTickGap={18} />
                    <YAxis
                      allowDecimals={selectedMetric !== 'tickets'}
                      tick={{ fontSize: 11, fill: chartTickColor }}
                      tickFormatter={v => (selectedMetric === 'sla' ? `${v}%` : selectedMetric === 'art' ? `${v}h` : String(v))}
                    />
                    <Tooltip formatter={v => tooltipFormatter(v)} contentStyle={chartTooltipStyle} itemStyle={{ color: darkMode ? '#e2e8f0' : '#0f172a' }} />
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
                      <Tooltip formatter={(val: any, name: any) => [`${val} tickets`, name]} contentStyle={chartTooltipStyle} itemStyle={{ color: darkMode ? '#e2e8f0' : '#0f172a' }} />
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
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                    <XAxis dataKey="hour" tick={{ fontSize: 11, fill: chartTickColor }} interval={2} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: chartTickColor }} />
                    <Tooltip contentStyle={chartTooltipStyle} itemStyle={{ color: darkMode ? '#e2e8f0' : '#0f172a' }} />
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
                      <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: chartTickColor }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: chartTickColor }} />
                      <Tooltip contentStyle={chartTooltipStyle} itemStyle={{ color: darkMode ? '#e2e8f0' : '#0f172a' }} />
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
          <div className="lg:col-span-7 bg-white rounded-2xl sm:rounded-xl shadow-sm border border-slate-200/80 overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-600" />
                <div>
                  <h2 className="text-sm sm:text-base font-semibold text-slate-900">Top Customers by Ticket Volume</h2>
                  <p className="text-[11px] text-slate-500">Tap any customer to open details &amp; full report</p>
                </div>
              </div>
            </div>

            {/* Customers Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] border-b border-slate-200">
                  <tr>
                    <th className="px-3 sm:px-4 py-2.5 whitespace-nowrap">Customer</th>
                    <th className="px-2.5 sm:px-3 py-2.5 text-right whitespace-nowrap">Total</th>
                    <th className="px-2.5 sm:px-3 py-2.5 text-right whitespace-nowrap">Active</th>
                    <th className="px-2.5 sm:px-3 py-2.5 text-right whitespace-nowrap">Resolved</th>
                    <th className="px-3 sm:px-3 py-2.5 text-right whitespace-nowrap">Breached</th>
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
                        className={c.customerId ? 'cursor-pointer hover:bg-blue-50/50 active:bg-slate-50 transition-colors' : ''}
                      >
                        <td className="px-3 sm:px-4 py-2.5 min-w-[140px] sm:min-w-0">
                          <div className="font-semibold text-slate-800 flex items-center gap-1">
                            <span className="truncate max-w-[160px] sm:max-w-none">{c.name}</span>
                            {c.customerId && <ExternalLink className="h-3 w-3 text-blue-600 opacity-70 shrink-0" />}
                          </div>
                          {c.email && <div className="text-[11px] text-slate-400 truncate max-w-[170px] sm:max-w-none">{c.email}</div>}
                        </td>
                        <td className="px-2.5 sm:px-3 py-2.5 text-right font-bold text-slate-900 whitespace-nowrap">{c.totalTickets}</td>
                        <td className="px-2.5 sm:px-3 py-2.5 text-right text-amber-700 font-medium whitespace-nowrap">{c.openTickets}</td>
                        <td className="px-2.5 sm:px-3 py-2.5 text-right text-emerald-700 font-medium whitespace-nowrap">{c.resolvedTickets}</td>
                        <td className="px-3 sm:px-3 py-2.5 text-right text-red-600 font-medium whitespace-nowrap">{c.slaBreached}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Detailed Agent Performance Table */}
        <div className="bg-white rounded-2xl sm:rounded-xl shadow-sm border border-slate-200/80 overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-slate-900">Detailed Agent &amp; User Performance</h2>
              <p className="text-[11px] text-slate-500">
                Tap any agent to open their detailed profile and year/month ticket report
              </p>
            </div>
          </div>

          {/* Agent Performance Table */}
          <div className="overflow-x-auto">
            {agentsLoading ? (
              <div className="p-3 sm:p-0">
                <TableSkeleton />
              </div>
            ) : (
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[11px]">
                  <tr>
                    <th className="px-3 sm:px-4 py-2.5 text-left whitespace-nowrap">Agent / User</th>
                    <th className="px-2.5 sm:px-3 py-2.5 text-right whitespace-nowrap">Assigned</th>
                    <th className="px-2.5 sm:px-3 py-2.5 text-right whitespace-nowrap">Active</th>
                    <th className="px-2.5 sm:px-3 py-2.5 text-right whitespace-nowrap">Resolved</th>
                    <th className="px-2.5 sm:px-3 py-2.5 text-right whitespace-nowrap">Res. Rate</th>
                    <th className="px-2.5 sm:px-3 py-2.5 text-right whitespace-nowrap">Avg FRT</th>
                    <th className="px-2.5 sm:px-3 py-2.5 text-right whitespace-nowrap">Avg Res</th>
                    <th className="px-2.5 sm:px-3 py-2.5 text-right whitespace-nowrap">Replies</th>
                    <th className="px-2.5 sm:px-3 py-2.5 text-right whitespace-nowrap">Time</th>
                    <th className="px-2.5 sm:px-3 py-2.5 text-right whitespace-nowrap">SLA %</th>
                    <th className="px-2.5 sm:px-3 py-2.5 text-right whitespace-nowrap">CSAT</th>
                    <th className="px-3 sm:px-4 py-2.5 text-right whitespace-nowrap">Score</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-100">
                  {agentsList.length > 0 ? (
                    agentsList.map((a: any) => (
                      <tr
                        key={a.agentId}
                        onClick={() => navigate(`/users/${a.agentId}?tab=report`)}
                        className="hover:bg-blue-50/50 active:bg-slate-50 cursor-pointer transition-colors"
                      >
                        <td className="px-3 sm:px-4 py-2.5 whitespace-nowrap">
                          <div className="font-semibold text-slate-900 flex items-center gap-1">
                            <span>{a.name}</span>
                            <ExternalLink className="h-3 w-3 text-blue-600 opacity-70 shrink-0" />
                          </div>
                          {(a.role || a.department) && (
                            <div className="text-[11px] text-slate-400">
                              {[a.role, a.department].filter(Boolean).join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="px-2.5 sm:px-3 py-2.5 text-right font-semibold text-slate-900 whitespace-nowrap">{a.totalTickets}</td>
                        <td className="px-2.5 sm:px-3 py-2.5 text-right text-amber-700 whitespace-nowrap">
                          {(a.openTickets ?? 0) + (a.inProgressTickets ?? 0)}
                        </td>
                        <td className="px-2.5 sm:px-3 py-2.5 text-right text-emerald-700 font-semibold whitespace-nowrap">{a.resolvedTickets}</td>
                        <td className="px-2.5 sm:px-3 py-2.5 text-right text-slate-700 whitespace-nowrap">{a.resolutionRate ?? 0}%</td>
                        <td className="px-2.5 sm:px-3 py-2.5 text-right text-slate-700 whitespace-nowrap">{a.avgResponseTime ?? 0}m</td>
                        <td className="px-2.5 sm:px-3 py-2.5 text-right text-slate-700 whitespace-nowrap">{a.avgResolutionTime ?? 0}h</td>
                        <td className="px-2.5 sm:px-3 py-2.5 text-right text-slate-700 whitespace-nowrap">{a.commentsCount ?? 0}</td>
                        <td className="px-2.5 sm:px-3 py-2.5 text-right text-slate-700 whitespace-nowrap">
                          {formatMinutes(a.timeSpentMinutes ?? 0)}
                        </td>
                        <td className="px-2.5 sm:px-3 py-2.5 text-right whitespace-nowrap">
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
                        <td className="px-2.5 sm:px-3 py-2.5 text-right text-slate-700 whitespace-nowrap">
                          {a.customerSatisfaction !== null && a.customerSatisfaction !== undefined
                            ? `${a.customerSatisfaction}/5`
                            : '—'}
                        </td>
                        <td className="px-3 sm:px-4 py-2.5 text-right whitespace-nowrap">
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

      {/* PDF Export Preview Modal */}
      {pdfPageImages.length > 0 &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-2 sm:p-6 overscroll-contain"
            role="dialog"
            aria-modal="true"
            aria-label="PDF Export Preview"
          >
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl h-[92dvh] sm:h-[88vh] flex flex-col overflow-hidden">
              {/* Modal Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 sm:px-6 py-3 border-b border-slate-200 bg-slate-50">
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="p-2 rounded-lg bg-blue-50 text-blue-600 shrink-0">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                        PDF Export Preview ({pdfPageImages.length} {pdfPageImages.length === 1 ? 'page' : 'pages'})
                      </h2>
                      <p className="text-[11px] sm:text-xs text-slate-500 truncate">{pdfFilename}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleClosePreview}
                    aria-label="Close preview"
                    className="sm:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors shrink-0"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2">
                  {/* Orientation Toggle */}
                  <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
                    <button
                      type="button"
                      disabled={exportingPdf}
                      onClick={() => handleOrientationChange('portrait')}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                        pdfOrientation === 'portrait'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      Portrait
                    </button>
                    <button
                      type="button"
                      disabled={exportingPdf}
                      onClick={() => handleOrientationChange('landscape')}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                        pdfOrientation === 'landscape'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      Landscape
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleClosePreview}
                    aria-label="Close preview"
                    className="hidden sm:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Scrollable Page-by-Page Image Preview (crash-free in Android WebView & mobile) */}
              <div className="flex-1 bg-slate-100 relative overflow-y-auto overscroll-contain p-2.5 sm:p-6">
                {exportingPdf && (
                  <div className="sticky top-2 z-10 mx-auto w-fit px-4 py-1.5 rounded-full bg-white/95 shadow border border-slate-200 text-xs font-medium text-slate-700 mb-3">
                    Updating preview...
                  </div>
                )}
                <div className="max-w-3xl mx-auto space-y-3 sm:space-y-5">
                  {pdfPageImages.map((imgSrc, idx) => (
                    <div
                      key={idx}
                      className="bg-white rounded-lg sm:rounded-xl shadow-md border border-slate-200 overflow-hidden"
                    >
                      <img
                        src={imgSrc}
                        alt={`Analytics PDF page ${idx + 1}`}
                        className="w-full h-auto block select-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-end gap-2.5 px-3.5 sm:px-6 py-3 border-t border-slate-200 bg-white">
                <button
                  type="button"
                  onClick={handleClosePreview}
                  className="flex-1 sm:flex-none justify-center px-4 py-2 rounded-lg border border-slate-200 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={exportingPdf}
                  className="flex-1 sm:flex-none justify-center px-4 py-2 rounded-lg bg-blue-600 text-white text-xs sm:text-sm font-medium hover:bg-blue-700 active:scale-[0.98] transition-all flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  Download PDF
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default AdvancedAnalytics;
