import { Button, Chip } from '@mui/joy';
import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  Calendar,
  Edit,
  Globe,
  Mail,
  MapPin,
  Phone,
  Plus,
  FileSignature as SignatureIcon
} from 'lucide-react';
import moment from 'moment';
import { useState } from 'react';
import { companiesFn } from 'services/Companies';
import { Company } from 'types/Companies';
import ManageCompany from './ManageCompany';
import { sanitizeHtml } from 'utils/sanitizeHtml';

const isCompanyActive = (val: boolean | string | undefined) =>
  val === true || val === 'Y' || val === 'true';

const hasSignatureHtml = (sig?: string | null) =>
  Boolean((sig || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, ' ').trim() || /<img\s/i.test(sig || ''));

const CompanyManagement = () => {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Company | null>(null);

  const { data: companiesData, isLoading } = useQuery({
    queryKey: ['companies'],
    queryFn: () => companiesFn({ page: 1, limit: 10 })
  });

  const companies: Company[] = companiesData?.data || [];
  const company: Company | null = companies[0] || null;
  const active = isCompanyActive(company?.is_active);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Company</h1>
          <p className="text-sm text-slate-500">Default organization profile, contact details, and email signature</p>
        </div>

        {!isLoading && (
          company ? (
            <Button
              onClick={() => {
                setSelected(company);
                setOpen(true);
              }}
              startDecorator={<Edit size={16} />}
              size="md"
            >
              Edit Company
            </Button>
          ) : (
            <Button
              onClick={() => {
                setSelected(null);
                setOpen(true);
              }}
              startDecorator={<Plus size={16} />}
              size="md"
            >
              Add Company
            </Button>
          )
        )}
      </div>

      {/* Loading Skeleton */}
      {isLoading ? (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
            <div className="h-5 w-44 rounded skeleton-shimmer" />
            <div className="h-4 w-72 rounded skeleton-shimmer-soft" />
            <div className="h-4 w-56 rounded skeleton-shimmer-soft" />
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
            <div className="h-5 w-36 rounded skeleton-shimmer" />
            <div className="h-36 w-full rounded-lg skeleton-shimmer-soft" />
          </div>
        </div>
      ) : !company ? (
        /* Empty State when no company exists */
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-10 text-center space-y-3">
          <div className="mx-auto h-12 w-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Building2 className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">No Company Configured</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Add your organization profile to display default company details and include your company email signature in customer notifications.
          </p>
          <div className="pt-2">
            <Button
              onClick={() => {
                setSelected(null);
                setOpen(true);
              }}
              startDecorator={<Plus size={16} />}
              size="md"
            >
              Add Company
            </Button>
          </div>
        </div>
      ) : (
        /* Single / Default Company Detail View */
        <div className="space-y-4">
          {/* Hero Summary Card */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="h-14 w-14 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
                  <Building2 className="h-7 w-7" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                      {company.company_name}
                    </h2>
                    <Chip size="sm" variant="soft" color={active ? 'success' : 'danger'}>
                      {active ? 'Active' : 'Inactive'}
                    </Chip>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-slate-500 mt-1">
                    {company.domain && (
                      <span className="inline-flex items-center gap-1.5">
                        <Globe className="h-3.5 w-3.5 text-slate-400" />
                        {company.domain}
                      </span>
                    )}
                    {company.contact_email && (
                      <span className="inline-flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5 text-slate-400" />
                        {company.contact_email}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Details & Metadata Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Organization Details */}
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Company Details
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                    Company Name
                  </span>
                  <span className="font-semibold text-slate-900 mt-0.5 block">
                    {company.company_name || '—'}
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                    Domain
                  </span>
                  <span className="font-medium text-slate-800 mt-0.5 inline-flex items-center gap-1.5 break-all">
                    <Globe className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    {company.domain || '—'}
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                    Contact Email
                  </span>
                  <span className="font-medium text-slate-800 mt-0.5 inline-flex items-center gap-1.5 break-all">
                    <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    {company.contact_email || '—'}
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                    Contact Phone
                  </span>
                  <span className="font-medium text-slate-800 mt-0.5 inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    {company.contact_phone || '—'}
                  </span>
                </div>

                <div className="sm:col-span-2 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                    Address
                  </span>
                  <span className="font-medium text-slate-800 mt-0.5 inline-flex items-start gap-1.5 whitespace-pre-wrap">
                    <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span>{company.address || '—'}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Status & Email Signature */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Record Information
                </h3>
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500">Status</span>
                    <Chip size="sm" variant="soft" color={active ? 'success' : 'danger'}>
                      {active ? 'Active' : 'Inactive'}
                    </Chip>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500 inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      Created At
                    </span>
                    <span className="font-medium text-slate-800">
                      {company.created_at ? moment(company.created_at).format('DD MMM YYYY, hh:mm A') : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500 inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      Last Updated
                    </span>
                    <span className="font-medium text-slate-800">
                      {company.updated_at ? moment(company.updated_at).format('DD MMM YYYY, hh:mm A') : '—'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5">
                    <SignatureIcon className="h-3.5 w-3.5 text-slate-400" />
                    Company Email Signature
                  </h3>
                </div>
                {hasSignatureHtml(company.signature) ? (
                  <div
                    className="prose prose-sm max-w-none p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-700 overflow-x-auto"
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(company.signature) }}
                  />
                ) : (
                  <div className="p-4 rounded-lg bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-400 text-center">
                    No company email signature configured yet. Click Edit Company to add one.
                  </div>
                )}
                <p className="text-[11px] text-slate-400">
                  Included automatically in ticket auto-reply and feedback emails.
                </p>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5">
                    <SignatureIcon className="h-3.5 w-3.5 text-slate-400" />
                    Company Email Footer
                  </h3>
                </div>
                {hasSignatureHtml(company.footer) ? (
                  <div
                    className="prose prose-sm max-w-none p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-700 overflow-x-auto"
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(company.footer) }}
                  />
                ) : (
                  <div className="p-4 rounded-lg bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-400 text-center">
                    No company email footer configured yet. Click Edit Company to add one.
                  </div>
                )}
                <p className="text-[11px] text-slate-400">
                  Always included by default at the bottom of customer emails and public ticket comment replies.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      <ManageCompany open={open} setOpen={setOpen} selected={selected} setSelected={setSelected} />
    </div>
  );
};

export default CompanyManagement;
