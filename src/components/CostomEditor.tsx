import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Mention from '@tiptap/extension-mention';
import Image from '@tiptap/extension-image';
import { Bold, Code, Italic, List, ListOrdered, Quote, Redo, Undo } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { mentionSuggestion } from './mentionSuggestion';

interface CustomEditorProps {
  value: string;
  onChange: (text: string, mentions: { id: string; display: string }[]) => void;
  onPasteImage?: (file: File) => void;
  searchUsers: (
    query: string
  ) => Promise<{ id: string; display: string; name?: string; email?: string; avatar?: string }[]>;
  isInternal?: boolean;
  mentionData?: any;
  placeholder?: string;
  onSubmitShortcut?: () => void;
  expanded?: boolean;
  editorHeight?: number | null;
}

export default function CustomEditor({
  value,
  onChange,
  searchUsers,
  isInternal,
  placeholder,
  onSubmitShortcut,
  expanded = false,
  editorHeight = null
}: CustomEditorProps) {
  const isSettingContent = useRef(false);
  const searchUsersRef = useRef(searchUsers);
  searchUsersRef.current = searchUsers;

  const submitShortcutRef = useRef(onSubmitShortcut);
  submitShortcutRef.current = onSubmitShortcut;

  // Keep a stable reference so TipTap suggestion never tears down mid-typing
  const suggestion = useMemo(
    () => mentionSuggestion((query: string) => searchUsersRef.current(query)),
    []
  );

  const editor = useEditor({
    editable: true,
    content: value || '<p></p>',
    extensions: [
      StarterKit,
      Image.configure({ inline: true }),
      Mention.configure({
        HTMLAttributes: {
          class: 'font-semibold text-blue-700 bg-blue-100/80 rounded px-1 py-0.5'
        },
        suggestion,
        renderLabel({ node }) {
          return `@${node.attrs.label}`;
        }
      })
    ],
    editorProps: {
      attributes: {
        class: `${
          expanded ? 'min-h-[240px] max-h-[480px]' : 'min-h-[110px] max-h-[220px]'
        } overflow-y-auto px-3 py-2.5 outline-none focus:outline-none prose prose-sm max-w-none text-xs sm:text-sm text-slate-800 leading-relaxed transition-all`
      },
      handleKeyDown(_, event) {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
          event.preventDefault();
          submitShortcutRef.current?.();
          return true;
        }
        return false;
      },
      handlePaste(_, event) {
        const items = event.clipboardData?.items;
        if (!items) return false;

        for (const item of items) {
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (!file) return false;

            event.preventDefault();

            const reader = new FileReader();
            reader.onload = () => {
              const base64 = reader.result as string;
              editor?.chain().focus().setImage({ src: base64 }).run();
            };

            reader.readAsDataURL(file);
            return true;
          }
        }
        return false;
      }
    },
    onUpdate({ editor }) {
      if (isSettingContent.current) return;

      const html = editor.getHTML();
      const mentions: { id: string; display: string }[] = [];

      editor.state.doc.descendants((node: any) => {
        if (node.type.name === 'mention') {
          mentions.push({
            id: String(node.attrs.id),
            display: String(node.attrs.label || '')
          });
        }
      });
      onChange(html, mentions);
    }
  });

  // Update editor height when expanded state toggles while preserving handleKeyDown/handlePaste
  useEffect(() => {
    if (!editor) return;
    const prevProps = editor.options.editorProps || {};
    editor.setOptions({
      editorProps: {
        ...prevProps,
        attributes: {
          ...(typeof prevProps.attributes === 'object' ? prevProps.attributes : {}),
          class: `${
            expanded ? 'min-h-[190px] max-h-[360px]' : 'min-h-[52px] max-h-[115px]'
          } overflow-y-auto px-3 py-2 outline-none focus:outline-none prose prose-sm max-w-none text-xs sm:text-sm text-slate-800 leading-relaxed transition-all`
        }
      }
    });
  }, [editor, expanded]);

  // Sync ONLY when value changes externally (e.g. cleared after sending)
  useEffect(() => {
    if (!editor) return;

    const current = editor.getHTML();

    if (!value) {
      if (current !== '<p></p>') {
        isSettingContent.current = true;
        editor.commands.clearContent(true);
        isSettingContent.current = false;
      }
      return;
    }

    if (value !== current) {
      isSettingContent.current = true;
      editor.commands.setContent(value, { emitUpdate: false });
      isSettingContent.current = false;
    }
  }, [value, editor]);

  const isEmpty = !value || value.replace(/<[^>]*>/g, '').trim() === '' && !value.includes('<img');

  const ToolbarBtn = ({
    active,
    onClick,
    title,
    children
  }: {
    active?: boolean;
    onClick: () => void;
    title: string;
    children: React.ReactNode;
  }) => (
    <button
      type="button"
      onMouseDown={e => {
        e.preventDefault();
        onClick();
      }}
      title={title}
      className={`p-1.5 rounded-md transition-colors ${
        active
          ? isInternal
            ? 'bg-amber-200 text-amber-900'
            : 'bg-blue-100 text-blue-700'
          : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
      }`}
    >
      {children}
    </button>
  );

  return (
    <div
      className={`rounded-xl border transition-all overflow-hidden focus-within:ring-2 ${
        isInternal
          ? 'bg-amber-50/60 border-amber-300 focus-within:border-amber-400 focus-within:ring-amber-200/70'
          : 'bg-white border-slate-200 focus-within:border-blue-400 focus-within:ring-blue-100'
      }`}
    >
      {/* Formatting Toolbar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 border-b ${
          isInternal ? 'bg-amber-100/50 border-amber-200' : 'bg-slate-50/80 border-slate-200'
        }`}
      >
        <div className="flex items-center gap-0.5 flex-wrap">
          <ToolbarBtn
            active={editor?.isActive('bold')}
            onClick={() => editor?.chain().focus().toggleBold().run()}
            title="Bold (Ctrl+B)"
          >
            <Bold size={15} />
          </ToolbarBtn>
          <ToolbarBtn
            active={editor?.isActive('italic')}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
            title="Italic (Ctrl+I)"
          >
            <Italic size={15} />
          </ToolbarBtn>
          <ToolbarBtn
            active={editor?.isActive('code')}
            onClick={() => editor?.chain().focus().toggleCode().run()}
            title="Inline Code"
          >
            <Code size={15} />
          </ToolbarBtn>
          <span className="h-4 w-px bg-slate-300 mx-1" />
          <ToolbarBtn
            active={editor?.isActive('bulletList')}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
            title="Bullet List"
          >
            <List size={15} />
          </ToolbarBtn>
          <ToolbarBtn
            active={editor?.isActive('orderedList')}
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
            title="Numbered List"
          >
            <ListOrdered size={15} />
          </ToolbarBtn>
          <ToolbarBtn
            active={editor?.isActive('blockquote')}
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
            title="Quote"
          >
            <Quote size={15} />
          </ToolbarBtn>
          <span className="h-4 w-px bg-slate-300 mx-1" />
          <ToolbarBtn onClick={() => editor?.chain().focus().undo().run()} title="Undo (Ctrl+Z)">
            <Undo size={15} />
          </ToolbarBtn>
          <ToolbarBtn onClick={() => editor?.chain().focus().redo().run()} title="Redo (Ctrl+Y)">
            <Redo size={15} />
          </ToolbarBtn>
        </div>

        <span className="text-[11px] text-slate-500 hidden sm:inline">
          Type <kbd className="px-1 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-semibold">@</kbd> to mention · Paste images directly
        </span>
      </div>

      {/* Editor Surface */}
      <div
        className="relative [&_.ProseMirror]:resize-y"
        style={
          editorHeight
            ? { height: `${editorHeight}px`, minHeight: '96px', maxHeight: '60vh', overflowY: 'auto' }
            : undefined
        }
      >
        {isEmpty && placeholder && (
          <div className="pointer-events-none absolute top-3 left-3.5 text-sm text-slate-400 select-none">
            {placeholder}
          </div>
        )}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
