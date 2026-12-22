import React, { useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { useAuth } from 'context/AuthContext';
import { useNotifications } from 'context/NotificationContext';

const DISMISS_KEY = 'desktop_notif_prompt_dismissed';

function readDismissed(): boolean {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

const DesktopNotificationPrompt: React.FC = () => {
  const { user } = useAuth();
  const { pushStatus, isEnablingPush, enablePushNotifications } = useNotifications();
  const [dismissed, setDismissed] = useState<boolean>(readDismissed);

  if (!user?.id || pushStatus !== 'default' || dismissed) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div
      role="region"
      aria-label="Enable desktop notifications"
      className="fixed top-[72px] right-4 sm:right-6 z-40 w-[min(360px,calc(100vw-2rem))] rounded-2xl border border-blue-200/90 bg-white/95 backdrop-blur-md p-3.5 shadow-lg shadow-slate-900/10"
    >
      <div className="flex items-start gap-3">
        <span className="h-9 w-9 rounded-xl bg-blue-50 ring-1 ring-inset ring-blue-200/80 flex items-center justify-center shrink-0 mt-0.5">
          <BellRing className="h-[18px] w-[18px] text-blue-600" strokeWidth={2.1} />
        </span>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[13px] font-semibold text-slate-900 leading-snug">
              Enable desktop popups
            </p>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss notification prompt"
              className="p-1 -m-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2.2} />
            </button>
          </div>
          <p className="mt-1 text-[12px] text-slate-600 leading-snug">
            Get alerts across your laptop screen even when this browser is minimized or you are on another tab.
          </p>
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => void enablePushNotifications()}
              disabled={isEnablingPush}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-[12px] font-semibold transition-colors shadow-sm shadow-blue-600/20"
            >
              {isEnablingPush ? 'Enabling...' : 'Allow notifications'}
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              className="px-2.5 py-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 text-[12px] font-medium transition-colors"
            >
              Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DesktopNotificationPrompt;
