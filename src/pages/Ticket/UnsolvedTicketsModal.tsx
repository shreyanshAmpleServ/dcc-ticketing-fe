import { Chip } from '@mui/joy';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  RefreshCw,
  Search,
  ShieldAlert,
  UserCheck,
  Users,
  X
} from 'lucide-react';
import moment from 'moment';
import Loader from 'components/Loader';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { unsolvedTicketsByUserFn, UnsolvedUserGroup } from 'services/Ticket';
import { formatTableTicketStatus, getZendeskStatusBadgeClass } from 'utils/formatTicketStatus';

interface UnsolvedTicketsModalProps {
  open: boolean;
  onClose: () => void;
}

const getInitials = (name: string) => {
  const parts = (name || 'U').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export default function UnsolvedTicketsModal({ open, onClose }: UnsolvedTicketsModalProps) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [expandedUserIds, setExpandedUserIds] = useState<Record<number, boolean>>({});

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['ticket-unsolved-by-user'],
    queryFn: unsolvedTicketsByUserFn,
    enabled: open
  });

  const summary = data?.data?.summary;
  const groups: UnsolvedUserGroup[] = data?.data?.groups || [];

  useEffect(() => {
    if (!open || groups.length === 0) return;
    setExpandedUserIds(prev => {
      if (Object.keys(prev).length > 0) return prev;
      return { [groups[0].user.id]: true };
    });
  }, [open, groups]);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return groups;

    return groups
      .map(group => {
        const userMatches =
          group.user.name.toLowerCase().includes(q) ||
          group.user.email.toLowerCase().includes(q) ||
          group.user.role.toLowerCase().includes(q);

        if (userMatches) return group;

        const matchingTickets = group.tickets.filter(
          t =>
            t.ticket_number.toLowerCase().includes(q) ||
            (t.subject || '').toLowerCase().includes(q) ||
            (t.customer_name || '').toLowerCase().includes(q) ||
            (t.customer_email || '').toLowerCase().includes(q) ||
            (t.status || '').toLowerCase().includes(q) ||
            formatTableTicketStatus(t.status).toLowerCase().includes(q)
        );

        if (matchingTickets.length === 0) return null;
        return {
          ...group,
          tickets: matchingTickets
        };
      })
      .filter(Boolean) as UnsolvedUserGroup[];
  }, [groups, search]);

  if (!open) return null;

  const toggleGroup = (userId: number) => {
    setExpandedUserIds(prev => ({
      ...prev,
      [userId]: !prev[userId]
    }));
  };

  const expandAll = () => {
    const next: Record<number, boolean> = {};
    filteredGroups.forEach(g => {
      next[g.user.id] = true;
    });
    setExpandedUserIds(next);
  };

  const collapseAll = () => {
    setExpandedUserIds({});
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center sm:p-4">
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <div className="relative z-10 w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-5xl bg-white sm:rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-white flex items-start sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                Unsolved Tickets (User-Wise)
              </h2>
              {summary && (
                <Chip size="sm" variant="soft" color="warning">
                  {summary.totalUnsolved} Unsolved
                </Chip>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Grouped by assigned user. Unassigned tickets are routed to Support Head.
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              title="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        {summary && (
          <div className="px-4 sm:px-6 py-3 bg-slate-50/80 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-2.5 sm:p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-medium text-slate-500 block">Total Unsolved</span>
                <span className="text-base sm:text-lg font-bold text-slate-900">
                  {summary.totalUnsolved}
                </span>
              </div>
              <AlertCircle className="h-5 w-5 text-amber-500 shrink-0" />
            </div>

            <div className="p-2.5 sm:p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-medium text-slate-500 block">Assigned</span>
                <span className="text-base sm:text-lg font-bold text-blue-700">
                  {summary.assignedCount}
                </span>
              </div>
              <UserCheck className="h-5 w-5 text-blue-500 shrink-0" />
            </div>

            <div className="p-2.5 sm:p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-medium text-slate-500 block">
                  Unassigned → Head
                </span>
                <span className="text-base sm:text-lg font-bold text-indigo-700">
                  {summary.unassignedToHeadCount}
                </span>
              </div>
              <Users className="h-5 w-5 text-indigo-500 shrink-0" />
            </div>

            <div className="p-2.5 sm:p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-medium text-slate-500 block">SLA Breached</span>
                <span className="text-base sm:text-lg font-bold text-red-600">
                  {summary.breachedCount}
                </span>
              </div>
              <ShieldAlert className="h-5 w-5 text-red-500 shrink-0" />
            </div>
          </div>
        )}

        {/* Search & Expand/Collapse Bar */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search user, ticket #, subject, or customer..."
              className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={expandAll}
              className="flex-1 sm:flex-none px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Expand All
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className="flex-1 sm:flex-none px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Collapse All
            </button>
          </div>
        </div>

        {/* User-wise Accordion List */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-3 bg-slate-50/50">
          {isLoading ? (
            <Loader variant="orbital" size="md" text="Loading unsolved tickets..." minHeight="py-14" />
          ) : filteredGroups.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-1.5">
              <p className="text-sm font-semibold text-slate-800">No unsolved tickets found</p>
              <p className="text-xs text-slate-500">
                {search ? 'Try clearing your search filter.' : 'All tickets are currently resolved or closed.'}
              </p>
            </div>
          ) : (
            filteredGroups.map(group => {
              const isExpanded = Boolean(expandedUserIds[group.user.id]) || Boolean(search.trim());
              return (
                <div
                  key={group.user.id}
                  className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden"
                >
                  {/* Group Header */}
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.user.id)}
                    className="w-full px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-left hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-slate-400 shrink-0">
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </span>
                      <div
                        className={`h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                          group.user.isSupportHead
                            ? 'bg-indigo-600 text-white'
                            : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {getInitials(group.user.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-slate-900 truncate">
                            {group.user.name}
                          </span>
                          <Chip
                            size="sm"
                            variant="soft"
                            color={group.user.isSupportHead ? 'primary' : 'neutral'}
                          >
                            {group.user.role}
                          </Chip>
                          {group.unassignedCount > 0 && (
                            <Chip size="sm" variant="soft" color="warning">
                              +{group.unassignedCount} Unassigned
                            </Chip>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {[group.user.email, group.user.department].filter(Boolean).join(' · ') ||
                            'Support Queue'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap pl-7 sm:pl-0 shrink-0">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-800">
                        {group.tickets.length} Total
                      </span>
                      {(group.newCount || 0) > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 border border-amber-300">
                          {group.newCount} New
                        </span>
                      )}
                      {group.openCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 text-red-700 border border-red-200">
                          {group.openCount} Open
                        </span>
                      )}
                      {group.inProgressCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-700 text-white">
                          {group.inProgressCount} In Progress
                        </span>
                      )}
                      {group.breachedCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700">
                          {group.breachedCount} Breached
                        </span>
                      )}
                    </div>
                  </button>

                  {/* Group Body */}
                  {isExpanded && (
                    <div className="border-t border-slate-200">
                      {/* Desktop Table View */}
                      <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[11px] border-b border-slate-200">
                              <th className="py-2 px-4 font-semibold">Status</th>
                              <th className="py-2 px-3 font-semibold">Ticket #</th>
                              <th className="py-2 px-3 font-semibold">Subject</th>
                              <th className="py-2 px-3 font-semibold">Customer</th>
                              <th className="py-2 px-3 font-semibold">Priority</th>
                              <th className="py-2 px-3 font-semibold">SLA</th>
                              <th className="py-2 px-3 font-semibold">Requested At</th>
                              <th className="py-2 px-4 font-semibold">Updated At</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {group.tickets.map(t => (
                              <tr
                                key={t.id}
                                onClick={() => {
                                  onClose();
                                  navigate(`/tickets/${t.id}`);
                                }}
                                className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                              >
                                <td className="py-2.5 px-4 whitespace-nowrap">
                                  <span
                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium ${getZendeskStatusBadgeClass(
                                      t.status,
                                      { isTable: true }
                                    )}`}
                                  >
                                    {formatTableTicketStatus(t.status)}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 font-mono font-semibold text-blue-700 whitespace-nowrap">
                                  <span className="inline-flex items-center gap-1">
                                    #{t.ticket_number}
                                    <ExternalLink className="h-3 w-3 opacity-60" />
                                  </span>
                                  {t.is_unassigned && (
                                    <span className="block text-[10px] font-sans font-medium text-amber-700">
                                      Unassigned → Head
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-slate-900 font-medium max-w-[260px] truncate">
                                  {t.subject}
                                </td>
                                <td className="py-2.5 px-3 text-slate-600 max-w-[180px] truncate">
                                  {t.customer_name}
                                </td>
                                <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                                  {t.priority}
                                </td>
                                <td className="py-2.5 px-3 whitespace-nowrap">
                                  <Chip
                                    size="sm"
                                    variant="soft"
                                    color={t.sla_status === 'Breached' ? 'danger' : 'success'}
                                  >
                                    {t.sla_status}
                                  </Chip>
                                </td>
                                <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                                  {t.created_at ? moment(t.created_at).format('DD MMM, hh:mm A') : '—'}
                                </td>
                                <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                                  {t.updated_at ? moment(t.updated_at).format('DD MMM, hh:mm A') : '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Phone / Mobile Card View */}
                      <div className="md:hidden divide-y divide-slate-100">
                        {group.tickets.map(t => (
                          <div
                            key={t.id}
                            onClick={() => {
                              onClose();
                              navigate(`/tickets/${t.id}`);
                            }}
                            className="p-3.5 hover:bg-blue-50/40 active:bg-blue-50 cursor-pointer space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0 flex-wrap">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${getZendeskStatusBadgeClass(
                                    t.status,
                                    { isTable: true }
                                  )}`}
                                >
                                  {formatTableTicketStatus(t.status)}
                                </span>
                                <span className="font-mono text-xs font-bold text-blue-700">
                                  #{t.ticket_number}
                                </span>
                                {t.is_unassigned && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-semibold">
                                    Unassigned → Head
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-400 shrink-0 text-right leading-tight">
                                <div>Req: {t.created_at ? moment(t.created_at).format('DD MMM, hh:mm A') : '—'}</div>
                                <div>Upd: {t.updated_at ? moment(t.updated_at).format('DD MMM, hh:mm A') : '—'}</div>
                              </div>
                            </div>

                            <p className="text-xs font-semibold text-slate-900 line-clamp-2">
                              {t.subject}
                            </p>

                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-[11px] text-slate-500 truncate max-w-[170px]">
                                {t.customer_name}
                              </span>
                              <div className="flex items-center gap-1 flex-wrap">
                                <Chip
                                  size="sm"
                                  variant="soft"
                                  color={t.sla_status === 'Breached' ? 'danger' : 'neutral'}
                                >
                                  {t.sla_status}
                                </Chip>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
