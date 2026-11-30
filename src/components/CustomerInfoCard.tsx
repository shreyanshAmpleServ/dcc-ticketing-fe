import { useState } from 'react';
import { Dialog } from '@mui/material';
import { Edit, Plus, X } from 'lucide-react';
import { Ticket } from 'types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { customersFn } from 'services/Customers';
import CustomSearchAndSelect from 'shared/CustomSearchAndSelect';
import { useFormik } from 'formik';
import { updateTicketFn } from 'services/Ticket';
import toast from 'react-hot-toast';

interface Props {
  ticket: Ticket;
}

export default function CustomerInfoManage({ ticket }: Props) {
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const [searchCustomer, setSearchCustomer] = useState('');

  const customer = ticket?.customer_id;
  const { data: customersData } = useQuery({
    queryKey: ['customers', searchCustomer],
    queryFn: () => customersFn({ page: 1, limit: 1000, search: searchCustomer })
  });
  const customers = customersData?.data || [];
  const { mutate: updateTicket } = useMutation({
    mutationFn: (data: any) => updateTicketFn(data),
    onSuccess: res => {
      toast.success(res.message);
      client.refetchQueries({ queryKey: ['tickets-details'] });

      setOpen(false);
      //   const ticketId = selected?.id;
      //   if (ticketId) {
      //     queryClient.invalidateQueries({ queryKey: ['tickets-details', String(ticketId)] });
      //     queryClient.invalidateQueries({ queryKey: ['tickets-details', Number(ticketId)] });
      //   }

      //   queryClient.invalidateQueries({ queryKey: ['tickets-details', ticketId], exact: true });
      //   queryClient.invalidateQueries({ queryKey: ['tickets-details', selected?.id] });
      //   handleModalClose();
      //   client.refetchQueries({ queryKey: ['ticket'] });
      //   client.refetchQueries({ queryKey: ['tickets-details', selected?.id] });
      //   setOpen(false);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to update ticket');
    }
  });
  const formik = useFormik({
    initialValues: {
      customer_id: ticket?.customer_id || null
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
  console.log('ticket customer_id:', searchCustomer);
  return (
    <>
      {/* ================= CUSTOMER INFO CARD ================= */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 relative">
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Customer & Organization</h3>

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-900 transition-colors"
            title={customer ? 'Edit Customer' : 'Link Customer'}
          >
            {customer ? <Edit size={15} /> : <Plus size={15} />}
          </button>
        </div>

        {/* Body */}
        {customer ? (
          <div className="space-y-2.5 text-sm">
            <div>
              <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Name</span>
              <p className="text-slate-900 font-semibold text-sm">
                {`${ticket?.customers?.first_name || ''} ${ticket?.customers?.last_name || ''}`.trim() || '—'}
              </p>
            </div>

            <div>
              <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Email</span>
              <p className="text-slate-700 text-xs break-words">{ticket?.customers?.email || '—'}</p>
            </div>

            <div>
              <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Company</span>
              <p className="text-slate-800 text-xs font-medium">{ticket?.customers?.companies?.company_name || '—'}</p>
            </div>
          </div>
        ) : (
          <div className="text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-lg p-3">
            No customer linked yet. Click <span className="font-semibold text-slate-700">+</span> to attach a customer record.
          </div>
        )}
      </div>

      {/* ================= MANAGE CUSTOMER MODAL ================= */}
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth>
        <form onSubmit={formik.handleSubmit} className="p-5">
          {/* Modal Header */}
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">{customer ? 'Edit Customer' : 'Add Customer'}</h2>
            <button type="button" onClick={() => setOpen(false)} className="p-1 rounded hover:bg-gray-100">
              <X size={18} />
            </button>
          </div>

          {/* Form (wire API later) */}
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
                onChange={val => {
                  // optional side effects
                  console.log('Selected customer:', val);
                }}
                placeholder="Select a customer"
                onSearch={(searchTerm: string) => {
                  setSearchCustomer(searchTerm);
                }}
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 mt-5">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 border rounded">
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded"
              //   onClick={() => {
              //     // 🔗 call API here
              //     setOpen(false);
              //   }}
            >
              Save
            </button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
