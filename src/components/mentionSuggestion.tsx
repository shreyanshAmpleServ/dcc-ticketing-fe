import { ReactRenderer } from '@tiptap/react';
import tippy, { Instance as TippyInstance } from 'tippy.js';
import 'tippy.js/dist/tippy.css';
import MentionList from './mentionList';

export const mentionSuggestion = (searchUsers: (query: string) => Promise<any[]>) => ({
  items: async ({ query }: { query: string }) => {
    return await searchUsers(query);
  },

  render: () => {
    let component: ReactRenderer<any>;
    let popup: TippyInstance[] | undefined;

    return {
      onStart: (props: any) => {
        component = new ReactRenderer(MentionList, {
          props,
          editor: props.editor
        });

        if (!props.clientRect) return;

        popup = tippy('body', {
          getReferenceClientRect: props.clientRect,
          appendTo: () => document.body,
          content: component.element,
          showOnCreate: true,
          interactive: true,
          trigger: 'manual',
          placement: 'top-start',
          theme: 'mention-clean',
          arrow: false,
          offset: [0, 8],
          maxWidth: 'none',
          zIndex: 9999,
          popperOptions: {
            modifiers: [
              {
                name: 'flip',
                options: {
                  fallbackPlacements: ['bottom-start', 'top-end', 'bottom-end']
                }
              },
              {
                name: 'preventOverflow',
                options: {
                  padding: 8
                }
              }
            ]
          }
        });
      },

      onUpdate(props: any) {
        component?.updateProps(props);

        if (!props.clientRect || !popup?.[0]) return;
        popup[0].setProps({
          getReferenceClientRect: props.clientRect
        });
      },

      onKeyDown(props: any) {
        if (props.event.key === 'Escape') {
          popup?.[0]?.hide();
          return true;
        }
        return component?.ref?.onKeyDown(props) ?? false;
      },

      onExit() {
        popup?.[0]?.destroy();
        component?.destroy();
      }
    };
  }
});
