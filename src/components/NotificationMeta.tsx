import {
  AlertTriangle,
  ArrowUpCircle,
  Bell,
  LucideIcon,
  MessageSquare,
  ShieldAlert,
  Star,
  Ticket,
  UserCheck
} from 'lucide-react';
import React from 'react';

export interface NotificationTypeMeta {
  label: string;
  Icon: LucideIcon;
  accentColor: string;
  iconContainerClass: string;
  iconClass: string;
  badgeClass: string;
  buttonClass: string;
  progressClass: string;
  pulse?: boolean;
}

const NOTIFICATION_TYPE_META: Record<string, NotificationTypeMeta> = {
  new_ticket: {
    label: 'New Ticket',
    Icon: Ticket,
    accentColor: '#2563eb',
    iconContainerClass: 'bg-blue-50 ring-1 ring-inset ring-blue-200/70',
    iconClass: 'text-blue-600',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200/80',
    buttonClass: 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-600/20',
    progressClass: 'bg-blue-500',
    pulse: true
  },
  ticket_assigned: {
    label: 'Assigned',
    Icon: UserCheck,
    accentColor: '#4f46e5',
    iconContainerClass: 'bg-indigo-50 ring-1 ring-inset ring-indigo-200/70',
    iconClass: 'text-indigo-600',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
    buttonClass: 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm shadow-indigo-600/20',
    progressClass: 'bg-indigo-500'
  },
  sla_warning: {
    label: 'SLA Warning',
    Icon: AlertTriangle,
    accentColor: '#d97706',
    iconContainerClass: 'bg-amber-50 ring-1 ring-inset ring-amber-200/80',
    iconClass: 'text-amber-600',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200/80',
    buttonClass: 'bg-amber-600 hover:bg-amber-700 text-white shadow-sm shadow-amber-600/20',
    progressClass: 'bg-amber-500'
  },
  sla_breach: {
    label: 'SLA Breach',
    Icon: ShieldAlert,
    accentColor: '#e11d48',
    iconContainerClass: 'bg-rose-50 ring-1 ring-inset ring-rose-200/80',
    iconClass: 'text-rose-600',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200/80',
    buttonClass: 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm shadow-rose-600/20',
    progressClass: 'bg-rose-500',
    pulse: true
  },
  escalation: {
    label: 'Escalation',
    Icon: ArrowUpCircle,
    accentColor: '#7c3aed',
    iconContainerClass: 'bg-violet-50 ring-1 ring-inset ring-violet-200/70',
    iconClass: 'text-violet-600',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200/80',
    buttonClass: 'bg-violet-600 hover:bg-violet-700 text-white shadow-sm shadow-violet-600/20',
    progressClass: 'bg-violet-500'
  },
  customer_feedback: {
    label: 'Feedback',
    Icon: Star,
    accentColor: '#059669',
    iconContainerClass: 'bg-emerald-50 ring-1 ring-inset ring-emerald-200/70',
    iconClass: 'text-emerald-600',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    buttonClass: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/20',
    progressClass: 'bg-emerald-500'
  },
  new_comment: {
    label: 'New Reply',
    Icon: MessageSquare,
    accentColor: '#0284c7',
    iconContainerClass: 'bg-sky-50 ring-1 ring-inset ring-sky-200/70',
    iconClass: 'text-sky-600',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200/80',
    buttonClass: 'bg-sky-600 hover:bg-sky-700 text-white shadow-sm shadow-sky-600/20',
    progressClass: 'bg-sky-500'
  }
};

const DEFAULT_META: NotificationTypeMeta = {
  label: 'Notification',
  Icon: Bell,
  accentColor: '#2563eb',
  iconContainerClass: 'bg-slate-100 ring-1 ring-inset ring-slate-200/80',
  iconClass: 'text-slate-600',
  badgeClass: 'bg-slate-100 text-slate-700 border-slate-200/80',
  buttonClass: 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-600/20',
  progressClass: 'bg-blue-500'
};

export function getNotificationMeta(type?: string | null): NotificationTypeMeta {
  if (!type) return DEFAULT_META;
  return (
    NOTIFICATION_TYPE_META[type] || {
      ...DEFAULT_META,
      label: type.replace(/_/g, ' ').replace(/\b\w/g, char => char.toUpperCase())
    }
  );
}

interface NotificationIconBadgeProps {
  type?: string | null;
  size?: 'sm' | 'md' | 'lg';
}

export const NotificationIconBadge: React.FC<NotificationIconBadgeProps> = ({ type, size = 'md' }) => {
  const { Icon, iconContainerClass, iconClass } = getNotificationMeta(type);
  const sizeClasses =
    size === 'sm'
      ? { box: 'h-8 w-8 rounded-lg', icon: 'h-4 w-4' }
      : size === 'lg'
        ? { box: 'h-11 w-11 rounded-xl', icon: 'h-5 w-5' }
        : { box: 'h-10 w-10 rounded-xl', icon: 'h-[18px] w-[18px]' };

  return (
    <span className={`${sizeClasses.box} ${iconContainerClass} flex items-center justify-center shrink-0`}>
      <Icon className={`${sizeClasses.icon} ${iconClass}`} strokeWidth={2} />
    </span>
  );
};

