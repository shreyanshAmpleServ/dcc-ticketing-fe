import React, { useState } from 'react';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { Code2, Eye } from 'lucide-react';

interface SignatureEditorProps {
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
  label?: string;
  helperText?: string;
  placeholder?: string;
}

const SIGNATURE_MODULES = {
  toolbar: [
    [{ size: ['small', false, 'large'] }],
    ['bold', 'italic', 'underline'],
    [{ color: [] }, { background: [] }],
    [{ list: 'ordered' }, { list: 'bullet' }],
    ['link', 'image'],
    ['clean']
  ]
};

const SIGNATURE_FORMATS = [
  'size',
  'bold',
  'italic',
  'underline',
  'color',
  'background',
  'list',
  'bullet',
  'link',
  'image'
];

const SignatureEditor: React.FC<SignatureEditorProps> = ({
  value,
  onChange,
  disabled = false,
  label = 'Email Signature',
  helperText,
  placeholder = 'Write your email signature, paste formatted HTML, or insert a logo image...'
}) => {
  const [mode, setMode] = useState<'visual' | 'html'>('visual');

  if (disabled) {
    return (
      <div className="space-y-1.5">
        {label && <label className="block text-sm font-medium text-gray-700">{label}</label>}
        <div className="w-full min-h-[72px] px-3 py-2.5 border border-gray-200 rounded-md bg-gray-50 text-sm text-gray-700 overflow-x-auto">
          {value && value.replace(/<[^>]*>/g, '').trim() || /<img\s/i.test(value || '') ? (
            <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: value }} />
          ) : (
            <span className="text-gray-400 text-xs">No email signature configured.</span>
          )}
        </div>
        {helperText && <p className="text-xs text-gray-500">{helperText}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        {label && <label className="block text-sm font-medium text-gray-700">{label}</label>}
        <div className="inline-flex rounded-md border border-gray-200 bg-gray-100 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode('visual')}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium transition-colors ${
              mode === 'visual' ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Eye className="h-3 w-3" />
            Visual (Quill)
          </button>
          <button
            type="button"
            onClick={() => setMode('html')}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium transition-colors ${
              mode === 'html' ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Code2 className="h-3 w-3" />
            HTML Source
          </button>
        </div>
      </div>

      {mode === 'visual' ? (
        <div className="rounded-md border border-gray-300 bg-white overflow-hidden">
          <ReactQuill
            theme="snow"
            value={value || ''}
            onChange={val => onChange(val)}
            modules={SIGNATURE_MODULES}
            formats={SIGNATURE_FORMATS}
            placeholder={placeholder}
          />
        </div>
      ) : (
        <div className="space-y-2">
          <textarea
            rows={5}
            value={value || ''}
            onChange={e => onChange(e.target.value)}
            placeholder="<p>Best regards,<br/><strong>Your Name</strong></p>"
            className="w-full px-3 py-2 border border-gray-300 rounded-md font-mono text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {value && (
            <div className="p-2.5 border border-dashed border-gray-300 rounded-md bg-white">
              <span className="block text-[10px] font-semibold uppercase tracking-wide text-gray-400 mb-1">
                Live Preview
              </span>
              <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: value }} />
            </div>
          )}
        </div>
      )}

      {helperText && <p className="text-xs text-gray-500">{helperText}</p>}
    </div>
  );
};

export default SignatureEditor;
