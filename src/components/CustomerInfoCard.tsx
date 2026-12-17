import { useState } from 'react';
import { Dialog } from '@mui/material';
import { Edit, ExternalLink, History, Plus, Server, Ticket as TicketIcon, X } from 'lucide-react';
import { Ticket } from 'types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { customersFn, customerTicketsFn } from 'services/Customers';
import CustomSearchAndSelect from 'shared/CustomSearchAndSelect';
import { useFormik } from 'formik';
import { updateTicketFn } from 'services/Ticket';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import Loader from './Loader';

interface Props {
  ticket: Ticket & {
    customer_ticket_count?: number;
    customer_year_ticket_count?: number;
    customer_ticket_history?: any[];
    customer_support_level_counts?: Record<string, number>;
    customers?: any;
  };
}

const TICKET_STATUS_FILTERS = ['All', 'Open', 'In Progress', 'Resolved', 'Closed', 'Merged', 'SLA Breached'];

const getHistoryStatusClass = (status: string) => {
  switch ((status || '').toLowerCase()) {
    case 'open':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'in progress':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'resolved':
      return 'bg-teal-50 text-teal-700 border-teal-200';
    case 'closed':
      return 'bg-slate-100 text-slate-700 border-slate-200';
    case 'merged':
      return 'bg-purple-50 text-purple-700 border-purple-200';
    case 'sla breached':
      return 'bg-red-50 text-red-700 border-red-200';
    default:
      return 'bg-slate-50 text-slate-600 border-slate-200';
  }
};

