import React, { useEffect } from 'react';
import { Button, FormControl, FormLabel, Modal, ModalClose, ModalDialog, Option, Sheet, Textarea } from '@mui/joy';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFormik } from 'formik';
import toast from 'react-hot-toast';
import moment from 'moment';

import { createCustomerFn, updateCustomerFn } from 'services/Customers';
import { companiesFn } from 'services/Companies';
import { categoriesFn } from 'services/Category';

import CustomInput from 'shared/CustomInput';
import CustomRadioInput from 'shared/CustomRadioInput';
import CustomSelect from 'shared/CustomSelect';
import { Customer } from 'types/Customers';

/* -------------------------------------------------------------------------- */
/*                                   Options                                  */
/* -------------------------------------------------------------------------- */

const serverHostedOptions = [
  { id: 'DCC Cloud', category_name: 'DCC Cloud' },
  { id: "It's Own", category_name: "It's Own" }
];

const signedWaiverOption = [
  { id: 'Yes', label_name: 'Yes' },
  { id: 'No', label_name: 'No' },
  { id: 'for_dcc_cloud', label_name: 'For_DCC_Cloud Not Required' }
];

/* -------------------------------------------------------------------------- */
/*                              Component Props                               */
/* -------------------------------------------------------------------------- */

interface ManageCustomersProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  selected: Customer | null;
  setSelected: (user: Customer | null) => void;
}

/* -------------------------------------------------------------------------- */
/*                              ManageCustomers                                */
/* -------------------------------------------------------------------------- */

