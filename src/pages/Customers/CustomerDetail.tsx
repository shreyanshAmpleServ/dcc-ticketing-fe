import { Avatar, Chip } from '@mui/joy';
import { useQuery } from '@tanstack/react-query';
import TicketReportPanel, { TicketReportPayload } from 'components/TicketReportPanel';
import { useAuth } from 'context/AuthContext';
import { format } from 'date-fns';
import {
  ArrowLeft,
  BarChart3,
  Briefcase,
  Building2,
  Edit,
  FileCheck2,
  Mail,
  Phone,
  Server,
  ShieldCheck,
  User as UserIcon
} from 'lucide-react';
import React, { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { customerReportFn } from 'services/Customers';
import { isAdminUser } from 'utils/isAdminUser';
import ManageCustomers from './ManageCustomers';

const CustomerDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user: authUser } = useAuth();
  const isAdmin = isAdminUser(authUser);

  const initialTab = searchParams.get('tab') === 'report' ? 'report' : 'details';
  const [activeTab, setActiveTab] = useState<'details' | 'report'>(initialTab);
  const [selectedYear, setSelectedYear] = useState<string>(String(new Date().getFullYear()));
  const [editOpen, setEditOpen] = useState(false);

  const customerId = Number(id);

  const { data: reportRes, isLoading } = useQuery({
    queryKey: ['customer-report', customerId, selectedYear],
    queryFn: () => customerReportFn(customerId, { year: selectedYear }),
    enabled: Number.isFinite(customerId) && customerId > 0
  });

  const reportData:
    | (TicketReportPayload & {
        customer?: any;
        total_ticket_limit?: number | null;
        support_level_counts?: Record<string, number>;
      })
    | undefined =
    reportRes?.data;
  const customer = reportData?.customer;
  const fullName = customer
    ? `${customer.first_name || ''} ${customer.last_name || ''}`.trim()
    : 'Customer';

  const switchTab = (tab: 'details' | 'report') => {
    setActiveTab(tab);
    setSearchParams(tab === 'report' ? { tab: 'report' } : {});
  };

  if (isLoading && !customer) {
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

  if (!customer) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-3">
        <p className="text-sm text-slate-600">Customer not found.</p>
        <button
          type="button"
          onClick={() => navigate('/customers')}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
        >
          Back to Customers
        </button>
      </div>
    );
  }

  const limit = customer?.total_ticket_limit;
  const hasLimit = limit !== null && limit !== undefined && String(limit) !== '';
  const thisYearTickets = reportData?.summary?.this_year_tickets ?? 0;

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

            <Avatar size="lg" sx={{ '--Avatar-size': '52px' }}>
              {customer.first_name?.[0]?.toUpperCase() || 'C'}
            </Avatar>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 capitalize truncate">
                  {fullName || 'Unnamed Customer'}
                </h1>
                <Chip size="sm" variant="soft" color={customer.is_active ? 'success' : 'danger'}>
                  {customer.is_active ? 'Active' : 'Inactive'}
                </Chip>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 mt-1">
                {customer.email && (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5 text-slate-400" />
                    {customer.email}
                  </span>
                )}
                {customer.companies?.company_name && (
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5 text-slate-400" />
                    {customer.companies.company_name}
                  </span>
                )}
                {customer.job_title && (
                  <span className="inline-flex items-center gap-1">
                    <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                    {customer.job_title}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs font-semibold text-indigo-700">
              This Year ({reportData?.current_year}): {thisYearTickets}
              {hasLimit ? ` / ${limit}` : ''}
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-700">
              Total Tickets: {reportData?.summary?.total_tickets ?? 0}
            </div>
            {reportData?.support_level_counts && (
              <>
                <div className="px-2.5 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-xs font-semibold text-sky-700">
                  L1: {reportData.support_level_counts.L1 ?? 0}
                </div>
                <div className="px-2.5 py-1.5 rounded-lg bg-purple-50 border border-purple-200 text-xs font-semibold text-purple-700">
                  L2: {reportData.support_level_counts.L2 ?? 0}
                </div>
                <div className="px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-700">
                  Request: {(reportData.support_level_counts.CR ?? 0) + (reportData.support_level_counts.REQUEST ?? 0)}
                </div>
                {(reportData.support_level_counts.L3 ?? 0) > 0 && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-teal-50 border border-teal-200 text-xs font-semibold text-teal-700">
                    L3: {reportData.support_level_counts.L3}
                  </div>
                )}
              </>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
              >
                <Edit className="h-3.5 w-3.5" />
                Edit Customer
              </button>
            )}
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
            <span>Customer Details</span>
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
          {/* Contact & Organization */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-2">
              <UserIcon className="h-4 w-4 text-blue-600" />
              Contact &amp; Organization
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Full Name</span>
                <span className="font-semibold text-slate-900 capitalize">{fullName || '—'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Email</span>
                <span className="font-medium text-slate-800 break-all">{customer.email || '—'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Phone</span>
                <span className="font-medium text-slate-800 inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  {customer.phone || '—'}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Job Title</span>
                <span className="font-medium text-slate-800 capitalize">{customer.job_title || '—'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Company</span>
                <span className="font-semibold text-slate-900">
                  {customer.companies?.company_name || '—'}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Company Domain</span>
                <span className="font-medium text-slate-800">{customer.companies?.domain || '—'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Created At</span>
                <span className="font-medium text-slate-800">
                  {customer.created_at ? format(new Date(customer.created_at), 'MMM d, yyyy · hh:mm a') : '—'}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Updated At</span>
                <span className="font-medium text-slate-800">
                  {customer.updated_at ? format(new Date(customer.updated_at), 'MMM d, yyyy · hh:mm a') : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Support & Server Defaults */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-2">
              <Server className="h-4 w-4 text-indigo-600" />
              Default Support &amp; Server Properties
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                  Default Support Type
                </span>
                <span className="font-semibold text-slate-900">
                  {customer.customer_support_type?.category_name || '—'}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                  Server Hosted On
                </span>
                <span className="font-semibold text-slate-900">{customer.server_hosted_on || '—'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                  Total Ticket Limit
                </span>
                <span className="font-semibold text-slate-900">
                  {hasLimit ? `${limit} tickets (${thisYearTickets} this year)` : 'Unlimited'}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                  Signed Waiver Form
                </span>
                <span className="font-medium text-slate-800 inline-flex items-center gap-1">
                  <FileCheck2 className="h-3.5 w-3.5 text-slate-400" />
                  {customer.signed_waiver_form || '—'}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                  L1 Support Applicable
                </span>
                <span className="font-medium text-slate-800 inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
                  {customer.l1_support_applicable === 'true'
                    ? 'Yes'
                    : customer.l1_support_applicable === 'false'
                      ? 'No'
                      : '—'}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                  L1 Support Hours
                </span>
                <span className="font-medium text-slate-800">
                  {customer.l1_support_used_hours || 0} / {customer.l1_support_hours || 0} hrs
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                Default Server Details
              </span>
              <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-wrap break-words">
                {customer.server_details || 'No server details configured.'}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <TicketReportPanel
          report={reportData}
          isLoading={isLoading}
          selectedYear={selectedYear}
          onYearChange={setSelectedYear}
          entityType="customer"
          extraCard={{
            label: 'Ticket Limit',
            value: hasLimit ? `${thisYearTickets} / ${limit}` : `${thisYearTickets} / ∞`,
            subtext: hasLimit ? `This year (${reportData?.current_year}) vs limit` : 'No ticket limit configured'
          }}
        />
      )}

      {isAdmin && (
        <ManageCustomers
          open={editOpen}
          setOpen={setEditOpen}
          selected={customer}
          setSelected={() => {}}
        />
      )}
    </div>
  );
};

export default CustomerDetail;
