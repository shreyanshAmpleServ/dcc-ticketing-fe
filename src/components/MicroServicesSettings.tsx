import { Button, Chip, Input, Modal, ModalClose, ModalDialog, Sheet } from '@mui/joy';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import PopConfirm from 'components/PopConfirm';
import { useAuth } from 'context/AuthContext';
import { Edit, Eye, Plus, Search, ShieldCheck, Trash2, Zap } from 'lucide-react';
import React, { useState } from 'react';
import toast from 'react-hot-toast';
import {
  createMicroServiceFn,
  deleteMicroServiceFn,
  microServicesFn,
  updateMicroServiceFn
} from 'services/MicroService';
import CustomTable, { CustomTableColumn } from 'shared/CustomTable';
import SignatureEditor from 'shared/SignatureEditor';
import { MicroService } from 'types';
import { isAdminUser } from 'utils/isAdminUser';
import { sanitizeHtml } from 'utils/sanitizeHtml';

const stripHtml = (html: string) =>
  (html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const hasDescriptionContent = (html: string) =>
  Boolean(stripHtml(html)) || /<(img|table|hr)\b/i.test(html || '');

const MicroServicesSettings: React.FC = () => {
  const queryClient = useQueryClient();
  const { user: authUser } = useAuth();
  const isAdmin = isAdminUser(authUser);

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MicroService | null>(null);
  const [previewItem, setPreviewItem] = useState<MicroService | null>(null);

  const [serviceName, setServiceName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  const { data, isLoading } = useQuery({
    queryKey: ['micro-services', page, limit, search],
    queryFn: () => microServicesFn({ page, limit, search: search.trim() || undefined })
  });

  const items: MicroService[] = data?.data || [];
  const pagination = data?.pagination;

  const resetForm = () => {
    setEditingItem(null);
    setServiceName('');
    setCategory('');
    setDescription('');
    setIsActive(true);
  };

  const openCreateModal = () => {
    if (!isAdmin) return;
    resetForm();
    setModalOpen(true);
  };

  const openEditModal = (item: MicroService) => {
    if (!isAdmin) return;
    setEditingItem(item);
    setServiceName(item.service_name || '');
    setCategory(item.category || '');
    setDescription(item.description || '');
    setIsActive(item.is_active ?? true);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    resetForm();
  };

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['micro-services'] });
  };

  const { mutate: createService, isPending: isCreating } = useMutation({
    mutationFn: createMicroServiceFn,
    onSuccess: res => {
      toast.success(res.message || 'Micro service created');
      closeModal();
      invalidateAll();
    }
  });

  const { mutate: updateService, isPending: isUpdating } = useMutation({
    mutationFn: updateMicroServiceFn,
    onSuccess: res => {
      toast.success(res.message || 'Micro service updated');
      closeModal();
      invalidateAll();
    }
  });

  const { mutate: deleteService, isPending: isDeleting } = useMutation({
    mutationFn: deleteMicroServiceFn,
    onSuccess: res => {
      toast.success(res.message || 'Micro service deleted');
      invalidateAll();
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      toast.error('Only Admin users can create or update micro services');
      return;
    }

    const cleanName = serviceName.trim();
    if (!cleanName) {
      toast.error('Service name is required');
      return;
    }

    if (!hasDescriptionContent(description)) {
      toast.error('Reply description is required');
      return;
    }

    if (editingItem) {
      updateService({
        id: editingItem.id,
        service_name: cleanName,
        category: category.trim(),
        description,
        is_active: isActive
      });
    } else {
      createService({
        service_name: cleanName,
        category: category.trim(),
        description,
        is_active: isActive
      });
    }
  };

  const columns: CustomTableColumn<MicroService>[] = [
    {
      key: 'service_name',
      dataIndex: 'service_name',
      title: 'SERVICE NAME',
      sortable: true,
      render: (_: any, record: MicroService) => (
        <div className="space-y-0.5">
          <div className="font-semibold text-gray-900 text-sm">{record.service_name}</div>
          {record.category && (
            <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
              {record.category}
            </span>
          )}
        </div>
      )
    },
    {
      key: 'description',
      dataIndex: 'description',
      title: 'STORED REPLY DESCRIPTION',
      render: (_: any, record: MicroService) => {
        const preview = stripHtml(record.description);
        return (
          <div className="max-w-md text-xs sm:text-sm text-gray-600 line-clamp-2">
            {preview || (/<img\s/i.test(record.description) ? '[Formatted Reply / Image]' : '—')}
          </div>
        );
      }
    },
    {
      key: 'is_active',
      dataIndex: 'is_active',
      title: 'STATUS',
      render: (_: any, record: MicroService) => (
        <Chip size="sm" variant="soft" color={record.is_active ? 'success' : 'neutral'}>
          {record.is_active ? 'Active' : 'Inactive'}
        </Chip>
      )
    },
    {
      key: 'actions',
      dataIndex: 'id',
      title: 'ACTIONS',
      align: 'right',
      render: (_: any, record: MicroService) => (
        <div className="inline-flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={e => {
              e.stopPropagation();
              setPreviewItem(record);
            }}
            className="p-1.5 rounded-md text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors"
            title="Preview stored reply description"
          >
            <Eye className="h-4 w-4" />
          </button>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  openEditModal(record);
                }}
                className="p-1.5 rounded-md text-blue-600 hover:bg-blue-50 transition-colors"
                title="Edit micro service"
              >
                <Edit className="h-4 w-4" />
              </button>

              <PopConfirm
                title="Delete Micro Service"
                description={`Are you sure you want to delete "${record.service_name}"?`}
                okText="Delete"
                cancelText="Cancel"
                onConfirm={() => deleteService(record.id)}
              >
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={e => e.stopPropagation()}
                  className="p-1.5 rounded-md text-red-600 hover:bg-red-50 transition-colors"
                  title="Delete micro service"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </PopConfirm>
            </>
          )}
        </div>
      )
    }
  ];

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 lg:col-span-2 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-indigo-600" />
            <h2 className="text-lg font-semibold text-gray-900">
              Micro Services (Quick Reply Templates)
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Pre-defined reply templates stored here can be selected by any user in Ticket Details to auto-fill comments and replies.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!isAdmin ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-medium border border-slate-200">
              <ShieldCheck className="h-3.5 w-3.5 text-slate-500" />
              Read-only (Admin managed)
            </span>
          ) : (
            <Button
              size="sm"
              startDecorator={<Plus size={16} />}
              onClick={openCreateModal}
            >
              Add Micro Service
            </Button>
          )}
        </div>
      </div>

      {/* Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input
          placeholder="Search micro services by name, category or description..."
          value={search}
          onChange={e => {
            setSearch(e.target.value);
            setPage(1);
          }}
          startDecorator={<Search size={16} />}
          sx={{ width: { xs: '100%', sm: '360px' } }}
        />
        <span className="text-xs text-gray-500">
          {pagination?.total_count ?? items.length} template{(pagination?.total_count ?? items.length) === 1 ? '' : 's'}
        </span>
      </div>

      {/* Table */}
      <CustomTable
        columns={columns}
        dataSource={items}
        rowKey="id"
        loading={isLoading}
        pagination={{
          current: pagination?.current_page || 1,
          pageSize: limit,
          total: pagination?.total_count || 0,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 30, 50, 100],
          onChange: (p, l) => {
            setPage(p);
            setLimit(l);
          }
        }}
      />

      {/* Create / Edit Modal (Admin Only) */}
      <Modal open={modalOpen} onClose={closeModal}>
        <ModalDialog
          size="lg"
          component={Sheet}
          className="lg:!w-[58%] !w-[94%] max-h-[90vh] overflow-y-auto"
          sx={{ p: 2.5 }}
        >
          <div className="flex items-center justify-between border-b border-gray-100 pb-3 mb-3">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">
                {editingItem ? 'Edit Micro Service' : 'Create Micro Service'}
              </h3>
              <p className="text-xs text-gray-500">
                Configure a reusable reply template that agents and users can select inside Ticket Details.
              </p>
            </div>
            <ModalClose onClick={closeModal} />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Service Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={serviceName}
                  onChange={e => setServiceName(e.target.value)}
                  placeholder="e.g., Password Reset Instructions"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Category (Optional)
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  placeholder="e.g., General, Server, Access"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <SignatureEditor
                value={description}
                onChange={setDescription}
                label="Reply Description *"
                placeholder="Write the pre-defined reply message (supports formatting, lists, links, images, or HTML source)..."
                helperText="When selected in Ticket Details, this description will auto-fill into the comment/reply box."
              />
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={e => setIsActive(e.target.checked)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-sm text-gray-700 font-medium">
                Active (available in Ticket Details quick reply list)
              </span>
            </label>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-gray-100">
              <Button color="neutral" variant="soft" onClick={closeModal}>
                Cancel
              </Button>
              <Button type="submit" disabled={isCreating || isUpdating}>
                {editingItem
                  ? isUpdating
                    ? 'Updating...'
                    : 'Update Micro Service'
                  : isCreating
                    ? 'Creating...'
                    : 'Create Micro Service'}
              </Button>
            </div>
          </form>
        </ModalDialog>
      </Modal>

      {/* Read-Only Preview Modal */}
      <Modal open={Boolean(previewItem)} onClose={() => setPreviewItem(null)}>
        <ModalDialog
          size="md"
          component={Sheet}
          className="lg:!w-[48%] !w-[92%] max-h-[85vh] overflow-y-auto"
          sx={{ p: 2.5 }}
        >
          <div className="flex items-center justify-between border-b border-gray-100 pb-3 mb-3">
            <div>
              <h3 className="text-base font-semibold text-gray-900">
                {previewItem?.service_name}
              </h3>
              {previewItem?.category && (
                <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                  {previewItem.category}
                </span>
              )}
            </div>
            <ModalClose onClick={() => setPreviewItem(null)} />
          </div>

          <div
            className="prose prose-sm max-w-none p-3.5 rounded-lg border border-gray-200 bg-gray-50/70 text-sm text-gray-800"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(previewItem?.description) }}
          />

          <div className="flex justify-end pt-3">
            <Button color="neutral" variant="soft" onClick={() => setPreviewItem(null)}>
              Close
            </Button>
          </div>
        </ModalDialog>
      </Modal>
    </div>
  );
};

export default MicroServicesSettings;
