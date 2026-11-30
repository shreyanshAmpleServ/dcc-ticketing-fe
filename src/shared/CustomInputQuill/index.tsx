import FormControl from '@mui/joy/FormControl';
import FormHelperText from '@mui/joy/FormHelperText';
import FormLabel from '@mui/joy/FormLabel';
import { FormikProps } from 'formik';
import React, { useEffect, useRef } from 'react';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';

interface QuillFieldProps {
  name: string;
  formik: FormikProps<any>;
  label: string;
  required?: boolean;
  placeholder?: string;
  helperText?: string;
  fullWidth?: boolean;
  disabled?: boolean;
  modules?: Record<string, any>;
  formats?: string[];
  style?: React.CSSProperties;
}

const DEFAULT_MODULES = {
  toolbar: [
    [{ header: [1, 2, 3, false] }],
    ['bold', 'italic', 'underline', 'strike'],
    [{ list: 'ordered' }, { list: 'bullet' }],
    ['link', 'image'],
    ['clean']
  ]
};

const DEFAULT_FORMATS = ['header', 'bold', 'italic', 'underline', 'strike', 'list', 'bullet', 'link', 'image'];

const QuillField: React.FC<QuillFieldProps> = ({
  name,
  formik,
  label,
  required = false,
  placeholder = '',
  helperText,
  fullWidth = true,
  disabled = false,
  modules = DEFAULT_MODULES,
  formats = DEFAULT_FORMATS,
  style
}) => {
  const editorRef = useRef<ReactQuill>(null);
  const touched = formik.touched[name];
  const error = formik.errors[name];
  const hasError = Boolean(touched && error);

  // Sync initial value into Quill on mount
  useEffect(() => {
    if (editorRef.current && formik.values[name] !== undefined) {
      editorRef.current
        .getEditor()
        .setContents(editorRef.current.getEditor().clipboard.convert(formik.values[name] || ''));
    }
  }, []); // only on mount

  const handleChange = (content: string) => {
    if (formik) {
      formik.setFieldValue(name, content, true);
    }
  };

  //   const handleBlur = () => {
  //     formik.setFieldTouched(name, true, true);
  //   };

  return (
    <FormControl
      className="!mt-3"
      required={required}
      error={hasError}
      disabled={disabled}
      sx={{ width: fullWidth ? '100%' : 'auto' }}
    >
      <FormLabel className="!text-black ">
        {label}
        {/* {required && <span style={{ color: 'var(--joy-palette-danger-500)' }}> *</span>} */}
      </FormLabel>

      <div
        style={{
          border: hasError ? '1px solid var(--joy-palette-danger-500)' : '1px solid var(--joy-palette-neutral-300)',
          borderRadius: 4,
          minHeight: 100,
          maxHeight: 300,
          overflow: 'auto',
          backgroundColor: disabled ? 'var(--joy-palette-neutral-100)' : 'white',
          ...style
        }}
      >
        <ReactQuill
          ref={editorRef}
          theme="snow"
          value={formik.values[name]}
          onChange={handleChange}
          //   onBlur={handleBlur}
          placeholder={placeholder}
          modules={modules}
          formats={formats}
          readOnly={disabled}
          style={{ backgroundColor: 'transparent' }}
        />
      </div>

      {(hasError || helperText) && <FormHelperText>{hasError ? String(error) : helperText}</FormHelperText>}
    </FormControl>
  );
};

export default QuillField;
