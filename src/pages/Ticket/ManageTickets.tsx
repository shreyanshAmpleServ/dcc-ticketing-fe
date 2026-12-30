// ManageTickets.tsx
import { Button, FormControl, FormLabel, Modal, ModalClose, ModalDialog, Option, Select, Sheet } from '@mui/joy';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFormik } from 'formik';
import React, { useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { categoriesFn } from 'services/Category';
import { customersFn } from 'services/Customers';
import { slaFn } from 'services/SLAConfiguration';
import { createTicketFn, updateTicketFn } from 'services/Ticket';
import { usersFn } from 'services/users';
import CustomFilePicker from 'shared/CustomFilePicker';
import CustomInput from 'shared/CustomInput';
import QuillField from 'shared/CustomInputQuill';
import CustomSearchAndSelect from 'shared/CustomSearchAndSelect';
import CustomSelect from 'shared/CustomSelect';
import { Ticket } from 'types';
import * as Yup from 'yup';

const validationSchema = Yup.object({
  customer_id: Yup.string().required('Customer is required'),
  subject: Yup.string().required('Subject is required'),
  category_id: Yup.string().required('Category is required'),
  assigned_agent_id: Yup.string().required('Assigned Agent is required'),
  status: Yup.string().required('Status is required'),
  priority: Yup.string().required('Priority is required')
});

const parseTagsSafe = (raw: unknown): string[] => {
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean);
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    return raw
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
  }
};

interface ManageTicketsProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  selected: Ticket | null;
  setSelected: (ticket: Ticket | null) => void;
}

export const supportLevelOptions = [
  { id: 'L1', lavel_name: 'L1 - Support' },
  { id: 'L2', lavel_name: 'L2 - Support' },
  { id: 'L3', lavel_name: 'L3 - Support' },
  { id: 'CR', lavel_name: 'Change Request' },
  { id: 'PR', lavel_name: 'Product Roadmap' },
  { id: 'OT', lavel_name: 'OTHERS N/A' }
];
// const statuses = ['Open', 'In Progress', 'Resolved', 'Closed'];
const statuses = [
  'New',
  'Spam',
  'Open',
  'In Progress',
  'Waiting for Customer Response',
  'Waiting for Technical Team Response',
  'Resolved',
  'Closed'
];
const sources = ['Email', 'Phone', 'Chat', 'Web'];
const tagsList = ['Bug', 'Feature', 'Urgent', 'Customer', 'Backend', 'UI', 'Spam'];

