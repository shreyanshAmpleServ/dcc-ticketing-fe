/**
 * Formats a ticket status string for compact table display.
 * Maps "Waiting for ..." statuses to "Pending" in table views without mutating underlying ticket statuses.
 */
export const formatTableTicketStatus = (status?: string | null): string => {
  const normalized = (status || '').trim();
  if (!normalized) return '—';
  if (normalized.toLowerCase().startsWith('waiting for')) {
    return 'Pending';
  }
  return normalized;
};

/**
 * Returns true if a ticket status represents a pending/waiting state.
 */
export const isPendingOrWaitingStatus = (status?: string | null): boolean => {
  const normalized = (status || '').trim().toLowerCase();
  return normalized === 'pending' || normalized.startsWith('waiting');
};

/**
 * Returns Zendesk-style status badge classes (background, text, border):
 * - New: Amber / Orange
 * - Open / ReOpen: Red
 * - Pending / Waiting for Customer Response (or Waiting for ... in tables): Blue
 * - Waiting for Technical Team Response / On-Hold / In Progress: Dark Slate
 * - Resolved (Solved): Medium Gray
 * - Closed: Light Gray
 * - Merged: Purple
 */
export const getZendeskStatusBadgeClass = (
  status?: string | null,
  options?: { isTable?: boolean }
): string => {
  const raw = (status || '').trim().toLowerCase();
  const effective = options?.isTable && raw.startsWith('waiting for') ? 'pending' : raw;

  switch (effective) {
    case 'new':
      return 'bg-amber-100 text-amber-800 border border-amber-300';
    case 'spam':
      return 'bg-rose-600 text-white border border-rose-700';
    case 'open':
    case 'reopen':
    case 'reopened':
      return 'bg-red-100 text-red-700 border border-red-200';
    case 'pending':
    case 'waiting for customer response':
      return 'bg-blue-100 text-blue-700 border border-blue-200';
    case 'waiting for technical team response':
    case 'on-hold':
    case 'on hold':
    case 'hold':
    case 'in progress':
    case 'in-progress':
      return 'bg-slate-700 text-white border border-slate-700';
    case 'resolved':
    case 'solved':
      return 'bg-slate-200 text-slate-700 border border-slate-300';
    case 'closed':
      return 'bg-slate-100 text-slate-500 border border-slate-200';
    case 'merged':
      return 'bg-purple-100 text-purple-700 border border-purple-200';
    default:
      return 'bg-slate-100 text-slate-700 border border-slate-200';
  }
};
