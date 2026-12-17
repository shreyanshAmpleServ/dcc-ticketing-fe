import { AlertCircle, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: string | HTMLElement,
        options: {
          sitekey: string;
          callback?: (token: string) => void;
          'error-callback'?: (errorCode?: string) => void;
          'expired-callback'?: () => void;
          'timeout-callback'?: () => void;
          theme?: 'light' | 'dark' | 'auto';
          size?: 'normal' | 'compact' | 'flexible';
          appearance?: 'always' | 'execute' | 'interaction-only';
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

const TURNSTILE_SCRIPT_ID = 'cf-turnstile-script';
const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let scriptLoadPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (typeof window !== 'undefined' && window.turnstile) {
    return Promise.resolve();
  }
  if (scriptLoadPromise) {
    return scriptLoadPromise;
  }

  scriptLoadPromise = new Promise((resolve, reject) => {
    const existingScript = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
    if (existingScript) {
      if (window.turnstile) {
        resolve();
        return;
      }
      existingScript.addEventListener('load', () => resolve(), { once: true });
      existingScript.addEventListener('error', () => reject(new Error('Failed to load Cloudflare Turnstile')), {
        once: true
      });
      return;
    }

    const script = document.createElement('script');
    script.id = TURNSTILE_SCRIPT_ID;
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoadPromise = null;
      reject(new Error('Failed to load Cloudflare Turnstile'));
    };
    document.head.appendChild(script);
  });

  return scriptLoadPromise;
}

export interface TurnstileCaptchaHandle {
  reset: () => void;
}

interface TurnstileCaptchaProps {
  siteKey: string;
  onVerify: (token: string) => void;
  onExpire?: () => void;
  onError?: (message: string) => void;
  error?: string;
  disabled?: boolean;
  variant?: 'default' | 'mobile';
}

const TurnstileCaptcha = forwardRef<TurnstileCaptchaHandle, TurnstileCaptchaProps>(
  ({ siteKey, onVerify, onExpire, onError, error, disabled = false, variant = 'default' }, ref) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const widgetIdRef = useRef<string | null>(null);
    const callbacksRef = useRef({ onVerify, onExpire, onError });
    callbacksRef.current = { onVerify, onExpire, onError };

    const [status, setStatus] = useState<'loading' | 'ready' | 'verified' | 'error'>('loading');
    const [loadError, setLoadError] = useState<string>('');

    useImperativeHandle(ref, () => ({
      reset: () => {
        if (widgetIdRef.current && window.turnstile) {
          window.turnstile.reset(widgetIdRef.current);
          setStatus('ready');
          callbacksRef.current.onExpire?.();
        }
      }
    }));

    const renderWidget = async () => {
      if (!siteKey || !containerRef.current) return;
      setStatus('loading');
      setLoadError('');

      try {
        await loadTurnstileScript();
        if (!containerRef.current || !window.turnstile) return;

        if (widgetIdRef.current) {
          window.turnstile.remove(widgetIdRef.current);
          widgetIdRef.current = null;
        }

        const widgetId = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: 'light',
          size: 'flexible',
          callback: (token: string) => {
            setStatus('verified');
            setLoadError('');
            callbacksRef.current.onVerify(token);
          },
          'expired-callback': () => {
            setStatus('ready');
            callbacksRef.current.onExpire?.();
          },
          'timeout-callback': () => {
            setStatus('ready');
            callbacksRef.current.onExpire?.();
          },
          'error-callback': () => {
            setStatus('error');
            const msg = 'Verification failed. Please retry.';
            setLoadError(msg);
            callbacksRef.current.onError?.(msg);
          }
        });

        widgetIdRef.current = widgetId;
        setStatus('ready');
      } catch {
        setStatus('error');
        const msg = 'Unable to load security verification. Check your connection.';
        setLoadError(msg);
        callbacksRef.current.onError?.(msg);
      }
    };

    useEffect(() => {
      renderWidget();
      return () => {
        if (widgetIdRef.current && window.turnstile) {
          window.turnstile.remove(widgetIdRef.current);
          widgetIdRef.current = null;
        }
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [siteKey]);

    const displayError = error || loadError;
    const isVerified = status === 'verified' && !displayError;
    const isMobileVariant = variant === 'mobile';

    return (
      <div className="space-y-1.5">
        <div
          className={`border transition-colors ${
            isMobileVariant ? 'rounded-[15px] p-3.5' : 'rounded-xl p-2.5 sm:p-3'
          } ${
            displayError
              ? 'border-red-300 bg-red-50/50'
              : isVerified
              ? isMobileVariant
                ? 'border-[#CBEAD7] bg-[#F5FCF8]'
                : 'border-emerald-200 bg-emerald-50/40'
              : isMobileVariant
              ? 'border-[#E2ECE6] bg-[#F7FBF9]'
              : 'border-slate-200 bg-slate-50/70'
          } ${disabled ? 'opacity-60 pointer-events-none' : ''}`}
        >
          <div className={`flex items-center justify-between gap-2 ${isMobileVariant ? 'mb-3' : 'mb-2'}`}>
            <div
              className={`flex items-center ${
                isMobileVariant
                  ? 'gap-2 text-[13px] font-semibold text-[#1B2230]'
                  : 'gap-1.5 text-xs font-medium text-slate-700'
              }`}
            >
              <ShieldCheck
                className={`${isMobileVariant ? 'h-4 w-4' : 'h-3.5 w-3.5'} shrink-0 ${
                  displayError
                    ? 'text-red-500'
                    : isVerified || isMobileVariant
                    ? 'text-emerald-600'
                    : 'text-blue-600'
                }`}
              />
              <span>Security Verification</span>
            </div>

            {isVerified ? (
              <span
                className={`inline-flex items-center gap-1 font-semibold rounded-full ${
                  isMobileVariant
                    ? 'text-[11.5px] text-[#177842] bg-[#C4F1D5] border border-[#AEE7C3] px-2.5 py-0.5'
                    : 'text-[11px] text-emerald-700 bg-emerald-100/80 px-2 py-0.5'
                }`}
              >
                <CheckCircle2 className={isMobileVariant ? 'h-3.5 w-3.5' : 'h-3 w-3'} />
                Verified
              </span>
            ) : status === 'loading' ? (
              <span className="text-[11px] text-slate-500 animate-pulse">Loading...</span>
            ) : status === 'error' ? (
              <button
                type="button"
                onClick={() => renderWidget()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                Retry
              </button>
            ) : null}
          </div>

          {status === 'loading' && (
            <div className="h-[65px] w-full rounded-lg bg-slate-200/70 animate-pulse flex items-center justify-center">
              <span className="text-xs text-slate-500">Initializing Cloudflare verification...</span>
            </div>
          )}

          <div
            ref={containerRef}
            className={`w-full overflow-hidden rounded-lg flex justify-center ${
              status === 'loading' ? 'hidden' : 'block'
            }`}
          />
        </div>

        {displayError && (
          <p className="flex items-center gap-1.5 text-xs text-red-600 px-0.5">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{displayError}</span>
          </p>
        )}
      </div>
    );
  }
);

TurnstileCaptcha.displayName = 'TurnstileCaptcha';

export default TurnstileCaptcha;