const ManageCustomers: React.FC<ManageCustomersProps> = ({ open, setOpen, selected, setSelected }) => {
  const isEdit = !!selected;
  const queryClient = useQueryClient();

  /* -------------------------------- Queries -------------------------------- */

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesFn({ page: 1, limit: 1000 })
  });

  const { data: companiesData, isLoading: isCompaniesLoading } = useQuery({
    queryKey: ['companies'],
    queryFn: () => companiesFn({})
  });

  const categories = categoriesData?.data || [];

  /* -------------------------------- Formik --------------------------------- */

  const initialValues = {
    company_id: selected?.company_id || '',
    first_name: selected?.first_name || '',
    last_name: selected?.last_name || '',
    email: selected?.email || '',
    phone: selected?.phone || '',
    job_title: selected?.job_title || '',
    support_type: selected?.support_type || '',
    server_hosted_on: selected?.server_hosted_on || '',
    server_details: selected?.server_details || '',
    total_ticket_limit:
      selected?.total_ticket_limit !== undefined && selected?.total_ticket_limit !== null
        ? String(selected.total_ticket_limit)
        : '',
    signed_waiver_form: selected?.signed_waiver_form || '',
    l1_support_applicable: selected?.l1_support_applicable?.toString() || 'false',
    l1_support_hours: selected?.l1_support_hours || '',
    l1_support_used_hours: selected?.l1_support_used_hours || '',
    is_active: selected?.is_active?.toString() || 'true',
    created_at: selected?.created_at || ''
  };

  const formik = useFormik({
    initialValues,
    enableReinitialize: true,
    onSubmit: values => {
      const payload = {
        ...values,
        is_active: values.is_active === 'true',
        l1_support_applicable: values.l1_support_applicable === 'true'
      };

      if (isEdit) {
        updateCustomer({ ...payload, id: selected?.id } as Customer);
      } else {
        createCustomer(payload as Customer);
      }
    }
  });

  /* ----------------------- Auto Signed Waiver Handling ---------------------- */

  useEffect(() => {
    if (formik.values.server_hosted_on === 'DCC Cloud') {
      formik.setFieldValue('signed_waiver_form', 'for_dcc_cloud');
    } else if (formik.values.signed_waiver_form === 'for_dcc_cloud') {
      formik.setFieldValue('signed_waiver_form', '');
    }
  }, [formik.values.server_hosted_on]);

  /* ------------------------------- Mutations -------------------------------- */

  const handleClose = () => {
    setOpen(false);
    setSelected(null);
    formik.resetForm();
  };

  const { mutate: createCustomer, isPending: isCreating } = useMutation({
    mutationFn: createCustomerFn,
    onSuccess: async res => {
      toast.success(res.message || 'Customer created successfully!');
      handleClose();
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
    },
    onError: (err: any) => toast.error(err.message || 'Failed to create customer!')
  });

  const { mutate: updateCustomer, isPending: isUpdating } = useMutation({
    mutationFn: updateCustomerFn,
    onSuccess: async res => {
      toast.success(res.message || 'Customer updated successfully!');
      handleClose();
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
    },
    onError: (err: any) => toast.error(err.message || 'Failed to update customer!')
  });

  /* --------------------------------- Render -------------------------------- */

  return (
    <Modal open={open} onClose={handleClose}>
      <ModalDialog
        size="lg"
        component={Sheet}
        sx={{ padding: '1rem' }}
        className="lg:!w-[60%] !w-[90%] max-h-[80%] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex justify-between items-center mb-4">
          <div>
            <p className="text-lg font-semibold">{isEdit ? 'Edit Customer' : 'Create Customer'}</p>
            <p className="text-sm text-gray-500">Fill in the customer information below.</p>
          </div>
          <ModalClose onClick={handleClose} />
        </div>

        <form onSubmit={formik.handleSubmit}>
          <div className="grid lg:grid-cols-2 gap-4">
            {/* Company */}
            <CustomSelect label="Company" name="company_id" formik={formik}>
              {isCompaniesLoading ? (
                <Option key="loading" value="">
                  Loading...
                </Option>
              ) : (
                companiesData?.data?.map((company: any) => (
                  <Option key={company.id} value={company.id}>
                    {company.company_name}
                  </Option>
                ))
              )}
            </CustomSelect>

            <CustomInput label="First Name" name="first_name" formik={formik} />
            <CustomInput label="Last Name" name="last_name" formik={formik} />
            <CustomInput label="Email" name="email" formik={formik} />
            <CustomInput type="number" label="Phone" name="phone" formik={formik} />
            <CustomInput label="Job Title" name="job_title" formik={formik} />

            {/* Server Hosted On */}
            <CustomSelect label="Server hosted on" required name="server_hosted_on" formik={formik}>
              {serverHostedOptions.map(opt => (
                <Option key={opt.id} value={opt.id}>
                  {opt.category_name}
                </Option>
              ))}
            </CustomSelect>

            {/* Signed Waiver */}
            <CustomSelect
              label="Signed Waiver Form"
              required
              name="signed_waiver_form"
              formik={formik}
              disabled={formik.values.server_hosted_on === 'DCC Cloud'}
            >
              {(formik.values.server_hosted_on === 'DCC Cloud'
                ? signedWaiverOption.filter(o => o.id === 'for_dcc_cloud')
                : signedWaiverOption.filter(o => o.id !== 'for_dcc_cloud')
              ).map(opt => (
                <Option key={opt.id} value={opt.id}>
                  {opt.label_name}
                </Option>
              ))}
            </CustomSelect>

            <CustomRadioInput
              label="L1 Support Applicable"
              name="l1_support_applicable"
              formik={formik}
              orientation="horizontal"
              options={[
                { value: 'true', label: 'Yes' },
                { value: 'false', label: 'No' }
              ]}
            />
            {formik.values.l1_support_applicable === 'true' && (
              <CustomInput type="number" label="L1 Support Hours" name="l1_support_hours" formik={formik} />
            )}
            {formik.values.l1_support_applicable === 'true' && (
              <CustomInput type="number" label="L1 Support Used Hours" name="l1_support_used_hours" formik={formik} />
            )}
            {/* Support Type */}
            <CustomSelect label="Support Type" required name="support_type" formik={formik}>
              {categories.map((cat: any) => (
                <Option key={cat.id} value={cat.id}>
                  {cat.category_name}
                </Option>
              ))}
            </CustomSelect>

            <CustomInput
              type="number"
              label="Total Ticket Limit"
              name="total_ticket_limit"
              placeholder="e.g. 50 (leave blank for unlimited)"
              formik={formik}
            />

            {isEdit && (
              <CustomInput
                label="Tickets Created (Get)"
                name="ticket_count_display"
                value={String(selected?.ticket_count ?? selected?.tickets?.length ?? 0)}
                disabled
              />
            )}

            <FormControl className="lg:col-span-2">
              <FormLabel>Default Server Details</FormLabel>
              <Textarea
                name="server_details"
                minRows={2}
                maxRows={5}
                value={formik.values.server_details}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                placeholder="Server IP / Hostname / OS / Deployment notes..."
              />
            </FormControl>

            {isEdit && (
              <CustomInput
                label="Created At"
                name="created_at"
                value={formik.values.created_at ? moment(formik.values.created_at).format('DD-MM-YYYY') : ''}
                formik={formik}
                disabled
              />
            )}
            <CustomRadioInput
              label="Status"
              name="is_active"
              formik={formik}
              orientation="horizontal"
              options={[
                { value: 'true', label: 'Active' },
                { value: 'false', label: 'Inactive' }
              ]}
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-5">
            <Button color="neutral" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" color="primary" disabled={isEdit ? isUpdating : isCreating}>
              {isEdit ? (isUpdating ? 'Updating...' : 'Update') : isCreating ? 'Creating...' : 'Create'}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </Modal>
  );
};

export default ManageCustomers;
