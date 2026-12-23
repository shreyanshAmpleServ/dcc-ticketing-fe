import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import React from 'react';
import toast, { resolveValue, Toast, ToastBar, Toaster, ToastPosition, ToastType } from 'react-hot-toast';
import { AndroidCircularProgress } from 'components/Loader';
import { useTheme } from 'context/ThemeContext';
import { useIsPhoneView } from 'utils/mobileView';

interface ToastVisualTheme {
  accentColor: string;
  badgeClass: string;
  iconClass: string;
  shadow: string;
}

const TOAST_THEMES: Record<Exclude<ToastType, 'custom'>, ToastVisualTheme> = {
  success: {
    accentColor: '#10b981',
    badgeClass: 'bg-emerald-50 ring-1 ring-inset ring-emerald-200/80',
    iconClass: 'text-emerald-600',
    shadow: '0 14px 32px -10px rgba(15, 23, 42, 0.14), 0 4px 10px -2px rgba(15, 23, 42, 0.06)'
  },
  error: {
    accentColor: '#ef4444',
    badgeClass: 'bg-rose-50 ring-1 ring-inset ring-rose-200/80',
    iconClass: 'text-rose-600',
    shadow: '0 14px 32px -10px rgba(15, 23, 42, 0.14), 0 4px 10px -2px rgba(15, 23, 42, 0.06)'
  },
  loading: {
    accentColor: '#2563eb',
    badgeClass: 'bg-blue-50 ring-1 ring-inset ring-blue-200/80',
    iconClass: 'text-blue-600',
    shadow: '0 14px 32px -10px rgba(15, 23, 42, 0.14), 0 4px 10px -2px rgba(15, 23, 42, 0.06)'
  },
  blank: {
    accentColor: '#0284c7',
    badgeClass: 'bg-sky-50 ring-1 ring-inset ring-sky-200/80',
    iconClass: 'text-sky-600',
    shadow: '0 14px 32px -10px rgba(15, 23, 42, 0.14), 0 4px 10px -2px rgba(15, 23, 42, 0.06)'
  }
};

function renderToastBadge(t: Toast, theme: ToastVisualTheme, isPhone: boolean): React.ReactNode {
  const badgeSize = isPhone ? 'w-7 h-7 rounded-full' : 'w-8 h-8 rounded-xl';

  if (t.icon !== undefined) {
    return (
      <span className={`${badgeSize} ${theme.badgeClass} flex items-center justify-center shrink-0 text-sm leading-none`}>
        {t.icon}
      </span>
    );
  }

  if (t.type === 'loading') {
    return (
      <span className={`${badgeSize} ${theme.badgeClass} flex items-center justify-center shrink-0`}>
        <AndroidCircularProgress
          size={16}
          strokeWidth={2.8}
          color="#2563eb"
          trackColor="rgba(37, 99, 235, 0.2)"
          ariaLabel="Loading"
        />
      </span>
    );
  }

  const iconProps = { className: `h-[16px] w-[16px] ${theme.iconClass} shrink-0`, strokeWidth: 2.2 };
  const IconEl =
    t.type === 'success' ? (
      <CheckCircle2 {...iconProps} />
    ) : t.type === 'error' ? (
      <AlertCircle {...iconProps} />
    ) : (
      <Info {...iconProps} />
    );

  return <span className={`${badgeSize} ${theme.badgeClass} flex items-center justify-center shrink-0`}>{IconEl}</span>;
}

const AppToaster: React.FC = () => {
  const isPhone = useIsPhoneView();
  const { darkMode } = useTheme();
  const position: ToastPosition = isPhone ? 'bottom-center' : 'top-right';

  return (
    <Toaster
      position={position}
      gutter={12}
      containerStyle={
        isPhone
          ? {
              top: 'calc(10px + env(safe-area-inset-top, 0px))',
              bottom: 'calc(20px + env(safe-area-inset-bottom, 0px))',
              left: 12,
              right: 12
            }
          : { top: 76, right: 20, left: 20, bottom: 20 }
      }
      toastOptions={{
        duration: 3500,
        success: { duration: 3200 },
        error: { duration: 4200 }
      }}
    >
      {t => {
        const themeKey: Exclude<ToastType, 'custom'> = t.type === 'custom' ? 'blank' : t.type;
        const theme = TOAST_THEMES[themeKey];

        return (
          <ToastBar
            toast={t}
            position={position}
            style={{
              background: darkMode ? 'rgba(22, 31, 64, 0.97)' : 'rgba(255, 255, 255, 0.97)',
              backdropFilter: 'blur(8px)',
              color: darkMode ? '#f1f5f9' : '#0f172a',
              border: darkMode ? '1px solid rgba(148, 163, 214, 0.22)' : '1px solid #e2e8f0',
              borderLeft: `3px solid ${theme.accentColor}`,
              boxShadow: darkMode
                ? '0 16px 36px -10px rgba(2, 6, 23, 0.65), 0 4px 12px -2px rgba(2, 6, 23, 0.45)'
                : theme.shadow,
              borderRadius: isPhone ? '18px' : '14px',
              padding: isPhone ? '10px 12px' : '10px 12px',
              maxWidth: isPhone ? 'min(390px, calc(100vw - 32px))' : '400px',
              minWidth: isPhone ? '210px' : '268px',
              width: isPhone ? 'auto' : undefined
            }}
          >
            {() => (
              <div className="flex items-center gap-2.5 w-full min-w-0">
                {renderToastBadge(t, theme, isPhone)}
                <div
                  {...t.ariaProps}
                  className="flex-1 min-w-0 text-[13px] font-medium leading-snug text-slate-800 text-left break-words"
                >
                  {resolveValue(t.message, t)}
                </div>
                {t.type !== 'loading' && (
                  <button
                    type="button"
                    onClick={() => toast.dismiss(t.id)}
                    aria-label="Dismiss notification"
                    className={`shrink-0 text-slate-400 hover:text-slate-700 hover:bg-slate-100 active:bg-slate-200/70 transition-colors flex items-center justify-center ${
                      isPhone ? 'rounded-full p-1' : 'rounded-lg p-1'
                    }`}
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2.3} />
                  </button>
                )}
              </div>
            )}
          </ToastBar>
        );
      }}
    </Toaster>
  );
};

export default AppToaster;
