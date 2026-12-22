import { AtSign, CornerDownLeft, Users } from 'lucide-react';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

interface MentionItem {
  id: string;
  display: string;
  name?: string;
  email?: string;
  avatar?: string;
}

const AVATAR_PALETTES = [
  'bg-blue-100 text-blue-700',
  'bg-indigo-100 text-indigo-700',
  'bg-emerald-100 text-emerald-700',
  'bg-amber-100 text-amber-800',
  'bg-rose-100 text-rose-700',
  'bg-cyan-100 text-cyan-700',
  'bg-purple-100 text-purple-700'
];

const getDisplayName = (item: MentionItem): string => {
  if (item.name && item.name.trim()) return item.name.trim();
  const base = (item.display || '').split('@')[0];
  if (!base) return 'User';
  return base
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, char => char.toUpperCase())
    .trim();
};

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const getAvatarTone = (seed: string): string => {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_PALETTES[Math.abs(hash) % AVATAR_PALETTES.length];
};

const MentionList = forwardRef<any, any>((props, ref) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const items: MentionItem[] = props.items || [];

  const selectItem = (index: number) => {
    const item = items[index];
    if (item) {
      props.command({ id: item.id, label: item.display });
    }
  };

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }: any) => {
      if (!items.length) return false;
      if (event.key === 'ArrowDown') {
        setSelectedIndex(i => (i + 1) % items.length);
        return true;
      }
      if (event.key === 'ArrowUp') {
        setSelectedIndex(i => (i - 1 + items.length) % items.length);
        return true;
      }
      if (event.key === 'Enter') {
        selectItem(selectedIndex);
        return true;
      }
      return false;
    }
  }));

  useEffect(() => {
    setSelectedIndex(0);
  }, [items]);

  useEffect(() => {
    const activeEl = itemRefs.current[selectedIndex];
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex]);

  if (!items.length) {
    return (
      <div className="w-72 max-w-[calc(100vw-2rem)] rounded-xl bg-white border border-slate-200 shadow-2xl p-4 text-center">
        <div className="h-8 w-8 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2">
          <Users className="h-4 w-4" />
        </div>
        <p className="text-xs font-semibold text-slate-700">No matching users</p>
        <p className="text-[11px] text-slate-400 mt-0.5">Try searching by name or email</p>
      </div>
    );
  }

  return (
    <div className="w-80 max-w-[calc(100vw-2rem)] rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="px-3 py-2 bg-slate-50/90 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="h-4 w-4 rounded bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
            <AtSign className="h-2.5 w-2.5" />
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 truncate">
            Tag a User
          </span>
        </div>
        <span className="px-1.5 py-0.5 rounded-full bg-slate-200/75 text-[10px] font-semibold text-slate-600 tabular-nums shrink-0">
          {items.length}
        </span>
      </div>

      {/* User List */}
      <div className="max-h-60 overflow-y-auto mention-scroll py-1 divide-y divide-slate-100/70">
        {items.map((item, index) => {
          const isSelected = index === selectedIndex;
          const displayName = getDisplayName(item);
          const subtitle = item.email || item.display;
          const showAvatar = Boolean(item.avatar && !failedAvatars[item.id]);

          return (
            <button
              key={item.id || index}
              ref={el => {
                itemRefs.current[index] = el;
              }}
              type="button"
              onMouseEnter={() => setSelectedIndex(index)}
              onMouseDown={e => {
                e.preventDefault();
                selectItem(index);
              }}
              className={`w-full px-3 py-2 flex items-center gap-2.5 text-left transition-colors ${
                isSelected
                  ? 'bg-blue-50/90 shadow-[inset_3px_0_0_#2563eb]'
                  : 'hover:bg-slate-50'
              }`}
            >
              {showAvatar ? (
                <img
                  src={item.avatar}
                  alt={displayName}
                  onError={() => setFailedAvatars(prev => ({ ...prev, [item.id]: true }))}
                  className="h-8 w-8 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div
                  className={`h-8 w-8 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${getAvatarTone(
                    item.id || displayName
                  )}`}
                >
                  {getInitials(displayName)}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p
                  className={`text-xs font-semibold truncate leading-tight ${
                    isSelected ? 'text-blue-900' : 'text-slate-900'
                  }`}
                >
                  {displayName}
                </p>
                {subtitle && (
                  <p className="text-[11px] text-slate-500 truncate leading-tight mt-0.5">
                    {subtitle}
                  </p>
                )}
              </div>

              {isSelected && (
                <span className="h-5 w-5 rounded-md bg-white border border-blue-200 text-blue-600 flex items-center justify-center shrink-0 shadow-xs">
                  <CornerDownLeft className="h-3 w-3" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Footer Keyboard Hint */}
      <div className="px-3 py-1.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
        <span>↑↓ Navigate</span>
        <span>↵ Select</span>
        <span>Esc Close</span>
      </div>
    </div>
  );
});

export default MentionList;
