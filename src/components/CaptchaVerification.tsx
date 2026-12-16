import { AlertCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useState } from 'react';
import { getCaptchaFn } from 'services/authentication';

export interface CaptchaVerificationHandle {
  refresh: () => void;
}

interface CaptchaVerificationProps {
  value: string;
  onChange: (value: string) => void;
  onCaptchaIdChange: (captchaId: string) => void;
  error?: string;
  disabled?: boolean;
}

const CaptchaVerification = forwardRef<CaptchaVerificationHandle, CaptchaVerificationProps>(
  ({ value, onChange, onCaptchaIdChange, error, disabled = false }, ref) => {
    const [captchaImage, setCaptchaImage] = useState<string>('');
    const [loading, setLoading] = useState<boolean>(true);
    const [loadError, setLoadError] = useState<string>('');

    const fetchCaptcha = useCallback(async () => {
      setLoading(true);
      setLoadError('');
      onChange('');
      onCaptchaIdChange('');

      try {
        const data = await getCaptchaFn();
        setCaptchaImage(data.image);
        onCaptchaIdChange(data.captchaId);
      } catch {
        setCaptchaImage('');
        setLoadError('Unable to load captcha. Please click refresh.');
      } finally {
        setLoading(false);
      }
    }, [onChange, onCaptchaIdChange]);

    useImperativeHandle(
      ref,
      () => ({
        refresh: () => {
          fetchCaptcha();
        }
      }),
      [fetchCaptcha]
    );

    useEffect(() => {
      fetchCaptcha();
      // Load once on mount
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const displayError = error || loadError;

    return (
      <div className="space-y-1.5">
        <div
          className={`rounded-xl border p-3 transition-colors ${
            displayError ? 'border-red-300 bg-red-50/50' : 'border-slate-200 bg-slate-50/70'
          } ${disabled ? 'opacity-60 pointer-events-none' : ''}`}
        >
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <ShieldCheck className={`h-3.5 w-3.5 shrink-0 ${displayError ? 'text-red-500' : 'text-blue-600'}`} />
              <span>Security Verification</span>
            </div>
            <span className="text-[11px] text-slate-500">Enter the characters shown</span>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative h-12 w-[168px] shrink-0 rounded-lg border border-slate-200 bg-white overflow-hidden flex items-center justify-center">
              {loading ? (
                <div className="h-full w-full bg-slate-200/70 animate-pulse flex items-center justify-center">
                  <span className="text-[11px] text-slate-500">Loading...</span>
                </div>
              ) : captchaImage ? (
                <img
                  src={captchaImage}
                  alt="Captcha verification code"
                  className="h-full w-full object-contain select-none"
                  draggable={false}
                />
              ) : (
                <span className="text-[11px] text-red-500 px-2 text-center">Failed to load</span>
              )}
            </div>

            <button
              type="button"
              onClick={fetchCaptcha}
              disabled={disabled || loading}
              title="Refresh captcha"
              aria-label="Refresh captcha"
              className="h-10 w-10 shrink-0 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-blue-600 hover:border-blue-300 hover:bg-blue-50/40 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <input
              type="text"
              value={value}
              onChange={e => onChange(e.target.value.toUpperCase())}
              placeholder="Enter captcha"
              maxLength={8}
              autoComplete="off"
              spellCheck={false}
              disabled={disabled || loading}
              aria-label="Enter captcha code"
              className={`h-10 w-full min-w-0 rounded-lg border bg-white px-3 text-sm font-semibold tracking-widest uppercase text-slate-800 placeholder:normal-case placeholder:tracking-normal placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${
                displayError
                  ? 'border-red-300 focus:border-red-400 focus:ring-red-500/20'
                  : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/20'
              }`}
            />
          </div>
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

CaptchaVerification.displayName = 'CaptchaVerification';

export default CaptchaVerification;