const QUOTE_DATE_PREFIX =
  '(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun|\\d{1,2}[\\/.-]\\d{1,2}[\\/.-]\\d{2,4}|\\d{4}[\\/.-]\\d{1,2}[\\/.-]\\d{1,2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?\\s+\\d{1,2}|\\d{1,2}\\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?)';

const QUOTE_CUT_PATTERNS: RegExp[] = [
  new RegExp(`(?:^|[\\s\\n\\r])On\\s+${QUOTE_DATE_PREFIX}[\\s\\S]{0,260}?\\bwrote:\\s*(?:[\\s\\S]*)?$`, 'i'),
  /(?:^|[\s\n\r])-{2,}\s*(?:Original Message|Forwarded message)\s*-{2,}[\s\S]*$/i,
  /(?:^|\n)\s*_{6,}[\s\S]*$/,
  /(?:^|\n)\s*From:\s+[\s\S]{3,180}?(?:Sent|Date):\s+[\s\S]*$/i,
  /(?:^|[\s\n\r])From:\s+\S+@\S+[\s\S]{0,180}?(?:Sent|Date):\s+[\s\S]*$/i
];

/**
 * Cleans notification message text by removing leaked email quote headers
 * (e.g. "On Tue, Dec 22, 2026 at 3:16 PM Name wrote:") so sender names and
 * inline timestamps do not appear duplicated in notification previews.
 */
export function formatNotificationMessage(message?: string | null): string {
  if (!message) return '';

  const normalized = String(message)
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/<div[^>]*class=["'][^"']*(?:gmail_quote|gmail_extra|gmail_attr|yahoo_quoted)[^"']*["'][\s\S]*$/i, ' ')
    .replace(/<blockquote[^>]*>[\s\S]*?<\/blockquote>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|tr)>/gi, '\n')
    // Match real HTML tags only so email angle-brackets like <user@domain.com> remain intact for quote stripping
    .replace(/<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s+[^>]*)?\/?>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");

  const lines = normalized.split('\n');
  const kept: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (
      /^-{2,}\s*(?:original message|forwarded message)\s*-{2,}$/i.test(trimmed) ||
      /^_{6,}$/.test(trimmed) ||
      /^from:\s+.+@.+$/i.test(trimmed) ||
      /^>/.test(trimmed)
    ) {
      break;
    }
    kept.push(line);
  }

  let result = kept.join('\n').trim();
  for (const pattern of QUOTE_CUT_PATTERNS) {
    const match = pattern.exec(result);
    if (match) {
      result = result.slice(0, match.index).trim();
    }
  }

  result = result
    .replace(new RegExp(`(?:^|[\\s\\n])On\\s+${QUOTE_DATE_PREFIX}[^\\n]{0,200}$`, 'i'), frag =>
      /\bwrote:\s*$/i.test(frag) ||
      /<[^>\s]+@[^>\s]+>/.test(frag) ||
      (/\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/i.test(frag) &&
        /\b\d{1,2}:\d{2}\s*(?:AM|PM)\b/i.test(frag) &&
        /(?:\.{3}|…)\s*$/.test(frag))
        ? ''
        : frag
    )
    .trim();

  return result.replace(/\s+/g, ' ').trim();
}

export function formatNotificationFullDateTime(date: Date | string): string {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return 'Just now';

  return parsed.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

/**
 * Formats notification timestamps according to recency:
 * - Under 1 min: "Just now"
 * - Under 1 hour: "Xm ago"
 * - Earlier today: "Today, 3:16 PM"
 * - Yesterday: "Yesterday, 4:10 PM"
 * - Older: full date and time (e.g. "Dec 20, 2026, 3:16 PM")
 */
export function formatNotificationTimeAgo(
  date: Date | string,
  _allowFullDate = true,
  nowMs: number = Date.now()
): string {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return 'Just now';

  const now = new Date(nowMs);
  const diffMs = now.getTime() - parsed.getTime();
  if (diffMs < 60_000) return 'Just now';

  const diffMinutes = Math.floor(diffMs / 60_000);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const timeStr = parsed.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit'
  });

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime();
  const startOfParsed = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()).getTime();

  if (startOfParsed === startOfToday) {
    return `Today, ${timeStr}`;
  }
  if (startOfParsed === startOfYesterday) {
    return `Yesterday, ${timeStr}`;
  }

  return formatNotificationFullDateTime(parsed);
}

export const formatNotificationTime = formatNotificationTimeAgo;