const ManageTickets: React.FC<ManageTicketsProps> = ({ open, setOpen, selected, setSelected }) => {
  const isEdit = !!selected;
  const client = useQueryClient();
  const [searchCustomer, setSearchCustomer] = React.useState('');
  const queryClient = useQueryClient();
  const fileInputKey = useRef(0);

  // Data fetching (unchanged)
  const { data: slaPriority } = useQuery({
    queryKey: ['sla-list'],
    queryFn: () => slaFn()
  });
  const { data: usersData } = useQuery({
    queryKey: ['users'],
    queryFn: () => usersFn({ page: 1, limit: 1000 })
  });
  const { data: customersData } = useQuery({
    queryKey: ['customers', searchCustomer],
    queryFn: () => customersFn({ page: 1, limit: 100, search: searchCustomer })
  });
  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesFn({ page: 1, limit: 1000 })
  });

  const agents = usersData?.data || [];
  const customers = customersData?.data || [];
  const categories = categoriesData?.data || [];
  // const supportLevelOptions = categoriesData?.data || [];

  // Mutations (unchanged)
  const { mutate: createTicket, isPending: isCreating } = useMutation({
    mutationFn: createTicketFn,
    onSuccess: res => {
      toast.success(res.message);
      handleModalClose();
      client.refetchQueries({ queryKey: ['ticket'] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to create ticket');
    }
  });

  const { mutate: updateTicket, isPending: isUpdating } = useMutation({
    mutationFn: (data: any) => updateTicketFn({ id: selected?.id, ...data }),
    onSuccess: res => {
      toast.success(res.message);
      const ticketId = selected?.id;
      if (ticketId) {
        queryClient.invalidateQueries({ queryKey: ['tickets-details', String(ticketId)] });
        queryClient.invalidateQueries({ queryKey: ['tickets-details', Number(ticketId)] });
      }

      queryClient.invalidateQueries({ queryKey: ['tickets-details', ticketId], exact: true });
      queryClient.invalidateQueries({ queryKey: ['tickets-details', selected?.id] });
      handleModalClose();
      client.refetchQueries({ queryKey: ['ticket'] });
      client.refetchQueries({ queryKey: ['tickets-details', selected?.id] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to update ticket');
    }
  });

  // initial values factory (unchanged)
  const getInitialValues = React.useCallback(
    () => ({
      attachment_urls: selected?.attachment_urls || null,
      customer_id: selected?.customer_id || '',
      assigned_agent_id: selected?.assigned_agent_id || null,
      category_id: selected?.category_id || '',
      subject: selected?.subject || '',
      description: selected?.description || '',
      priority: selected?.priority ? String(selected.priority) : '',
      status: selected?.status || 'New',
      source: selected?.source || 'Email',
      sla_deadline: selected?.sla_deadline || null,
      sla_status: selected?.sla_status || 'Within',
      time_spent_minutes: selected?.time_spent_minutes || 0,
      tags: parseTagsSafe(selected?.tags),
      merged_into_ticket_id: selected?.merged_into_ticket_id || null,
      support_level_id: selected?.support_level_id || null
    }),
    [selected]
  );

  const formik = useFormik({
    initialValues: getInitialValues(),
    enableReinitialize: true,
    validationSchema,
    onSubmit: values => {
      const payload = {
        customer_id: Number(values.customer_id),
        subject: values.subject,
        category_id: Number(values.category_id),
        assigned_agent_id: Number(values.assigned_agent_id) || null,
        status: values.status,
        priority: Number(values.priority),
        source: values.source,
        sla_deadline: values.sla_deadline || null,
        sla_status: values.sla_status,
        time_spent_minutes: values.time_spent_minutes,
        tags: Array.isArray(values.tags) ? JSON.stringify(values.tags) : values.tags,
        merged_into_ticket_id: Number(values.merged_into_ticket_id) || null,
        attachment_urls: values.attachment_urls,
        support_level_id: values.support_level_id
      };
      if (isEdit) updateTicket(payload);
      else createTicket({ ...payload, description: values.description });
    }
  });

  const handleModalClose = () => {
    setOpen(false);
    setSelected(null);
    formik.resetForm();
    fileInputKey.current += 1;
  };

  useEffect(() => {
    if (!open) {
      formik.resetForm();
      fileInputKey.current += 1;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // ---------------- UI-only changes (responsive + enhanced) ----------------
  // Responsive ModalDialog styling:
  // - small screens: full screen (no border radius), scrollable content
  // - larger screens: centered dialog with rounded corners and restricted width
  // We use className with responsive Tailwind-like classes (works if Tailwind present).
  // If not using Tailwind, the sx prop below will still provide reasonable defaults.
  return (
    <Modal open={open} onClose={handleModalClose}>
      <ModalDialog
        size="lg"
        sx={{
          p: 0,
          // fallback sizing for non-tailwind environments
          width: { xs: '100%', sm: '95%', md: '80%', lg: '60%' },
          height: { xs: '100%', sm: 'auto' },
          maxHeight: '90vh',
          borderRadius: { xs: 0, sm: 2 },
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}
        component={Sheet}
        className="w-full h-full sm:!w-[95%] sm:!mx-auto sm:!my-4 lg:!w-[60%] !bg-white"
      >
        {/* header */}
        <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-slate-200 bg-white">
          <div>
            <div className="text-[18px] font-semibold text-slate-900">{isEdit ? 'Edit Ticket' : 'Create Ticket'}</div>
            <div className="text-[13px] text-slate-500">Fill in the information of the ticket.</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ModalClose onClick={handleModalClose} />
          </div>
        </div>

        {/* body */}
        <div
          style={{
            padding: 16,
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            flex: 1
          }}
        >
          <form onSubmit={formik.handleSubmit}>
            {/* responsive grid: single column on xs, 2 columns on lg */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div>
                <CustomSearchAndSelect
                  label="Customer"
                  required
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

              <div>
                <CustomSelect
                  label="Support Type"
                  required
                  name="category_id"
                  formik={formik}
                  placeholder="Select a support type"
                >
                  {categories.map((cat: any) => (
                    <Option key={cat.id} value={cat.id}>
                      {cat.category_name}
                    </Option>
                  ))}
                </CustomSelect>
              </div>

              <div>
                <CustomSelect
                  label="Support Level"
                  required
                  name="support_level_id"
                  formik={formik}
                  placeholder="Select a support level"
                >
                  {supportLevelOptions.map((cat: any) => (
                    <Option key={cat.id} value={cat.id}>
                      {cat.lavel_name}
                    </Option>
                  ))}
                </CustomSelect>
              </div>
              <div>
                <CustomInput
                  label="Subject"
                  required
                  name="subject"
                  formik={formik}
                  placeholder="Enter ticket subject"
                />
              </div>

              <div>
                <CustomSelect
                  label="Assigned Agent"
                  required
                  name="assigned_agent_id"
                  formik={formik}
                  placeholder="Select an agent"
                >
                  {agents.map((a: any) => (
                    <Option key={a.id} value={a.id}>
                      {a.first_name} {a.last_name}
                    </Option>
                  ))}
                </CustomSelect>
              </div>

              <div>
                <CustomSelect label="Priority" required name="priority" formik={formik} placeholder="Select priority">
                  {slaPriority?.data?.map((p: any) => (
                    <Option key={p.id} value={p.id}>
                      {p.priority}
                    </Option>
                  ))}
                </CustomSelect>
              </div>

              {isEdit ? (
                <>
                  <div>
                    <CustomSelect label="Status" required name="status" formik={formik} placeholder="Select status">
                      {statuses.map(s => (
                        <Option key={s} value={s}>
                          {s}
                        </Option>
                      ))}
                    </CustomSelect>
                  </div>
                  <div>
                    <CustomSelect label="Source" name="source" formik={formik} placeholder="Select source">
                      {sources.map(s => (
                        <Option key={s} value={s}>
                          {s}
                        </Option>
                      ))}
                    </CustomSelect>
                  </div>
                </>
              ) : (
                <div>
                  <CustomSelect label="Source" name="source" formik={formik} placeholder="Select source">
                    {sources.map(s => (
                      <Option key={s} value={s}>
                        {s}
                      </Option>
                    ))}
                  </CustomSelect>
                </div>
              )}

              {/* File picker spans 2 columns on larger screens */}
              <div className="">
                <CustomFilePicker
                  key={fileInputKey.current}
                  label="Attachment"
                  name="attachment_urls"
                  accept="image/*"
                  formik={formik}
                />
              </div>

              {/* Time spent shown only on edit (keeps behavior) */}
              {isEdit && (
                <div>
                  <CustomInput
                    disabled={!isEdit}
                    value={formik.values.time_spent_minutes / 60}
                    label="Time Spent (Mins)"
                    type="number"
                    name="time_spent_minutes"
                    formik={{
                      ...formik,
                      handleChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                        const { name, value } = e.target;
                        const minutesValue = parseFloat(value || '0') * 60;
                        formik.setFieldValue(name, minutesValue);
                      }
                    }}
                  />
                </div>
              )}

              {/* Tags multi-select */}
              <div className="">
                <FormControl>
                  <FormLabel>Tags</FormLabel>
                  <Select
                    multiple
                    value={formik.values.tags}
                    onChange={(_, val) => formik.setFieldValue('tags', val)}
                    placeholder="Select tags"
                    sx={{ minWidth: 120 }}
                  >
                    {tagsList.map(tag => (
                      <Option key={tag} value={tag}>
                        {tag}
                      </Option>
                    ))}
                  </Select>
                </FormControl>
              </div>

              {/* Description (Quill) - spans full width */}
              <div className="lg:col-span-2">
                <QuillField
                  name="description"
                  formik={formik}
                  label="Description"
                  disabled={isEdit}
                  // required={!isEdit}
                  placeholder="Enter ticket description..."
                  helperText="Provide detailed information for the ticket."
                  style={{ minHeight: 150 }}
                />
              </div>
            </div>

            {/* actions */}
            <div
              className="mt-4"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8
              }}
            >
              {/* On small screens buttons stack and take full width; on larger screens they align right */}
              <div className="flex flex-col sm:flex-row sm:justify-end gap-2">
                <Button
                  color="neutral"
                  variant="outlined"
                  onClick={handleModalClose}
                  sx={{
                    width: { xs: '100%', sm: 'auto' },
                    minWidth: 120
                  }}
                >
                  Cancel
                </Button>

                <Button
                  color="primary"
                  type="submit"
                  disabled={isEdit ? isUpdating : isCreating}
                  sx={{
                    width: { xs: '100%', sm: 'auto' },
                    minWidth: 120
                  }}
                >
                  {isEdit ? (isUpdating ? 'Updating...' : 'Update') : isCreating ? 'Creating...' : 'Create'}
                </Button>
              </div>
            </div>
          </form>
        </div>
      </ModalDialog>
    </Modal>
  );
};

export default ManageTickets;
