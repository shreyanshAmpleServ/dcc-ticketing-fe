import { Button, Modal, ModalClose, ModalDialog, Sheet } from '@mui/joy';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useFormik } from 'formik';
import React from 'react';
import toast from 'react-hot-toast';
import { createCategoryFn, updateCategoryFn } from 'services/Category'; // 👈 Category APIs
import { Category } from 'types/Category'; // 👈 Category type

const ManageCategory: React.FC<{
  open: boolean;
  setOpen: (open: boolean) => void;
  selected: Category | null;
  setSelected: (category: Category | null) => void;
}> = ({ open, setOpen, selected, setSelected }) => {
  const isEdit = !!selected;
  const client = useQueryClient();

  const formik = useFormik({
    initialValues: {
      category_name: selected?.category_name || '',
      description: selected?.description || '',
      isActive: selected?.isActive?.toString() || 'true',
      created_at: selected?.created_at || new Date().toISOString().split('T')[0]
    },
    enableReinitialize: true,
    onSubmit: values => {
      const payload: Category = {
        category_name: values.category_name,
        description: values.description,
        isActive: values.isActive === 'true',
        created_at: values.created_at
      } as Category;

      if (isEdit) {
        updateCategory({ ...payload, id: selected?.id! });
      } else {
        createCategory(payload);
      }
    }
  });

  // ✅ handleClose will also reset form
  const handleClose = () => {
    setOpen(false);
    setSelected(null);
    formik.resetForm();
  };

  const { mutate: createCategory, isPending: isCreating } = useMutation({
    mutationFn: createCategoryFn,
    onSuccess: async res => {
      toast.success(res.message || 'Category created successfully!');
      handleClose();
      await client.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: err => {
      toast.error(err.message || 'Failed to create category!');
    }
  });

  const { mutate: updateCategory, isPending: isUpdating } = useMutation({
    mutationFn: updateCategoryFn,
    onSuccess: async res => {
      toast.success(res.message || 'Category updated successfully!');
      handleClose();
      await client.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: err => {
      toast.error(err.message || 'Failed to update category!');
    }
  });

  return (
    <Modal open={open} onClose={handleClose}>
      <ModalDialog size="md" sx={{ padding: '1rem' }} component={Sheet} className="!w-[90%] sm:!w-[500px]">
        <div className="flex justify-between items-center">
          <div>
            <p className="text-lg font-semibold">{isEdit ? 'Edit Category' : 'Create Category'}</p>
            <p className="text-sm text-gray-500">Fill in the category details below.</p>
          </div>
          <ModalClose onClick={handleClose} />
        </div>

        <form onSubmit={formik.handleSubmit} className="mt-4">
          {/* Category Name */}
          <div className="flex flex-col gap-1 mb-3">
            <label className="text-sm font-medium">Category Name</label>
            <input
              type="text"
              name="category_name"
              value={formik.values.category_name}
              onChange={formik.handleChange}
              className="border rounded-md px-3 py-2"
              placeholder="Enter category name"
              required
            />
          </div>

          {/* Description */}
          <div className="flex flex-col gap-1 mb-3">
            <div className="flex justify-between items-center">
              <label className="text-sm font-medium">Description</label>
              <span className={`text-xs ${formik.values.description.length > 150 ? 'text-red-500' : 'text-gray-500'}`}>
                {formik.values.description.length}/150
              </span>
            </div>
            <textarea
              name="description"
              value={formik.values.description}
              onChange={e => {
                // Allow only first 150 characters
                if (e.target.value.length <= 150) {
                  formik.handleChange(e);
                }
              }}
              onBlur={formik.handleBlur}
              className={`border rounded-md px-3 py-2 resize-none ${
                formik.touched.description && formik.errors.description
                  ? 'border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500'
                  : 'focus:outline-none focus:ring-2 focus:ring-blue-500'
              }`}
              placeholder="Enter category description (max 150 characters)"
              rows={3}
              maxLength={150}
            />
            {formik.touched.description && formik.errors.description && (
              <p className="text-red-500 text-xs mt-1">{formik.errors.description}</p>
            )}
          </div>

          {/* Status */}
          <div className="flex flex-col gap-1 mb-3">
            <label className="text-sm font-medium">Status</label>
            <select
              name="isActive"
              value={formik.values.isActive}
              onChange={formik.handleChange}
              className="border rounded-md px-3 py-2"
            >
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>

          {/* Created At */}
          <div className="flex flex-col gap-1 mb-3">
            <label className="text-sm font-medium">Created At</label>
            <input
              type="text"
              name="created_at"
              value={formik.values.created_at}
              disabled
              className="border rounded-md px-3 py-2 bg-gray-100 cursor-not-allowed"
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-5">
            <Button color="neutral" onClick={handleClose}>
              Cancel
            </Button>
            <Button disabled={isEdit ? isUpdating : isCreating} color="primary" type="submit">
              {isEdit ? (isUpdating ? 'Updating...' : 'Update') : isCreating ? 'Creating...' : 'Create'}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </Modal>
  );
};

export default ManageCategory;
