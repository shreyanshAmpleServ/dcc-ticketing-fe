// import React, { useState } from 'react';
// import { ChevronDown } from 'lucide-react';

// interface InlineSelectBadgeProps {
//   value: string;
//   options: string[];
//   disabled?: boolean;
//   className?: string;
//   onChange: (val: string) => void;
// }

// const InlineSelectBadge: React.FC<InlineSelectBadgeProps> = ({ value, options, disabled, className, onChange }) => {
//   const [open, setOpen] = useState(false);

//   return (
//     <div className="relative inline-block">
//       <button
//         type="button"
//         disabled={disabled}
//         onClick={() => setOpen(o => !o)}
//         className={`inline-flex items-center gap-1 px-3 py-1 rounded-full border text-xs font-semibold ${className} ${
//           disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
//         }`}
//       >
//         {value}
//         {!disabled && <ChevronDown size={14} />}
//       </button>

//       {open && !disabled && (
//         <div className="absolute z-50 mt-1 w-48 bg-white border rounded-md shadow-lg">
//           {options.map((opt: any) => (
//             <button
//               key={opt}
//               onClick={() => {
//                 onChange(opt);
//                 setOpen(false);
//               }}
//               className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-100 ${
//                 opt === value ? 'bg-gray-50 font-medium' : ''
//               }`}
//             >
//               {opt}
//             </button>
//           ))}
//         </div>
//       )}
//     </div>
//   );
// };

// export default InlineSelectBadge;
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

interface InlineSelectBadgeProps {
  value: string;
  options?: string[];
  disabled?: boolean;
  className?: string;
  align?: 'left' | 'right';
  onChange: (val: string) => void;
}

const InlineSelectBadge: React.FC<InlineSelectBadgeProps> = ({
  value,
  options = [],
  disabled,
  className,
  align = 'left',
  onChange
}) => {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const menuWidth = 224; // w-56
    const rawLeft = align === 'right' ? rect.right - menuWidth : rect.left;
    const maxLeft = Math.max(8, window.innerWidth - menuWidth - 8);
    const left = Math.min(Math.max(8, rawLeft), maxLeft);
    const top = rect.bottom + 6;
    setMenuPos({ top, left });
  }, [align]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!dropdownRef.current || !dropdownRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };

    if (open) {
      updatePosition();
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('scroll', updatePosition, true);
      window.addEventListener('resize', updatePosition);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [open, updatePosition]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(o => !o)}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap transition-all ${className} ${disabled ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer hover:brightness-95 active:scale-[0.98]'
          }`}
      >
        <span>{value || '—'}</span>
        {!disabled && <ChevronDown size={13} className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />}
      </button>

      {open && !disabled && options.length > 0 &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{ top: menuPos.top, left: menuPos.left }}
            className="fixed z-50 w-56 max-h-60 overflow-y-auto bg-white border border-slate-200 rounded-lg shadow-xl py-1"
          >
            {options.map(opt => {
              const isSelected = opt === value;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    onChange(opt);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 text-left px-3 py-2 text-xs sm:text-sm transition-colors hover:bg-slate-50 ${isSelected ? 'bg-blue-50/70 text-blue-700 font-semibold' : 'text-slate-700'
                    }`}
                >
                  <span className="truncate">{opt}</span>
                  {isSelected && <Check size={14} className="text-blue-600 shrink-0" />}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
};

export default InlineSelectBadge;
