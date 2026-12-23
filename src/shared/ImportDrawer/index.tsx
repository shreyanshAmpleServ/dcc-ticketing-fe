import { Drawer } from '@mui/joy';
import { FileSpreadsheet, Inbox, Info, Trash2, X } from 'lucide-react';
import React, { useRef, useState } from 'react';

export interface ImportDrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  instructions?: string;
  templateTitle?: string;
  templateSubtitle?: string;
  onDownloadTemplate?: () => void;
  onImport: (file: File) => Promise<void> | void;
  accept?: string;
  supportText?: string;
  isImporting?: boolean;
  importButtonText?: string;
}

const ImportDrawer: React.FC<ImportDrawerProps> = ({
  open,
  onClose,
  title = 'Import Data',
  instructions = 'Upload an Excel or CSV file to import multiple records. Download the sample file to see the required format.',
  templateTitle = 'Download Template',
  templateSubtitle = 'Get the Excel template with required columns and sample data',
  onDownloadTemplate,
  onImport,
  accept = '.xlsx,.xls,.csv',
  supportText = 'Support for Excel (.xlsx, .xls)',
  isImporting = false,
  importButtonText = 'Import'
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleClose = () => {
    if (isImporting) return;
    setSelectedFile(null);
    setIsDragging(false);
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleImportClick = async () => {
    if (!selectedFile || isImporting) return;
    await onImport(selectedFile);
  };

  return (
    <Drawer
      open={open}
      onClose={handleClose}
      anchor="right"
      size="md"
      slotProps={{
        content: {
          sx: {
            width: { xs: '100%', sm: 480 },
            maxWidth: '100vw',
            bgcolor: 'background.surface',
            p: 0,
            display: 'flex',
            flexDirection: 'column'
          }
        }
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
        <h2 className="text-base font-semibold text-gray-900">{title}</h2>
        <button
          type="button"
          onClick={handleClose}
          disabled={isImporting}
          aria-label="Close"
          className="p-1 rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors disabled:opacity-50"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
        {/* Import Instructions */}
        <div className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50/70 p-4">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white mt-0.5">
            <Info className="h-3.5 w-3.5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-gray-900">Import Instructions</h3>
            <p className="text-xs leading-relaxed text-gray-600">{instructions}</p>
          </div>
        </div>

        {/* Download Template */}
        {onDownloadTemplate && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-emerald-600">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-gray-900">{templateTitle}</h3>
                <p className="text-xs text-gray-500 truncate">{templateSubtitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDownloadTemplate}
              className="shrink-0 rounded-md bg-[#1e40af] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1e3a8a] transition-colors"
            >
              Download
            </button>
          </div>
        )}

        {/* Upload File */}
        <div className="rounded-lg border border-gray-200 bg-white p-4 space-y-3">
          <h3 className="text-sm font-semibold text-gray-900">Upload File</h3>

          <input
            ref={fileInputRef}
            type="file"
            accept={accept}
            onChange={handleFileChange}
            className="hidden"
          />

          {!selectedFile ? (
            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              className={`flex flex-col items-center justify-center rounded-lg border border-dashed px-4 py-10 text-center cursor-pointer transition-colors ${
                isDragging
                  ? 'border-blue-500 bg-blue-50/50'
                  : 'border-gray-300 bg-gray-50/60 hover:border-blue-400 hover:bg-gray-50'
              }`}
            >
              <Inbox className="h-9 w-9 text-slate-400 mb-3" />
              <p className="text-sm font-medium text-gray-800">
                Click or drag file to this area to upload
              </p>
              <p className="text-xs text-gray-400 mt-1">{supportText}</p>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50/40 px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <FileSpreadsheet className="h-5 w-5 shrink-0 text-emerald-600" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{selectedFile.name}</p>
                  <p className="text-xs text-gray-500">
                    {(selectedFile.size / 1024).toFixed(1)} KB
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedFile(null)}
                disabled={isImporting}
                aria-label="Remove file"
                className="p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 bg-white">
        <button
          type="button"
          onClick={handleClose}
          disabled={isImporting}
          className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleImportClick}
          disabled={!selectedFile || isImporting}
          className="rounded-md bg-[#1e40af] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1e3a8a] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isImporting ? 'Importing...' : importButtonText}
        </button>
      </div>
    </Drawer>
  );
};

export default ImportDrawer;
