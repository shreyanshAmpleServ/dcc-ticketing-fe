import React, { useEffect, useRef, useState } from 'react';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { Code2, Eye, Maximize2, RotateCcw } from 'lucide-react';
import { sanitizeHtml } from 'utils/sanitizeHtml';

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
  const [selectedImg, setSelectedImg] = useState<HTMLImageElement | null>(null);
  const [imgWidth, setImgWidth] = useState<string>('');
  const editorContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (mode !== 'visual') {
      setSelectedImg(null);
    }
  }, [mode]);

  useEffect(() => {
    const container = editorContainerRef.current;
    if (!container || mode !== 'visual') return;

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target && target.tagName === 'IMG') {
        const img = target as HTMLImageElement;
        setSelectedImg(img);
        const currentW = img.getAttribute('width') || img.style.width?.replace('px', '') || String(img.clientWidth || '');
        setImgWidth(currentW.replace(/[^0-9]/g, ''));
      } else if (!target.closest('[data-img-resize-toolbar]')) {
        setSelectedImg(null);
      }
    };

    container.addEventListener('click', handleClick);
    return () => container.removeEventListener('click', handleClick);
  }, [mode]);

  const applyImageWidth = (newWidthPx: number | null) => {
    if (!selectedImg || !editorContainerRef.current) return;
    if (newWidthPx === null) {
      selectedImg.removeAttribute('width');
      selectedImg.removeAttribute('height');
      selectedImg.style.width = '';
      selectedImg.style.height = '';
      setImgWidth('');
    } else {
      const clamped = Math.max(24, Math.min(1200, newWidthPx));
      selectedImg.setAttribute('width', String(clamped));
      selectedImg.removeAttribute('height');
      selectedImg.style.width = `${clamped}px`;
      selectedImg.style.height = 'auto';
      selectedImg.style.maxWidth = '100%';
      setImgWidth(String(clamped));
    }
    const qlEditor = editorContainerRef.current.querySelector('.ql-editor');
    if (qlEditor) {
      onChange(qlEditor.innerHTML);
    }
  };

  const applyImagePercent = (percent: number) => {
    if (!selectedImg || !editorContainerRef.current) return;
    const qlEditor = editorContainerRef.current.querySelector('.ql-editor') as HTMLElement | null;
    const baseWidth = selectedImg.naturalWidth || qlEditor?.clientWidth || 600;
    const targetPx = Math.round((baseWidth * percent) / 100);
    applyImageWidth(targetPx);
  };

  if (disabled) {
    return (
      <div className="space-y-1.5">
        {label && <label className="block text-sm font-medium text-gray-700">{label}</label>}
        <div className="w-full min-h-[72px] px-3 py-2.5 border border-gray-200 rounded-md bg-gray-50 text-sm text-gray-700 overflow-x-auto">
          {value && value.replace(/<[^>]*>/g, '').trim() || /<img\s/i.test(value || '') ? (
            <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: sanitizeHtml(value) }} />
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
        <div ref={editorContainerRef} className="relative rounded-md border border-gray-300 bg-white overflow-hidden">
          <ReactQuill
            theme="snow"
            value={value || ''}
            onChange={val => onChange(val)}
            modules={SIGNATURE_MODULES}
            formats={SIGNATURE_FORMATS}
            placeholder={placeholder}
          />
          {selectedImg && (
            <div
              data-img-resize-toolbar
              className="flex flex-wrap items-center gap-2 px-3 py-2 bg-slate-50 border-t border-gray-200 text-xs"
            >
              <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                <Maximize2 className="h-3.5 w-3.5 text-blue-600" />
                Resize Image:
              </span>
              {[25, 50, 75, 100].map(pct => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => applyImagePercent(pct)}
                  className="px-2 py-0.5 rounded border border-gray-300 bg-white hover:bg-blue-50 hover:border-blue-400 text-slate-700 font-medium transition-colors"
                >
                  {pct}%
                </button>
              ))}
              <div className="flex items-center gap-1 ml-1">
                <input
                  type="number"
                  min={24}
                  max={1200}
                  value={imgWidth}
                  onChange={e => setImgWidth(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const parsed = parseInt(imgWidth, 10);
                      if (!isNaN(parsed)) applyImageWidth(parsed);
                    }
                  }}
                  placeholder="px"
                  className="w-16 px-1.5 py-0.5 border border-gray-300 rounded text-xs bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <span className="text-gray-500">px</span>
                <button
                  type="button"
                  onClick={() => {
                    const parsed = parseInt(imgWidth, 10);
                    if (!isNaN(parsed)) applyImageWidth(parsed);
                  }}
                  className="px-2 py-0.5 rounded bg-blue-600 text-white hover:bg-blue-700 font-medium transition-colors"
                >
                  Apply
                </button>
              </div>
              <button
                type="button"
                onClick={() => applyImageWidth(null)}
                title="Reset to original size"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-gray-300 bg-white hover:bg-gray-100 text-slate-600 ml-auto transition-colors"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>
          )}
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
              <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: sanitizeHtml(value) }} />
            </div>
          )}
        </div>
      )}

      {helperText && <p className="text-xs text-gray-500">{helperText}</p>}
    </div>
  );
};

export default SignatureEditor;
