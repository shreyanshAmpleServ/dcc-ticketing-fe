import { Button, Checkbox, Chip, LinearProgress } from '@mui/joy';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Download,
  Hash,
  Info,
  Mail,
  RefreshCw,
  Send,
  ShieldAlert
} from 'lucide-react';
import moment from 'moment';
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from 'context/AuthContext';
import {
  backfillZendeskTicketNumbersFn,
  importZendeskTicketsFn,
  sendZendeskContinuationEmailsFn,
  zendeskContinuationSummaryFn,
  zendeskImportStatusFn
} from 'services/Ticket';
import { isAdminUser } from 'utils/isAdminUser';

const ZENDESK_STATUS_OPTIONS = [
  { key: 'closed', label: 'Closed', hint: 'Permanently closed tickets (recommended to exclude)' },
  { key: 'solved', label: 'Solved', hint: 'Already resolved/solved tickets in Zendesk' },
  { key: 'pending', label: 'Pending', hint: 'Waiting for customer response' },
  { key: 'hold', label: 'Hold', hint: 'On-hold / internal waiting tickets' },
  { key: 'open', label: 'Open', hint: 'Active open tickets' },
  { key: 'new', label: 'New', hint: 'Unassigned new tickets' }
];

export default function ZendeskInitialImportSettings() {
  const { user: authUser } = useAuth();
  const isAdmin = isAdminUser(authUser);
  const queryClient = useQueryClient();

  const [createdFrom, setCreatedFrom] = useState<string>('');
  const [excludedStatuses, setExcludedStatuses] = useState<string[]>(['closed']);
  const [syncExistingNumbers, setSyncExistingNumbers] = useState(true);
  const [sendCustomerEmail, setSendCustomerEmail] = useState(false);
  const [emailIncludeHistory, setEmailIncludeHistory] = useState<'latest' | 'full'>('latest');
  const [customEmailMessage, setCustomEmailMessage] = useState('');
  const [confirmSendOpen, setConfirmSendOpen] = useState(false);
  const [polling, setPolling] = useState(false);
  const wasRunningRef = useRef(false);
  const wasEmailRunningRef = useRef(false);

  const { data: statusRes, isLoading: statusLoading } = useQuery({
    queryKey: ['zendesk-import-status'],
    queryFn: zendeskImportStatusFn,
    enabled: isAdmin,
    refetchInterval: query => {
      const d = query.state.data?.data;
      return polling || d?.isImporting || d?.isSendingEmails ? 2500 : false;
    }
  });

  const { data: summaryRes, refetch: refetchSummary } = useQuery({
    queryKey: ['zendesk-continuation-summary'],
    queryFn: zendeskContinuationSummaryFn,
    enabled: isAdmin
  });

  const importStatus = statusRes?.data;
  const emailJob = importStatus?.emailJob;
  const continuationSummary = summaryRes?.data;
  const isRunning = Boolean(importStatus?.isImporting);
  const isSendingEmails = Boolean(importStatus?.isSendingEmails || emailJob?.status === 'running');
  const isBusy = isRunning || isSendingEmails;

  useEffect(() => {
    if (!importStatus) return;

    if (importStatus.isImporting) {
      wasRunningRef.current = true;
      if (!polling) setPolling(true);
      if (importStatus.createdFrom) {
        setCreatedFrom(moment(importStatus.createdFrom).format('YYYY-MM-DDTHH:mm'));
      }
      if (Array.isArray(importStatus.excludedStatuses)) {
        setExcludedStatuses(importStatus.excludedStatuses);
      }
    } else if (wasRunningRef.current) {
      wasRunningRef.current = false;
      if (importStatus.status === 'completed') {
        toast.success(
          `Zendesk import completed: ${importStatus.imported} imported, ${importStatus.updatedExisting || 0} updated, ${importStatus.skipped} skipped`
        );
        queryClient.invalidateQueries({ queryKey: ['ticket'] });
        queryClient.invalidateQueries({ queryKey: ['zendesk-continuation-summary'] });
      } else if (importStatus.status === 'failed') {
        toast.error(importStatus.error || 'Zendesk import failed');
      }
    }

    if (importStatus.isSendingEmails || emailJob?.status === 'running') {
      wasEmailRunningRef.current = true;
      if (!polling) setPolling(true);
    } else if (wasEmailRunningRef.current) {
      wasEmailRunningRef.current = false;
      if (emailJob?.status === 'completed') {
        toast.success(
          `Continuation emails finished: ${emailJob.sent} sent, ${emailJob.skipped} skipped${emailJob.failed ? `, ${emailJob.failed} failed` : ''}`
        );
        queryClient.invalidateQueries({ queryKey: ['zendesk-continuation-summary'] });
      } else if (emailJob?.status === 'failed') {
        toast.error(emailJob.error || 'Continuation email sending failed');
      }
    }

    if (!importStatus.isImporting && !importStatus.isSendingEmails && emailJob?.status !== 'running' && polling) {
      setPolling(false);
    }
  }, [polling, importStatus, emailJob, queryClient]);

  const { mutate: startImport, isPending: isStarting } = useMutation({
    mutationFn: importZendeskTicketsFn,
    onSuccess: () => {
      setPolling(true);
      queryClient.invalidateQueries({ queryKey: ['zendesk-import-status'] });
    }
  });

  const { mutate: backfillNumbers, isPending: isBackfilling } = useMutation({
    mutationFn: backfillZendeskTicketNumbersFn,
    onSuccess: res => {
      const conflicts = res?.data?.conflicts?.length || 0;
      if (conflicts > 0) {
        toast(`${res?.data?.updated || 0} updated, ${conflicts} conflict(s) skipped`);
      }
      queryClient.invalidateQueries({ queryKey: ['ticket'] });
      queryClient.invalidateQueries({ queryKey: ['zendesk-continuation-summary'] });
    }
  });

  const { mutate: triggerContinuationEmails, isPending: isStartingEmails } = useMutation({
    mutationFn: sendZendeskContinuationEmailsFn,
    onSuccess: () => {
      setConfirmSendOpen(false);
      setPolling(true);
      queryClient.invalidateQueries({ queryKey: ['zendesk-import-status'] });
    }
  });

  if (!isAdmin) return null;

  const toggleExcludedStatus = (statusKey: string) => {
    setExcludedStatuses(prev =>
      prev.includes(statusKey) ? prev.filter(s => s !== statusKey) : [...prev, statusKey]
    );
  };

  const handleStartImport = () => {
    const isoFrom = createdFrom ? new Date(createdFrom).toISOString() : null;
    startImport({
      createdFrom: isoFrom,
      excludedStatuses,
      syncExistingNumbers,
      sendCustomerEmail,
      emailIncludeHistory,
      customEmailMessage: customEmailMessage.trim() || null
    });
  };

  const handleSendPendingEmails = () => {
    triggerContinuationEmails({
      includeHistory: emailIncludeHistory,
      customMessage: customEmailMessage.trim() || null
    });
  };

  const legacyCount = continuationSummary?.legacyNumberCount || 0;
  const eligibleCount = continuationSummary?.eligibleCount || 0;

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 lg:col-span-2 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Download className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-semibold text-gray-900">Zendesk Import</h2>
              <Chip size="sm" variant="soft" color="primary" startDecorator={<Hash className="h-3 w-3" />}>
                Ticket No: ZEN-&lt;Zendesk ID&gt;
              </Chip>
              {isRunning && (
                <Chip
                  size="sm"
                  variant="soft"
                  color="warning"
                  startDecorator={<RefreshCw className="h-3 w-3 animate-spin" />}
                >
                  Importing...
                </Chip>
              )}
              {isSendingEmails && (
                <Chip
                  size="sm"
                  variant="soft"
                  color="primary"
                  startDecorator={<Mail className="h-3 w-3 animate-pulse" />}
                >
                  Sending Emails...
                </Chip>
              )}
            </div>
            <p className="text-xs text-gray-500">
              Imports tickets with the exact Zendesk ticket number prefixed as <strong>ZEN-</strong>, full
              threaded replies, attachments, CCs, and optional customer continuation emails.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {legacyCount > 0 && (
            <Button
              variant="outlined"
              color="neutral"
              startDecorator={<Hash size={15} />}
              loading={isBackfilling}
              disabled={isBusy}
              onClick={() => backfillNumbers()}
            >
              Update {legacyCount} to ZEN-
            </Button>
          )}
          <Button
            startDecorator={<Download size={16} />}
            loading={isStarting || isRunning}
            disabled={isSendingEmails}
            onClick={handleStartImport}
          >
            {isRunning ? `Importing (${importStatus?.imported || 0})` : 'Start Zendesk Import'}
          </Button>
        </div>
      </div>

      {/* Active Import Progress Bar */}
      {isRunning && importStatus && (() => {
        const processed =
          (importStatus.imported || 0) +
          (importStatus.updatedExisting || 0) +
          (importStatus.skipped || 0) +
          (importStatus.failed || 0);
        const totalTarget =
          importStatus.totalExpected && importStatus.totalExpected > 0
            ? importStatus.totalExpected
            : importStatus.totalScanned || 0;
        const progressValue =
          totalTarget > 0 ? Math.min(100, Math.round((processed / totalTarget) * 100)) : undefined;

        return (
          <div className="p-4 rounded-lg bg-blue-50/70 border border-blue-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-blue-900 flex items-center gap-1.5">
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-blue-600" />
                Importing Zendesk tickets (ZEN- format)...
              </span>
              <span className="text-blue-800 font-medium">
                {totalTarget > 0
                  ? `${processed} / ${totalTarget} processed (${progressValue}%)`
                  : 'Scanning Zendesk tickets...'}
              </span>
            </div>
            <LinearProgress
              determinate={progressValue !== undefined}
              value={progressValue}
              color="primary"
              size="md"
              sx={{ borderRadius: '999px' }}
            />
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <span>
                Scanned: <strong className="text-slate-900">{importStatus.totalScanned || 0}</strong>
              </span>
              <span>
                Imported: <strong className="text-emerald-700">{importStatus.imported || 0}</strong>
              </span>
              {(importStatus.updatedExisting || 0) > 0 && (
                <span>
                  Updated to ZEN-:{' '}
                  <strong className="text-blue-700">{importStatus.updatedExisting}</strong>
                </span>
              )}
              <span>
                Skipped: <strong className="text-slate-800">{importStatus.skipped || 0}</strong>
              </span>
              <span>
                Comments: <strong className="text-slate-800">{importStatus.commentsImported || 0}</strong>
              </span>
              {(importStatus.emailsSent || 0) > 0 && (
                <span>
                  Emails Sent: <strong className="text-indigo-700">{importStatus.emailsSent}</strong>
                </span>
              )}
              {(importStatus.failed || 0) > 0 && (
                <span>
                  Failed: <strong className="text-red-600">{importStatus.failed}</strong>
                </span>
              )}
            </div>
          </div>
        );
      })()}

      {/* Active Continuation Email Progress Bar */}
      {isSendingEmails && emailJob && (() => {
        const done = (emailJob.sent || 0) + (emailJob.skipped || 0) + (emailJob.failed || 0);
        const total = emailJob.totalEligible || 0;
        const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : undefined;

        return (
          <div className="p-4 rounded-lg bg-indigo-50/70 border border-indigo-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-indigo-900 flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 animate-pulse text-indigo-600" />
                Sending continuation emails to customers...
              </span>
              <span className="text-indigo-800 font-medium">
                {total > 0 ? `${done} / ${total} processed (${pct}%)` : 'Preparing eligible tickets...'}
              </span>
            </div>
            <LinearProgress
              determinate={pct !== undefined}
              value={pct}
              color="primary"
              size="md"
              sx={{ borderRadius: '999px' }}
            />
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <span>
                Sent: <strong className="text-emerald-700">{emailJob.sent || 0}</strong>
              </span>
              <span>
                Skipped: <strong className="text-slate-800">{emailJob.skipped || 0}</strong>
              </span>
              {(emailJob.failed || 0) > 0 && (
                <span>
                  Failed: <strong className="text-red-600">{emailJob.failed}</strong>
                </span>
              )}
            </div>
          </div>
        );
      })()}

      {/* Failed Import Error Banner */}
      {!isRunning && importStatus?.status === 'failed' && importStatus?.error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-800">
          <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold block">Last import failed</span>
            <span>{importStatus.error}</span>
          </div>
        </div>
      )}

      {/* Info & Last Import Summary */}
      <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-2.5">
        <div className="flex items-start gap-2">
          <Info className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div>
              <span className="font-semibold text-slate-800">Ticket numbering &amp; safety:</span> Every
              imported Zendesk ticket is stored in the ticket table as{' '}
              <strong className="text-slate-900">ZEN-&lt;Zendesk ID&gt;</strong> (for example, Zendesk{' '}
              <code>#4821</code> becomes <code>ZEN-4821</code>). Original Zendesk email thread IDs are
              preserved so customer replies route straight back to the same ticket.
            </div>
            <div>
              <span className="font-semibold text-slate-800">Start point:</span>{' '}
              {createdFrom ? (
                <span>
                  Tickets created on or after{' '}
                  <strong className="text-slate-900">
                    {moment(createdFrom).format('DD MMM YYYY, hh:mm A')}
                  </strong>
                  .
                </span>
              ) : (
                <span>
                  All available Zendesk tickets matching your status filter (existing tickets are skipped
                  safely without creating duplicates).
                </span>
              )}
            </div>
          </div>
        </div>

        {!statusLoading && importStatus && importStatus.status !== 'idle' && (
          <div className="pt-2 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <div>
              <span className="text-[11px] text-slate-400 block">Last Run</span>
              <span className="font-semibold text-slate-800">
                {importStatus.startedAt
                  ? moment(importStatus.startedAt).format('DD MMM, hh:mm A')
                  : '—'}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Started From</span>
              <span className="font-semibold text-slate-800">
                {importStatus.createdFrom
                  ? moment(importStatus.createdFrom).format('DD MMM YYYY, hh:mm A')
                  : 'All Dates'}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Imported / Updated</span>
              <span className="font-semibold text-emerald-700">{importStatus.imported} imported</span>
              {(importStatus.updatedExisting || 0) > 0 && (
                <span className="text-blue-700 font-semibold"> / {importStatus.updatedExisting} ZEN-</span>
              )}
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Skipped / Failed</span>
              <span className="font-semibold text-slate-800">{importStatus.skipped} skipped</span>
              {importStatus.failed > 0 && (
                <span className="text-red-600 font-semibold"> / {importStatus.failed} failed</span>
              )}
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Comments / Files</span>
              <span className="font-semibold text-slate-800">
                {importStatus.commentsImported || 0} replies
              </span>
              {(importStatus.attachmentsUploaded || 0) > 0 && (
                <span className="text-slate-500"> / {importStatus.attachmentsUploaded} files</span>
              )}
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Emails Sent</span>
              <span className="font-semibold text-indigo-700">{importStatus.emailsSent || 0} sent</span>
              {(importStatus.emailsFailed || 0) > 0 && (
                <span className="text-red-600 font-semibold"> / {importStatus.emailsFailed} failed</span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Controls Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
        {/* Start Date & Time + Number Sync */}
        <div className="md:col-span-5 space-y-3">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="h-4 w-4 text-slate-500" />
                Import Tickets Created From
              </span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="datetime-local"
                value={createdFrom}
                disabled={isBusy}
                onChange={e => setCreatedFrom(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
              />
              {createdFrom && !isBusy && (
                <Button
                  size="sm"
                  variant="outlined"
                  color="neutral"
                  onClick={() => setCreatedFrom('')}
                >
                  Clear
                </Button>
              )}
            </div>
            <p className="text-xs text-gray-500">
              Leave blank to import from the beginning, or pick a date &amp; time for newer tickets only.
            </p>
          </div>

          <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-slate-50/60 cursor-pointer">
            <Checkbox
              checked={syncExistingNumbers}
              disabled={isBusy}
              onChange={e => setSyncExistingNumbers(e.target.checked)}
              sx={{ mt: 0.2 }}
            />
            <div className="min-w-0">
              <span className="text-xs font-semibold text-slate-900 block">
                Sync existing imported tickets to ZEN- format
              </span>
              <span className="text-[11px] text-slate-500 block">
                If a Zendesk ticket already exists with a numeric ticket no., update it to{' '}
                <code>ZEN-&lt;id&gt;</code>.
              </span>
            </div>
          </label>
        </div>

        {/* Excluded Statuses */}
        <div className="md:col-span-7 space-y-2">
          <label className="block text-sm font-medium text-gray-700">
            Statuses You Don&apos;t Want to Import
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {ZENDESK_STATUS_OPTIONS.map(opt => {
              const isExcluded = excludedStatuses.includes(opt.key);
              return (
                <label
                  key={opt.key}
                  className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                    isExcluded
                      ? 'bg-red-50/50 border-red-200 hover:border-red-300'
                      : 'bg-slate-50/60 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <Checkbox
                    checked={isExcluded}
                    disabled={isBusy}
                    onChange={() => toggleExcludedStatus(opt.key)}
                    color={isExcluded ? 'danger' : 'neutral'}
                    sx={{ mt: 0.2 }}
                  />
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-slate-900 block">
                      Exclude {opt.label}
                    </span>
                    <span className="text-[11px] text-slate-500 block">{opt.hint}</span>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      </div>

      {/* Customer Continuation Email Section */}
      <div className="rounded-lg border border-indigo-200 bg-indigo-50/30 p-4 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 mt-0.5">
              <Mail className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-gray-900">
                  Customer Continuation Email (Recommended: Send After Verifying Import)
                </h3>
                {continuationSummary?.customerEmailsDisabled && (
                  <Chip size="sm" variant="soft" color="danger" startDecorator={<ShieldAlert className="h-3 w-3" />}>
                    DISABLE_CUSTOMER_EMAILS=true
                  </Chip>
                )}
                {!continuationSummary?.customerEmailsDisabled &&
                  continuationSummary?.whitelistActive && (
                    <Chip size="sm" variant="soft" color="warning">
                      Whitelist Active ({continuationSummary.whitelistCount})
                    </Chip>
                  )}
              </div>
              <p className="text-xs text-slate-600">
                Sends <strong>one</strong> consolidated email per <strong>active</strong> ticket (never
                Resolved/Closed, never internal notes) with <code>[#ZEN-&lt;id&gt;]</code> and Zendesk{' '}
                <code>In-Reply-To</code> headers so the customer can simply reply to continue the thread.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => refetchSummary()}
            className="text-xs font-medium text-indigo-700 hover:text-indigo-900 inline-flex items-center gap-1"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh counts
          </button>
        </div>

        {/* Summary Counters */}
        {continuationSummary && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
            <div className="bg-white rounded-md border border-slate-200 px-3 py-2">
              <span className="text-[11px] text-slate-400 block">Zendesk Tickets</span>
              <strong className="text-slate-900">{continuationSummary.totalZendeskTickets}</strong>
            </div>
            <div className="bg-white rounded-md border border-slate-200 px-3 py-2">
              <span className="text-[11px] text-slate-400 block">Legacy (No ZEN-)</span>
              <strong className={legacyCount > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                {legacyCount}
              </strong>
            </div>
            <div className="bg-white rounded-md border border-slate-200 px-3 py-2">
              <span className="text-[11px] text-slate-400 block">Active Open</span>
              <strong className="text-slate-900">{continuationSummary.activeZendeskTickets}</strong>
            </div>
            <div className="bg-white rounded-md border border-slate-200 px-3 py-2">
              <span className="text-[11px] text-slate-400 block">Already Notified</span>
              <strong className="text-emerald-700 inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {continuationSummary.alreadyNotifiedCount}
              </strong>
            </div>
            <div className="bg-white rounded-md border border-indigo-200 px-3 py-2">
              <span className="text-[11px] text-indigo-500 block">Eligible to Email</span>
              <strong className="text-indigo-700">{eligibleCount}</strong>
            </div>
          </div>
        )}

        {/* Email Options */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-6 space-y-2.5">
            <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-white cursor-pointer">
              <Checkbox
                checked={sendCustomerEmail}
                disabled={isBusy}
                onChange={e => setSendCustomerEmail(e.target.checked)}
                sx={{ mt: 0.2 }}
              />
              <div className="min-w-0">
                <span className="text-xs font-semibold text-slate-900 block">
                  Also send continuation email automatically during import
                </span>
                <span className="text-[11px] text-slate-500 block">
                  Off by default for safety. Leave unchecked to import first, inspect tickets, and then
                  click &ldquo;Send Continuation Emails&rdquo;.
                </span>
              </div>
            </label>

            <div className="bg-white rounded-lg border border-slate-200 p-2.5 space-y-1.5">
              <span className="text-xs font-semibold text-slate-800 block">
                Comments included in continuation email
              </span>
              <div className="flex flex-wrap gap-3 text-xs text-slate-700">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="zen-email-history"
                    checked={emailIncludeHistory === 'latest'}
                    disabled={isBusy}
                    onChange={() => setEmailIncludeHistory('latest')}
                  />
                  Latest public comment + original request
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="zen-email-history"
                    checked={emailIncludeHistory === 'full'}
                    disabled={isBusy}
                    onChange={() => setEmailIncludeHistory('full')}
                  />
                  Recent public thread (up to 10 replies)
                </label>
              </div>
            </div>
          </div>

          <div className="md:col-span-6 space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Custom Intro Message (Optional)
            </label>
            <textarea
              rows={3}
              value={customEmailMessage}
              disabled={isBusy}
              onChange={e => setCustomEmailMessage(e.target.value)}
              placeholder="We have migrated your open support request from Zendesk (#<id>) to our updated support platform. Your new ticket reference is #ZEN-<id>. Please reply directly to this email to continue."
              className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-100"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500">
                {continuationSummary?.skippedBlockedByWhitelistCount
                  ? `${continuationSummary.skippedBlockedByWhitelistCount} blocked by whitelist`
                  : continuationSummary?.skippedNoOrInvalidEmailCount
                    ? `${continuationSummary.skippedNoOrInvalidEmailCount} skipped (no/invalid/internal email)`
                    : 'Replies route via In-Reply-To headers and [#ZEN-<id>] subject tag.'}
              </span>

              {!confirmSendOpen ? (
                <Button
                  size="sm"
                  color="primary"
                  variant="soft"
                  startDecorator={<Send size={14} />}
                  loading={isStartingEmails || isSendingEmails}
                  disabled={
                    isBusy ||
                    eligibleCount === 0 ||
                    Boolean(continuationSummary?.customerEmailsDisabled)
                  }
                  onClick={() => setConfirmSendOpen(true)}
                >
                  Send Continuation Emails ({eligibleCount})
                </Button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outlined"
                    color="neutral"
                    onClick={() => setConfirmSendOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    color="primary"
                    startDecorator={<Send size={14} />}
                    loading={isStartingEmails}
                    onClick={handleSendPendingEmails}
                  >
                    Confirm Send to {eligibleCount}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
