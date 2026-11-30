import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';

interface MentionItem {
  id: string;
  display: string;
}

const MentionList = forwardRef<any, any>((props, ref) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const items: MentionItem[] = props.items || [];

  const selectItem = (index: number) => {
    const item = items[index];
    if (item) {
      props.command({ id: item.id, label: item.display });
    }
  };

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }: any) => {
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

  useEffect(() => setSelectedIndex(0), [items]);

  if (!items.length) {
    return <div className="bg-white border rounded shadow p-2 text-sm text-gray-500">No users found</div>;
  }

  return (
    <div className="bg-white border rounded shadow w-64 max-h-60 overflow-auto">
      {items.map((item, index) => (
        <button
          key={item.id}
          className={`w-full text-left px-3 py-2 text-sm hover:bg-blue-50 text-black ${
            index === selectedIndex ? 'bg-blue-100 font-semibold ' : ''
          }`}
          onMouseDown={e => {
            e.preventDefault();
            selectItem(index);
          }}
        >
          @{item.display}
        </button>
      ))}
    </div>
  );
});

export default MentionList;
