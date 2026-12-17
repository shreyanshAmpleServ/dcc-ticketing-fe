import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import React from 'react';
import toast, { resolveValue, Toast, ToastBar, Toaster, ToastPosition, ToastType } from 'react-hot-toast';
import { AndroidCircularProgress } from 'components/Loader';
import { useIsPhoneView } from 'utils/mobileView';

interface ToastVisualTheme {
  background: string;
  boxShadow: string;
  border: string;
}

const TOAST_THEMES: Record<Exclude<ToastType, 'custom'>, ToastVisualTheme> = {
  success: {
    background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
    boxShadow: '0 12px 28px -6px rgba(5, 150, 105, 0.48), 0 4px 10px -2px rgba(5, 150, 105, 0.22)',
    border: '1px solid rgba(255, 255, 255, 0.2)'
  },
  error: {
    background: 'linear-gradient(135deg, #dc2626 0%, #ef4444 100%)',
    boxShadow: '0 12px 28px -6px rgba(220, 38, 38, 0.48), 0 4px 10px -2px rgba(220, 38, 38, 0.22)',
    border: '1px solid rgba(255, 255, 255, 0.2)'
  },
  loading: {
    background: 'linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)',
    boxShadow: '0 12px 28px -6px rgba(37, 99, 235, 0.46), 0 4px 10px -2px rgba(79, 70, 229, 0.22)',
    border: '1px solid rgba(255, 255, 255, 0.2)'
  },
  blank: {
    background: 'linear-gradient(135deg, #0284c7 0%, #2563eb 100%)',
    boxShadow: '0 12px 28px -6px rgba(2, 132, 199, 0.45), 0 4px 10px -2px rgba(37, 99, 235, 0.2)',
    border: '1px solid rgba(255, 255, 255, 0.2)'
  }
};

function renderToastBadge(t: Toast, isPhone: boolean): React.ReactNode {
  const badgeSize = isPhone ? 'w-7 h-7 rounded-full' : 'w-8 h-8 rounded-xl';

  if (t.icon !== undefined) {
    return (
      <span className={`${badgeSize} bg-white/20 flex items-center justify-center shrink-0 text-sm leading-none`}>
        {t.icon}
      </span>
    );
  }

  if (t.type === 'loading') {
    return (
      <span className={`${badgeSize} bg-white/20 flex items-center justify-center shrink-0`}>
        <AndroidCircularProgress
          size={17}
          strokeWidth={3}
          color="#ffffff"
          trackColor="rgba(255, 255, 255, 0.28)"
          ariaLabel="Loading"
        />
      </span>
    );
  }

  const iconProps = { className: 'h-[17px] w-[17px] text-white shrink-0', strokeWidth: 2.3 };
  const IconEl =
    t.type === 'success' ? (
      <CheckCircle2 {...iconProps} />
    ) : t.type === 'error' ? (
      <AlertCircle {...iconProps} />
    ) : (
      <Info {...iconProps} />
    );

  return <span className={`${badgeSize} bg-white/20 flex items-center justify-center shrink-0`}>{IconEl}</span>;
}

const AppToaster: React.FC = () => {
  const isPhone = useIsPhoneView();
  const position: ToastPosition = isPhone ? 'bottom-center' : 'top-right';

  return (
    <Toaster
      position={position}
      gutter={10}
      containerStyle={
        isPhone
          ? { bottom: 'calc(20px + env(safe-area-inset-bottom, 0px))', left: 16, right: 16, top: 16 }
          : { top: 16, right: 16, left: 16, bottom: 16 }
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
              background: theme.background,
              color: '#ffffff',
              border: theme.border,
              boxShadow: theme.boxShadow,
              borderRadius: isPhone ? '22px' : '14px',
              padding: isPhone ? '10px 14px' : '11px 14px',
              maxWidth: isPhone ? 'min(390px, calc(100vw - 32px))' : '400px',
              minWidth: isPhone ? '210px' : '270px',
              width: isPhone ? 'auto' : undefined
            }}
          >
            {() => (
              <div className="flex items-center gap-2.5 w-full min-w-0">
                {renderToastBadge(t, isPhone)}
                <div
                  {...t.ariaProps}
                  className="flex-1 min-w-0 text-[13.5px] font-medium leading-snug text-white text-left break-words"
                >
                  {resolveValue(t.message, t)}
                </div>
                {t.type !== 'loading' && (
                  <button
                    type="button"
                    onClick={() => toast.dismiss(t.id)}
                    aria-label="Dismiss notification"
                    className={`shrink-0 text-white/80 hover:text-white hover:bg-white/15 active:bg-white/25 transition-colors flex items-center justify-center ${
                      isPhone ? 'rounded-full p-1' : 'rounded-lg p-1'
                    }`}
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2.5} />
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
