import { Avatar, Chip } from '@mui/joy';
import { useQuery } from '@tanstack/react-query';
import TicketReportPanel, { TicketReportPayload } from 'components/TicketReportPanel';
import { format } from 'date-fns';
import {
  ArrowLeft,
  BarChart3,
  Building,
  Calendar,
  Mail,
  MessageSquare,
  Phone,
  Shield,
  User as UserIcon
} from 'lucide-react';
import React, { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { userReportFn } from 'services/users';
import { sanitizeHtml } from 'utils/sanitizeHtml';

const UserDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('tab') === 'report' ? 'report' : 'details';
  const [activeTab, setActiveTab] = useState<'details' | 'report'>(initialTab);
  const [selectedYear, setSelectedYear] = useState<string>(String(new Date().getFullYear()));

  const userId = Number(id);

  const { data: reportRes, isLoading } = useQuery({
    queryKey: ['user-report', userId, selectedYear],
    queryFn: () => userReportFn(userId, { year: selectedYear }),
    enabled: Number.isFinite(userId) && userId > 0
  });

  const reportData: (TicketReportPayload & { user?: any; total_comments?: number }) | undefined =
    reportRes?.data;
  const user = reportData?.user;
  const fullName = user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() : 'User';

  const switchTab = (tab: 'details' | 'report') => {
    setActiveTab(tab);
    setSearchParams(tab === 'report' ? { tab: 'report' } : {});
  };

  if (isLoading && !user) {
    return (
      <div className="p-4 space-y-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="h-5 w-44 rounded skeleton-shimmer" />
          <div className="h-4 w-64 rounded skeleton-shimmer-soft" />
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="h-5 w-36 rounded skeleton-shimmer" />
          <div className="h-52 w-full rounded-lg skeleton-shimmer-soft" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-3">
        <p className="text-sm text-slate-600">User not found.</p>
        <button
          type="button"
          onClick={() => navigate('/users')}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
        >
          Back to Users
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0 mt-0.5"
              title="Back"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <Avatar src={user.avatar} size="lg" sx={{ '--Avatar-size': '52px' }}>
              {!user.avatar && (user.first_name?.[0]?.toUpperCase() || 'U')}
            </Avatar>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 capitalize truncate">
                  {fullName || user.username}
                </h1>
                <Chip size="sm" variant="soft" color="primary">
                  {user.user_role?.name || 'User'}
                </Chip>
                <Chip size="sm" variant="soft" color={user.is_active ? 'success' : 'danger'}>
                  {user.is_active ? 'Active' : 'Inactive'}
                </Chip>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 mt-1">
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  {user.email}
                </span>
                {user.user_department?.department_name && (
                  <span className="inline-flex items-center gap-1">
                    <Building className="h-3.5 w-3.5 text-slate-400" />
                    {user.user_department.department_name}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs font-semibold text-indigo-700">
              This Year ({reportData?.current_year}): {reportData?.summary?.this_year_tickets ?? 0}
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-700">
              Assigned Tickets: {reportData?.summary?.total_tickets ?? 0}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
          <button
            type="button"
            onClick={() => switchTab('details')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'details'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <UserIcon className="h-4 w-4" />
            <span>User Details</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('report')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'report'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            <span>Ticket Report &amp; Graphs</span>
          </button>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'details' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Profile & Account Details */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-2">
              <UserIcon className="h-4 w-4 text-blue-600" />
              Profile &amp; Role Information
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Full Name</span>
                <span className="font-semibold text-slate-900 capitalize">{fullName || '—'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Username</span>
                <span className="font-medium text-slate-800">{user.username || '—'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Email</span>
                <span className="font-medium text-slate-800 break-all">{user.email || '—'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Phone</span>
                <span className="font-medium text-slate-800 inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  {user.phone || '—'}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Role</span>
                <span className="font-semibold text-slate-900 inline-flex items-center gap-1">
                  <Shield className="h-3.5 w-3.5 text-slate-400" />
                  {user.user_role?.name || '—'}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Department</span>
                <span className="font-semibold text-slate-900">
                  {user.user_department?.department_name || '—'}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Manager</span>
                <span className="font-medium text-slate-800">
                  {user.manager
                    ? `${user.manager.first_name || ''} ${user.manager.last_name || ''}`.trim()
                    : '—'}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Last Login</span>
                <span className="font-medium text-slate-800 inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  {user.last_login_at ? format(new Date(user.last_login_at), 'MMM d, yyyy · hh:mm a') : 'Never'}
                </span>
              </div>
            </div>
          </div>

          {/* Activity & Email Signature */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-indigo-600" />
              Activity &amp; Email Signature
            </h2>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-lg bg-blue-50/60 border border-blue-100">
                <span className="text-[11px] uppercase tracking-wider text-blue-600 block">
                  Assigned Tickets
                </span>
                <span className="text-xl font-bold text-blue-800">
                  {reportData?.summary?.total_tickets ?? 0}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-indigo-50/60 border border-indigo-100">
                <span className="text-[11px] uppercase tracking-wider text-indigo-600 block">
                  Replies / Comments
                </span>
                <span className="text-xl font-bold text-indigo-800">
                  {reportData?.total_comments ?? 0}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-2">
                Configured Email Signature
              </span>
              {user.signature &&
              (user.signature.replace(/<[^>]*>/g, '').trim() || /<img\s/i.test(user.signature)) ? (
                <div
                  className="prose prose-sm max-w-none text-xs text-slate-700"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(user.signature) }}
                />
              ) : (
                <p className="text-xs text-slate-400 italic">No email signature configured.</p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <TicketReportPanel
          report={reportData}
          isLoading={isLoading}
          selectedYear={selectedYear}
          onYearChange={setSelectedYear}
          entityType="user"
          extraCard={{
            label: 'Replies / Comments',
            value: reportData?.total_comments ?? 0,
            subtext: 'Total ticket comments posted'
          }}
        />
      )}
    </div>
  );
};

export default UserDetail;
