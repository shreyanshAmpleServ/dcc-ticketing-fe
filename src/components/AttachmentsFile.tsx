import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, ExternalLink, FileText, Image as ImageIcon, Paperclip, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { deleteTicketAttachmentFn } from 'services/Ticket';
import Loader from '../components/Loader';
import PopConfirm from './PopConfirm';

interface TicketAttachmentsCardProps {
  ticketId: number | { id?: number; status?: string };
  baseUrl?: string;
  attachments?: any[];
  isLoading: boolean;
  canDelete?: boolean;
  onPreviewImage?: (url: string) => void;
}

const isImageFile = (fileName = '', contentType = '') =>
  contentType.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|svg|bmp)$/i.test(fileName);

export const TicketAttachmentsCard: React.FC<TicketAttachmentsCardProps> = ({
  attachments = [],
  isLoading,
  canDelete = true,
  onPreviewImage
}) => {
  const queryClient = useQueryClient();
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});

  const { mutate: deleteAttachment, isPending: isDeleting } = useMutation({
    mutationFn: (id: number) => deleteTicketAttachmentFn(id),
    onSuccess: () => {
      queryClient.refetchQueries({ queryKey: ['tickets-details'] });
    }
  });

  const handleDownload = async (url: string, fallbackName: string) => {
    const fileName = fallbackName || url.split('/').pop()?.split('?')[0] || 'attachment';
    try {
      const fetchResponse = await fetch(url);
      const blob = await fetchResponse.blob();
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href);
    } catch {
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      link.target = '_blank';
      link.click();
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Paperclip className="h-4 w-4 text-slate-500" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Ticket Files
          </h3>
        </div>
        {attachments?.length > 0 && (
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
            {attachments.length}
          </span>
        )}
      </div>

      <div className="max-h-[260px] overflow-y-auto flex flex-col gap-2 pr-1">
        {isLoading ? (
          <div className="h-[90px] flex justify-center items-center">
            <Loader variant="dots" size="sm" text="Loading attachments..." minHeight="py-12" />
          </div>
        ) : !attachments || attachments.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-4">No additional attachments.</p>
        ) : (
          attachments.map((file: any) => {
            const fileUrl = file.file_path || null;
            const displayName = file.file_name || file.original_file_name || 'Attachment';
            const extension = (file.original_file_name || file.file_name || '')
              .split('.')
              .pop()
              ?.toUpperCase()
              ?.slice(0, 4);
            const showAsImage =
              Boolean(fileUrl) &&
              !failedImages[file.id] &&
              isImageFile(file.original_file_name || file.file_name || fileUrl, file.content_type || '');

            return (
              <div
                key={file.id}
                className="w-full flex items-center gap-2.5 border border-slate-200 rounded-lg p-2 bg-slate-50/50 hover:bg-white hover:border-slate-300 transition-all group"
              >
                <button
                  type="button"
                  onClick={() => {
                    if (showAsImage && onPreviewImage && fileUrl) {
                      onPreviewImage(fileUrl);
                    } else if (fileUrl) {
                      window.open(fileUrl, '_blank', 'noopener,noreferrer');
                    }
                  }}
                  className="w-9 h-9 shrink-0 flex items-center justify-center rounded-md border border-slate-200 bg-white overflow-hidden"
                  title={showAsImage ? 'Click to preview image' : 'Open file'}
                >
                  {showAsImage ? (
                    <img
                      src={fileUrl}
                      alt={displayName}
                      className="w-full h-full object-cover"
                      onError={() => setFailedImages(prev => ({ ...prev, [file.id]: true }))}
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-slate-500">
                      {extension ? (
                        <span className="text-[9px] font-bold tracking-tight text-blue-600">{extension}</span>
                      ) : (
                        <FileText size={15} />
                      )}
                    </div>
                  )}
                </button>

                <div className="flex flex-col flex-1 min-w-0">
                  <p className="text-xs font-medium text-slate-800 truncate" title={displayName}>
                    {displayName}
                  </p>
                  <div className="flex items-center text-[11px] text-slate-400 gap-2">
                    {file.file_size ? (
                      <span>
                        {file.file_size > 1024 * 1024
                          ? `${(file.file_size / (1024 * 1024)).toFixed(2)} MB`
                          : `${Math.max(1, Math.round(file.file_size / 1024))} KB`}
                      </span>
                    ) : null}
                    {file.created_at && <span>{new Date(file.created_at).toLocaleDateString()}</span>}
                  </div>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  {showAsImage && onPreviewImage && fileUrl && (
                    <button
                      type="button"
                      onClick={() => onPreviewImage(fileUrl)}
                      className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                      title="Preview"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {fileUrl && (
                    <>
                      <a
                        href={fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
                        title="Open in new tab"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleDownload(fileUrl, file.original_file_name || displayName)}
                        className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
                        title="Download"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                  {canDelete && file.id && (
                    <PopConfirm
                      title="Delete attachment"
                      description={`Delete "${displayName}" permanently?`}
                      okText="Delete"
                      cancelText="Cancel"
                      disabled={isDeleting}
                      onConfirm={() => deleteAttachment(Number(file.id))}
                    >
                      <button
                        type="button"
                        disabled={isDeleting}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                        title="Delete attachment"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </PopConfirm>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
