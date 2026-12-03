import React, { useState, useRef, useEffect } from 'react';
import { FormikProps } from 'formik';

interface SelectOption {
  value: string | number;
  label: string;
  disabled?: boolean;
}

interface CustomSearchAndSelectProps {
  name: string;
  formik: FormikProps<any>;
  onChange?: (value: string | number) => void;
  label?: string;
  required?: boolean;
  helperText?: string;
  fullWidth?: boolean;
  placeholder?: string;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  options: SelectOption[];
  onSearch?: (query: string) => void;
  className?: string;
  isClearable?: boolean; // ✅ ADD THIS
}

const sizeClasses = {
  sm: 'px-2 py-1 text-sm',
  md: 'px-3 py-1.5 text-base',
  lg: 'px-4 py-3 text-lg'
};

const CustomSearchAndSelect: React.FC<CustomSearchAndSelectProps> = ({
  name,
  formik,
  label,
  required = false,
  onChange,
  helperText,
  fullWidth = true,
  placeholder = '',
  disabled = false,
  size = 'md',
  options,
  onSearch,
  className = '',
  isClearable
}) => {
  const value = formik.values[name] ?? '';
  const error = formik.errors[name];
  const touched = formik.touched[name];
  const hasError = Boolean(touched && error);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [filtered, setFiltered] = useState<SelectOption[]>(options);

  const containerRef = useRef<HTMLDivElement>(null);

  // filter options on query change
  useEffect(() => {
    const lower = query.trim().toLowerCase();
    const result = lower
      ? options.filter(opt => opt.label.toLowerCase().includes(lower))
      : options;
    setFiltered(result);
    onSearch && onSearch(query);
  }, [query, options, onSearch]);

  // click outside to close
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setQuery(value ? (options.find(o => o.value === value)?.label ?? '') : '');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [value, options]);

  // const selectOption = (opt: SelectOption) => {
  //   formik.setFieldValue(name, opt.value, true);
  //   formik.setFieldTouched(name, true, true);
  //   setQuery(opt.label);
  //   setOpen(false);
  // };

  const handleClear = async () => {
    setQuery('');
    setOpen(false);

    await formik.setFieldValue(name, '', true);
    await formik.validateField(name);

    onChange?.(''); // notify parent (filter reset)
  };
  const selectOption = async (opt: SelectOption) => {
    setQuery(opt.label);
    setOpen(false);

    // Set value with validation enabled
    await formik.setFieldValue(name, opt.value, true);

    // Manually trigger validation to ensure error clears
    await formik.validateField(name);
    onChange?.(opt.value);
  };

  return (
    <div ref={containerRef} className={`mb-0 ${fullWidth ? 'w-full' : 'inline-block'} ${className}`}>
      {label && (
        <label className="block mb-1.5 font-medium text-sm text-gray-700">
          {label}
          {required && <span className="text-red-500 ml-1">*</span>}
        </label>
      )}

      <div className="relative">
        <input
          type="text"
          id={name}
          name={name}
          value={open ? query : value ? options.find(o => o.value === value)?.label : query}
          onFocus={() => setOpen(true)}
          onChange={e => {
            setQuery(e.target.value);
            formik.setFieldValue(name, '', false);
            setOpen(true);
          }}
          disabled={disabled}
          placeholder={placeholder || `Search ${label?.toLowerCase()}`}
          className={[
            'w-full appearance-none rounded-md pr-10',
            sizeClasses[size],
            'border',
            hasError ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500',
            disabled ? 'bg-gray-200 cursor-not-allowed' : 'bg-white',
            'focus:outline-none focus:ring-1'
          ].join(' ')}
          autoComplete="off"
        />
        {isClearable && value && !disabled && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-8 top-2 text-gray-400 hover:text-gray-600 focus:outline-none"
            aria-label="Clear selection"
          >
            ✕
          </button>
        )}
        {/* Dropdown arrow */}
        <span className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
          <svg
            className={`h-5 w-5 text-gray-400 transform transition-transform ${open ? 'rotate-180' : ''}`}
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </span>

        {/* Options dropdown */}
        {open && (
          <ul className="fixed z-10 mt-1  bg-white border border-gray-300 rounded-md max-h-60 overflow-y-auto shadow-lg">
            {filtered.length > 0 ? (
              filtered.map(opt => (
                <li
                  key={opt.value}
                  onClick={() => selectOption(opt)}
                  className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100"
                >
                  {opt.label}
                </li>
              ))
            ) : (
              <li className="px-3 py-2 text-base text-gray-500 italic">No results found</li>
            )}
          </ul>
        )}
      </div>

      {(hasError || helperText) && (
        <p className={`mt-1 text-sm ${hasError ? 'text-red-600' : 'text-gray-500'}`}>
          {hasError ? String(error) : helperText}
        </p>
      )}
    </div>
  );
};

export default CustomSearchAndSelect;
