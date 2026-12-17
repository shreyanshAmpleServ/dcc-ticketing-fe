import { useEffect, useState } from 'react';

export const PHONE_VIEW_QUERY = '(max-width: 767px)';

/**
 * Synchronously checks whether the current viewport matches phone view.
 */
export function isPhoneView(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(PHONE_VIEW_QUERY).matches;
}

/**
 * Reactively tracks whether the current viewport is phone view (< 768px).
 */
export function useIsPhoneView(): boolean {
  const [phoneView, setPhoneView] = useState<boolean>(() => isPhoneView());

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia(PHONE_VIEW_QUERY);
    setPhoneView(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setPhoneView(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  return phoneView;
}
