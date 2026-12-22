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

export function formatNotificationTimeAgo(date: Date | string, allowFullDate = false): string {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return 'Just now';

  const seconds = Math.floor((Date.now() - parsed.getTime()) / 1000);
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (allowFullDate && seconds >= 604800) {
    return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }
  return `${Math.floor(seconds / 86400)}d ago`;
}
