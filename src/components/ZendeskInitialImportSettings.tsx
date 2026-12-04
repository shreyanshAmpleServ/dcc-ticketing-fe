import { Button, Checkbox, Chip } from '@mui/joy';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Download, Info, RefreshCw } from 'lucide-react';
import moment from 'moment';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from 'context/AuthContext';
import { importZendeskTicketsFn, zendeskImportStatusFn } from 'services/Ticket';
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
  const [polling, setPolling] = useState(false);

  const { data: statusRes, isLoading: statusLoading } = useQuery({
    queryKey: ['zendesk-import-status'],
    queryFn: zendeskImportStatusFn,
    enabled: isAdmin,
    refetchInterval: query => (polling || query.state.data?.data?.isImporting ? 3000 : false)
  });

  const importStatus = statusRes?.data;
  const isRunning = Boolean(importStatus?.isImporting);

  useEffect(() => {
    if (!polling || !importStatus) return;
    if (!importStatus.isImporting && importStatus.status === 'completed') {
      setPolling(false);
      toast.success(
        `Initial import completed: ${importStatus.imported} imported, ${importStatus.skipped} skipped`
      );
      queryClient.invalidateQueries({ queryKey: ['ticket'] });
    } else if (!importStatus.isImporting && importStatus.status === 'failed') {
      setPolling(false);
      toast.error(importStatus.error || 'Zendesk initial import failed');
    }
  }, [polling, importStatus, queryClient]);

  const { mutate: startImport, isPending: isStarting } = useMutation({
    mutationFn: importZendeskTicketsFn,
    onSuccess: () => {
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
      excludedStatuses
    });
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 lg:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <Download className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-semibold text-gray-900">Zendesk Initial Import</h2>
              <Chip size="sm" variant="soft" color="primary">
                Initial Import Only
              </Chip>
              {isRunning && (
                <Chip size="sm" variant="soft" color="warning" startDecorator={<RefreshCw className="h-3 w-3 animate-spin" />}>
                  Importing...
                </Chip>
              )}
            </div>
            <p className="text-xs text-gray-500">
              One-time import of tickets from Zendesk with custom start date/time and excluded statuses.
            </p>
          </div>
        </div>

        <Button
          startDecorator={<Download size={16} />}
          loading={isStarting || isRunning}
          onClick={handleStartImport}
        >
          {isRunning ? `Importing (${importStatus?.imported || 0})` : 'Start Initial Import'}
        </Button>
      </div>

      {/* Info & Last Import Summary */}
      <div className="mb-5 p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-2">
        <div className="flex items-start gap-2">
          <Info className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-slate-800">How start point works:</span>{' '}
            {createdFrom ? (
              <span>
                Import will start from tickets created on or after{' '}
                <strong className="text-slate-900">
                  {moment(createdFrom).format('DD MMM YYYY, hh:mm A')}
                </strong>
                .
              </span>
            ) : (
              <span>
                No start date selected — Zendesk will be scanned from the{' '}
                <strong className="text-slate-900">earliest available ticket</strong> matching your
                status filter.
              </span>
            )}{' '}
            Already-imported tickets (matched by Zendesk Ticket ID) are automatically skipped.
          </div>
        </div>

        {!statusLoading && importStatus && importStatus.status !== 'idle' && (
          <div className="pt-2 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-5 gap-2">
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
              <span className="text-[11px] text-slate-400 block">Excluded Statuses</span>
              <span className="font-semibold text-slate-800 capitalize">
                {importStatus.excludedStatuses?.length
                  ? importStatus.excludedStatuses.join(', ')
                  : 'None'}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Imported / Skipped</span>
              <span className="font-semibold text-emerald-700">
                {importStatus.imported} imported
              </span>{' '}
              <span className="text-slate-500">/ {importStatus.skipped} skipped</span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Scanned / Failed</span>
              <span className="font-semibold text-slate-800">
                {importStatus.totalScanned} scanned
              </span>
              {importStatus.failed > 0 && (
                <span className="text-red-600 font-semibold"> / {importStatus.failed} failed</span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Controls Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
        {/* Start Date & Time */}
        <div className="md:col-span-5 space-y-2">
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
              onChange={e => setCreatedFrom(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {createdFrom && (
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
            Leave blank to import from the beginning, or pick a date &amp; time to import only newer
            Zendesk tickets.
          </p>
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
    </div>
  );
}