export default function CustomerInfoManage({ ticket }: Props) {
  const [open, setOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const client = useQueryClient();
  const navigate = useNavigate();
  const [searchCustomer, setSearchCustomer] = useState('');

  const customer = ticket?.customers;
  const hasCustomerRecord = Boolean(ticket?.customer_id || customer?.id);
  const customerTicketCount = ticket?.customer_ticket_count ?? 0;
  const customerYearTicketCount = ticket?.customer_year_ticket_count ?? 0;
  const supportLevelCounts = ticket?.customer_support_level_counts || {};
  const l1Count = supportLevelCounts.L1 ?? 0;
  const l2Count = supportLevelCounts.L2 ?? 0;
  const l3Count = supportLevelCounts.L3 ?? 0;
  const requestCount = (supportLevelCounts.CR ?? 0) + (supportLevelCounts.REQUEST ?? 0);
  const prCount = supportLevelCounts.PR ?? 0;
  const otherSupportCount = Object.entries(supportLevelCounts)
    .filter(([k]) => !['L1', 'L2', 'L3', 'CR', 'REQUEST', 'PR'].includes(k))
    .reduce((sum, [, v]) => sum + (Number(v) || 0), 0);
  const currentYear = new Date().getFullYear();
  const recentTickets = ticket?.customer_ticket_history || [];
  const ticketLimit = customer?.total_ticket_limit;
  const hasLimit = ticketLimit !== null && ticketLimit !== undefined && String(ticketLimit) !== '';

  const { data: customersData } = useQuery({
    queryKey: ['customers', searchCustomer],
    queryFn: () => customersFn({ page: 1, limit: 1000, search: searchCustomer })
  });
  const customers = customersData?.data || [];

  const { data: allCustomerTicketsRes, isLoading: isLoadingAllTickets } = useQuery({
    queryKey: ['customer-tickets-history', customer?.id, statusFilter],
    queryFn: () =>
      customerTicketsFn(Number(customer?.id), {
        status: statusFilter !== 'All' ? statusFilter : undefined,
        page: 1,
        limit: 100
      }),
    enabled: Boolean(historyModalOpen && customer?.id)
  });

  const allCustomerTicketsData = allCustomerTicketsRes?.data;
  const allCustomerTickets = allCustomerTicketsData?.tickets || [];
  const statusSummary: Record<string, number> = allCustomerTicketsData?.status_summary || {};

  const { mutate: updateTicket } = useMutation({
    mutationFn: (data: any) => updateTicketFn(data),
    onSuccess: res => {
      toast.success(res.message);
      client.refetchQueries({ queryKey: ['tickets-details'] });
      setOpen(false);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to update ticket');
    }
  });

  const formik = useFormik({
    initialValues: {
      customer_id: ticket?.customer_id || customer?.id || null
    },
    enableReinitialize: true,
    onSubmit: values => {
      const payload = {
        id: ticket.id,
        customer_id: Number(values.customer_id)
      };
      updateTicket(payload);
      setOpen(false);
    }
  });

  return (
    <>
      {/* ================= CUSTOMER INFO & DEFAULTS CARD ================= */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 relative space-y-3.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Customer & Organization</h3>

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-900 transition-colors"
            title={hasCustomerRecord ? 'Edit Customer' : 'Link Customer'}
          >
            {hasCustomerRecord ? <Edit size={15} /> : <Plus size={15} />}
          </button>
        </div>

        {hasCustomerRecord ? (
          <div className="space-y-3 text-sm">
            <div className="space-y-2">
              <div>
                <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Name</span>
                {customer?.id ? (
                  <button
                    type="button"
                    onClick={() => navigate(`/customers/${customer.id}`)}
                    className="group flex items-center gap-1.5 text-left text-blue-700 hover:text-blue-800 font-semibold text-sm hover:underline"
                    title="View customer details and ticket report"
                  >
                    <span>{`${customer?.first_name || ''} ${customer?.last_name || ''}`.trim() || '—'}</span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-70 group-hover:opacity-100 shrink-0" />
                  </button>
                ) : (
                  <p className="text-slate-900 font-semibold text-sm">
                    {`${customer?.first_name || ''} ${customer?.last_name || ''}`.trim() || '—'}
                  </p>
                )}
              </div>

              <div>
                <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Email</span>
                <p className="text-slate-700 text-xs break-words">{customer?.email || ticket?.customer_email || '—'}</p>
              </div>

              <div>
                <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Company</span>
                <p className="text-slate-800 text-xs font-medium">{customer?.companies?.company_name || '—'}</p>
              </div>
            </div>

            {/* Customer Default Properties & Server Details */}
            <div className="pt-2.5 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-500">Default Support Type</span>
                <span className="font-medium text-slate-800">
                  {customer?.customer_support_type?.category_name || '—'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-500 flex items-center gap-1">
                  <Server className="h-3 w-3 text-slate-400" />
                  Server Hosted On
                </span>
                <span className="font-medium text-slate-800">{customer?.server_hosted_on || '—'}</span>
              </div>

              {customer?.server_details && (
                <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5 text-xs">
                  <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400 mb-1">
                    Default Server Details
                  </span>
                  <p className="text-slate-700 whitespace-pre-wrap break-words leading-relaxed">
                    {customer.server_details}
                  </p>
                </div>
              )}

              {customer?.l1_support_applicable === 'true' && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">L1 Support Hours</span>
                  <span className="font-medium text-slate-800">
                    {customer?.l1_support_used_hours || 0} / {customer?.l1_support_hours || 0} hrs
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 text-xs pt-1">
                <span className="text-slate-500 flex items-center gap-1">
                  <TicketIcon className="h-3 w-3 text-slate-400" />
                  Tickets This Year ({currentYear})
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap shrink-0 ${
                    hasLimit && customerYearTicketCount >= Number(ticketLimit)
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  }`}
                >
                  {customerYearTicketCount} {hasLimit ? `/ ${ticketLimit}` : 'this year'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-500 flex items-center gap-1">
                  <TicketIcon className="h-3 w-3 text-slate-400" />
                  Total Tickets Created
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap shrink-0 bg-blue-50 text-blue-700 border-blue-200">
                  {customerTicketCount} total
                </span>
              </div>

              {/* Support Level Wise Ticket Count */}
              <div className="pt-2 border-t border-slate-100">
                <span className="block text-[11px] font-medium text-slate-500 mb-1.5">
                  Tickets by Support Level
                </span>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  {[
                    { key: 'L1', label: 'L1', count: l1Count, cls: 'bg-blue-50/80 border-blue-100 text-blue-700 hover:bg-blue-100/80' },
                    { key: 'L2', label: 'L2', count: l2Count, cls: 'bg-indigo-50/80 border-indigo-100 text-indigo-700 hover:bg-indigo-100/80' },
                    { key: 'CR', label: 'Change Request', count: requestCount, cls: 'bg-amber-50/80 border-amber-100 text-amber-700 hover:bg-amber-100/80' },
                    ...(l3Count > 0 ? [{ key: 'L3', label: 'L3', count: l3Count, cls: 'bg-purple-50/80 border-purple-100 text-purple-700 hover:bg-purple-100/80' }] : []),
                    ...(prCount > 0 ? [{ key: 'PR', label: 'Roadmap', count: prCount, cls: 'bg-teal-50/80 border-teal-100 text-teal-700 hover:bg-teal-100/80' }] : []),
                    ...(otherSupportCount > 0 ? [{ key: 'OTHER', label: 'Other', count: otherSupportCount, cls: 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200/80' }] : [])
                  ].map(item => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() =>
                        navigate('/tickets', {
                          state: {
                            customer_id: customer?.id,
                            customer_label: `${customer?.first_name || ''} ${customer?.last_name || ''}`.trim() || customer?.email || 'Customer',
                            support_level_id: item.key
                          }
                        })
                      }
                      className={`flex items-center justify-between gap-1 px-2 py-1 rounded-md border transition-colors cursor-pointer ${item.cls}`}
                      title={`View ${item.label} tickets for this customer`}
                    >
                      <span className="font-medium truncate">{item.label}</span>
                      <span className="font-bold shrink-0">{item.count}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Customer Ticket History Preview */}
            {recentTickets.length > 0 && (
              <div className="pt-2.5 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <History className="h-3 w-3" />
                    Recent Tickets
                  </span>
                  {customer?.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter('All');
                        setHistoryModalOpen(true);
                      }}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                    >
                      View All ({customerTicketCount})
                    </button>
                  )}
                </div>

                <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-0.5">
                  {recentTickets.map((item: any) => {
                    const isCurrent = Number(item.id) === Number(ticket.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigate(`/tickets/${item.id}`)}
                        className={`w-full text-left p-2 rounded-lg border text-xs transition-colors ${
                          isCurrent
                            ? 'bg-blue-50/70 border-blue-200'
                            : 'bg-slate-50/70 hover:bg-slate-100 border-slate-200/80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-800">#{item.ticket_number}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium border ${getHistoryStatusClass(
                              item.status
                            )}`}
                          >
                            {item.status}
                          </span>
                        </div>
                        <p className="text-slate-600 truncate mt-0.5">{item.subject}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <div className="text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-lg p-3">
              No customer linked yet. Click <span className="font-semibold text-slate-700">+</span> to attach a customer record.
            </div>
            {customerTicketCount > 0 && (
              <div className="flex items-center justify-between text-xs text-slate-600 px-1">
                <span>Tickets from {ticket?.customer_email || 'this email'}</span>
                <span className="font-semibold text-blue-700">{customerTicketCount}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ================= MANAGE CUSTOMER MODAL ================= */}
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth>
        <form onSubmit={formik.handleSubmit} className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">{hasCustomerRecord ? 'Edit Customer' : 'Add Customer'}</h2>
            <button type="button" onClick={() => setOpen(false)} className="p-1 rounded hover:bg-gray-100">
              <X size={18} />
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <CustomSearchAndSelect
                label="Customer"
                required
                size="sm"
                name="customer_id"
                options={customers.map((c: any) => ({
                  value: c.id,
                  label: `${c.first_name} ${c.last_name}`
                }))}
                formik={formik}
                placeholder="Select a customer"
                onSearch={(searchTerm: string) => {
                  setSearchCustomer(searchTerm);
                }}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-5">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 border rounded">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded">
              Save
            </button>
          </div>
        </form>
      </Dialog>

      {/* ================= ALL CUSTOMER TICKETS MODAL (WITH STATUS FILTER) ================= */}
      <Dialog open={historyModalOpen} onClose={() => setHistoryModalOpen(false)} maxWidth="md" fullWidth>
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Ticket History — {`${customer?.first_name || ''} ${customer?.last_name || ''}`.trim()}
              </h2>
              <p className="text-xs text-slate-500">
                Total Created: {allCustomerTicketsData?.total_count ?? customerTicketCount}
                {hasLimit ? ` / Limit: ${ticketLimit}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHistoryModalOpen(false)}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
            >
              <X size={18} />
            </button>
          </div>

          {/* Status Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            {TICKET_STATUS_FILTERS.map(status => {
              const count =
                status === 'All'
                  ? allCustomerTicketsData?.total_count ?? customerTicketCount
                  : statusSummary[status] ?? 0;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                    statusFilter === status
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {status} ({count})
                </button>
              );
            })}
          </div>

          {/* Ticket List */}
          <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {isLoadingAllTickets ? (
              <Loader variant="dots" size="sm" text="Loading tickets..." minHeight="py-10" />
            ) : allCustomerTickets.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                No tickets found for status "{statusFilter}".
              </div>
            ) : (
              allCustomerTickets.map((item: any) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setHistoryModalOpen(false);
                    navigate(`/tickets/${item.id}`);
                  }}
                  className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-blue-700">#{item.ticket_number}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getHistoryStatusClass(
                          item.status
                        )}`}
                      >
                        {item.status}
                      </span>
                      {item.categories?.category_name && (
                        <span className="text-[11px] text-slate-500">{item.categories.category_name}</span>
                      )}
                    </div>
                    <p className="text-sm font-medium text-slate-800 truncate mt-0.5">{item.subject}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {item.created_at ? format(new Date(item.created_at), 'MMM d, yyyy · hh:mm a') : ''}
                    </p>
                  </div>
                  <ExternalLink className="h-4 w-4 text-slate-400 shrink-0" />
                </button>
              ))
            )}
          </div>
        </div>
      </Dialog>
    </>
  );
}
