import React from 'react';

interface PrintOptionsModalProps {
  open: boolean;
  includeInternal: boolean;
  onChange: (val: boolean) => void;
  onClose: () => void;
  onPrint: () => void;
}

const PrintOptionsModal: React.FC<PrintOptionsModalProps> = ({ open, includeInternal, onChange, onClose, onPrint }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-xl w-[320px] p-5">
        <h3 className="text-lg font-semibold text-gray-900 mb-3">Print Ticket</h3>

        {/* Options */}
        <div className="space-y-3">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="radio" name="printType" checked={!includeInternal} onChange={() => onChange(false)} />
            <span className="text-sm text-gray-700">Public comments only</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer">
            <input type="radio" name="printType" checked={includeInternal} onChange={() => onChange(true)} />
            <span className="text-sm text-gray-700">Include internal comments</span>
          </label>
        </div>

        {/* Actions */}
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100"
          >
            Cancel
          </button>

          <button
            onClick={onPrint}
            className="px-4 py-2 text-sm rounded-md bg-primary-600 text-white hover:bg-primary-700"
          >
            Print
          </button>
        </div>
      </div>
    </div>
  );
};

export default PrintOptionsModal;
