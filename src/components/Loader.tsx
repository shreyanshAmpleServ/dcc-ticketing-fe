import React from 'react';
import { useLocation } from 'react-router-dom';
import ticketingLogo from '../assets/ticketing_logo.jpg';
import { useTheme } from '../context/ThemeContext';
import { useMobileLoading } from '../utils/mobileLoader';
import { useIsPhoneView } from '../utils/mobileView';

export type LoaderVariant = 'orbital' | 'dots' | 'bars' | 'ring' | 'android';
export type LoaderSize = 'xs' | 'sm' | 'md' | 'lg';
export type LoaderTone = 'primary' | 'indigo' | 'emerald' | 'amber' | 'slate' | 'magenta';

export interface LoaderProps {
  /** Visual style tailored to the context */
  variant?: LoaderVariant;
  /** Named size or legacy numeric dot size */
  size?: LoaderSize | number;
  /** Color tone or legacy Tailwind bg-* class */
  color?: LoaderTone | string;
  /** Primary loading label */
  text?: string;
  /** Secondary helper text */
  subtext?: string;
  /** Container height class (e.g. "h-[40vh]", "py-10") */
  minHeight?: string;
  /** Render centered across the full viewport */
  fullScreen?: boolean;
  /** Additional wrapper classes */
  className?: string;
}

const SIZE_MAP: Record<
  LoaderSize,
  { ring: number; stroke: number; dot: string; barW: string; barH: string; text: string }
> = {
  xs: { ring: 20, stroke: 2.5, dot: 'w-1.5 h-1.5', barW: 'w-1', barH: 'h-3.5', text: 'text-xs' },
  sm: { ring: 28, stroke: 2.75, dot: 'w-2 h-2', barW: 'w-1', barH: 'h-5', text: 'text-xs' },
  md: { ring: 40, stroke: 3.25, dot: 'w-2.5 h-2.5', barW: 'w-1.5', barH: 'h-7', text: 'text-sm' },
  lg: { ring: 52, stroke: 3.75, dot: 'w-3 h-3', barW: 'w-2', barH: 'h-9', text: 'text-base' }
};

const TONE_MAP: Record<
  LoaderTone,
  { primary: string; secondary: string; bg: string; softBg: string; track: string }
> = {
  primary: {
    primary: '#2563eb',
    secondary: '#60a5fa',
    bg: 'bg-blue-600',
    softBg: 'bg-blue-50',
    track: 'rgba(37, 99, 235, 0.14)'
  },
  indigo: {
    primary: '#4f46e5',
    secondary: '#818cf8',
    bg: 'bg-indigo-600',
    softBg: 'bg-indigo-50',
    track: 'rgba(79, 70, 229, 0.14)'
  },
  emerald: {
    primary: '#059669',
    secondary: '#34d399',
    bg: 'bg-emerald-600',
    softBg: 'bg-emerald-50',
    track: 'rgba(5, 150, 105, 0.14)'
  },
  amber: {
    primary: '#d97706',
    secondary: '#fbbf24',
    bg: 'bg-amber-600',
    softBg: 'bg-amber-50',
    track: 'rgba(217, 119, 6, 0.14)'
  },
  slate: {
    primary: '#475569',
    secondary: '#94a3b8',
    bg: 'bg-slate-600',
    softBg: 'bg-slate-100',
    track: 'rgba(71, 85, 105, 0.14)'
  },
  magenta: {
    primary: '#D8165E',
    secondary: '#FF2474',
    bg: 'bg-[#D8165E]',
    softBg: 'bg-pink-50',
    track: 'rgba(216, 22, 94, 0.14)'
  }
};

const AUTH_ROUTES = [
  '/login',
  '/forgot-password',
  '/reset-password',
  '/forgot-password-otp',
  '/verify-otp',
  '/reset-password-otp'
];

function isAuthPathname(pathname: string): boolean {
  return AUTH_ROUTES.includes(pathname) || pathname.startsWith('/reset-password');
}

function resolveSize(size?: LoaderSize | number): LoaderSize {
  if (typeof size === 'number') {
    if (size <= 1) return 'xs';
    if (size === 2) return 'sm';
    if (size >= 4) return 'lg';
    return 'md';
  }
  return size || 'md';
}

function resolveTone(color?: string): LoaderTone {
  if (!color) return 'primary';
  if (color in TONE_MAP) return color as LoaderTone;
  if (color.includes('magenta') || color.includes('pink') || color.includes('rose')) return 'magenta';
  if (color.includes('indigo')) return 'indigo';
  if (color.includes('emerald') || color.includes('green')) return 'emerald';
  if (color.includes('amber') || color.includes('yellow') || color.includes('orange')) return 'amber';
  if (color.includes('slate') || color.includes('gray')) return 'slate';
  return 'primary';
}

/**
 * Android Material-style indeterminate CircularProgressIndicator
 */
export interface AndroidCircularProgressProps {
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  ariaLabel?: string;
  className?: string;
}

export const AndroidCircularProgress: React.FC<AndroidCircularProgressProps> = ({
  size = 42,
  strokeWidth = 3.5,
  color = '#D8165E',
  trackColor = 'rgba(216, 22, 94, 0.14)',
  ariaLabel = 'Loading',
  className = ''
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    fill="none"
    className={`animate-android-rotate shrink-0 ${className}`}
    role="status"
    aria-label={ariaLabel}
  >
    <circle cx="24" cy="24" r="18" stroke={trackColor} strokeWidth={strokeWidth} />
    <circle
      cx="24"
      cy="24"
      r="18"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      className="animate-android-dash"
    />
  </svg>
);

/**
 * Global Android-style Loader Overlay for Phone View async actions (replaces "Processing..." toast)
 */
export const MobileAndroidLoader: React.FC = () => {
  const isPhone = useIsPhoneView();
  const isLoading = useMobileLoading();
  const { pathname } = useLocation();

  if (!isPhone || !isLoading) {
    return null;
  }

  const useBrandMagenta = isAuthPathname(pathname);
  const palette = useBrandMagenta ? TONE_MAP.magenta : TONE_MAP.primary;

  return (
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center bg-slate-950/30 backdrop-blur-[1.5px] px-6"
      role="dialog"
      aria-modal="true"
      aria-label="Loading"
    >
      <div className="w-[88px] h-[88px] rounded-[24px] bg-white shadow-[0_14px_38px_rgba(15,23,42,0.22)] ring-1 ring-black/[0.05] flex items-center justify-center animate-android-loader-pop">
        <AndroidCircularProgress
          size={44}
          strokeWidth={3.75}
          color={palette.primary}
          trackColor={palette.track}
          ariaLabel="Loading"
        />
      </div>
    </div>
  );
};

/**
 * Section / Panel / Content Loader
 * Supports orbital (default), dots, bars, ring, and android variants.
 * On phone view, default orbital loaders automatically render with the Android circular loader.
 */
const Loader: React.FC<LoaderProps> = ({
  variant = 'orbital',
  size = 'md',
  color = 'primary',
  text = 'Loading...',
  subtext,
  minHeight = 'min-h-[240px] py-10',
  fullScreen = false,
  className = ''
}) => {
  const isPhone = useIsPhoneView();
  const { darkMode } = useTheme();
  const resolvedSize = resolveSize(size);
  const resolvedTone = resolveTone(color);
  const dims = SIZE_MAP[resolvedSize];
  const palette = TONE_MAP[resolvedTone];
  const effectiveVariant: LoaderVariant =
    variant === 'android' || (isPhone && variant === 'orbital') ? 'android' : variant;

  const renderGraphic = () => {
    if (effectiveVariant === 'android') {
      return (
        <AndroidCircularProgress
          size={dims.ring}
          strokeWidth={dims.stroke}
          color={palette.primary}
          trackColor={palette.track}
          ariaLabel={text || 'Loading'}
        />
      );
    }

    if (effectiveVariant === 'dots') {
      return (
        <div className="flex items-center space-x-2" role="status" aria-label={text || 'Loading'}>
          {[0, 150, 300].map(delay => (
            <span
              key={delay}
              className={`${dims.dot} ${palette.bg} rounded-full animate-loader-dot`}
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </div>
      );
    }

    if (effectiveVariant === 'bars') {
      return (
        <div
          className={`flex items-end space-x-1.5 ${dims.barH}`}
          role="status"
          aria-label={text || 'Loading'}
        >
          {[0, 120, 240, 360].map(delay => (
            <span
              key={delay}
              className={`${dims.barW} h-full ${palette.bg} rounded-full animate-loader-bar`}
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </div>
      );
    }

    if (effectiveVariant === 'ring') {
      return (
        <svg
          width={dims.ring}
          height={dims.ring}
          viewBox="0 0 40 40"
          fill="none"
          className="animate-loader-spin"
          role="status"
          aria-label={text || 'Loading'}
        >
          <circle cx="20" cy="20" r="16" stroke={darkMode ? '#293561' : '#e2e8f0'} strokeWidth={dims.stroke} />
          <path
            d="M20 4a16 16 0 0 1 16 16"
            stroke={palette.primary}
            strokeWidth={dims.stroke}
            strokeLinecap="round"
          />
        </svg>
      );
    }

    // Default on large screens: 'orbital' — dual-ring concentric spinner with subtle center pulse
    return (
      <div
        className="relative flex items-center justify-center"
        style={{ width: dims.ring, height: dims.ring }}
        role="status"
        aria-label={text || 'Loading'}
      >
        <svg
          width={dims.ring}
          height={dims.ring}
          viewBox="0 0 48 48"
          fill="none"
          className="animate-loader-spin"
        >
          <circle cx="24" cy="24" r="20" stroke={darkMode ? '#293561' : '#e2e8f0'} strokeWidth="3.5" />
          <path
            d="M24 4a20 20 0 0 1 19.3 14.8"
            stroke={palette.primary}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </svg>
        <svg
          width={dims.ring * 0.62}
          height={dims.ring * 0.62}
          viewBox="0 0 32 32"
          fill="none"
          className="absolute animate-loader-spin-reverse"
        >
          <path
            d="M16 4a12 12 0 0 0-11.3 8"
            stroke={palette.secondary}
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
        <span
          className={`absolute rounded-full ${palette.bg} opacity-80 animate-pulse`}
          style={{ width: Math.max(4, dims.ring * 0.14), height: Math.max(4, dims.ring * 0.14) }}
        />
      </div>
    );
  };

  return (
    <div
      className={`flex flex-col justify-center items-center ${
        fullScreen ? 'min-h-screen w-full bg-slate-50/90 backdrop-blur-[2px]' : minHeight
      } ${className}`}
    >
      {renderGraphic()}
      {text && (
        <p className={`mt-3.5 font-medium text-slate-700 tracking-tight ${dims.text}`}>{text}</p>
      )}
      {subtext && <p className="mt-1 text-xs text-slate-400">{subtext}</p>}
    </div>
  );
};

/**
 * Inline / Button Action Spinner
 * Inherits currentColor so it adapts seamlessly to primary, danger, ghost, or input containers.
 */
export interface ButtonLoaderProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const INLINE_SIZE_PX: Record<NonNullable<ButtonLoaderProps['size']>, string> = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-6 h-6'
};

export const ButtonLoader: React.FC<ButtonLoaderProps> = ({ size = 'sm', className = '' }) => (
  <svg
    className={`animate-loader-spin shrink-0 ${INLINE_SIZE_PX[size]} ${className}`}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <circle className="opacity-25" cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="2.75" />
    <path
      className="opacity-95"
      d="M12 2.5a9.5 9.5 0 0 1 9.5 9.5"
      stroke="currentColor"
      strokeWidth="2.75"
      strokeLinecap="round"
    />
  </svg>
);

export const InlineLoader = ButtonLoader;

/**
 * Full-page Workspace / Auth Gate Loader
 */
export interface PageLoaderProps {
  mode?: 'workspace' | 'minimal';
  title?: string;
  subtitle?: string;
  statusText?: string;
  stepsText?: string;
}

export const PageLoader: React.FC<PageLoaderProps> = ({
  mode = 'workspace',
  title = 'Support Dashboard',
  subtitle = 'Setting up your workspace',
  statusText = 'Loading your data...',
  stepsText = 'Authenticating • Loading tickets • Preparing interface'
}) => {
  const isPhone = useIsPhoneView();
  const { pathname } = useLocation();
  const authTone: LoaderTone = isAuthPathname(pathname) ? 'magenta' : 'primary';

  if (isPhone) {
    if (mode === 'minimal') {
      return (
        <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-white px-6">
          <div className="flex flex-col items-center gap-3.5">
            <div className="w-[78px] h-[78px] rounded-[22px] bg-white shadow-[0_10px_28px_rgba(15,23,42,0.1)] ring-1 ring-black/[0.04] flex items-center justify-center">
              <Loader variant="android" size="md" color={authTone} text="" minHeight="py-0" />
            </div>
            {statusText && <p className="text-sm font-medium text-slate-600">{statusText}</p>}
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-gradient-to-b from-slate-50 via-white to-slate-50 px-6">
        <div className="flex flex-col items-center text-center space-y-5 max-w-xs w-full">
          <div className="w-[74px] h-[74px] rounded-[20px] bg-white p-[3px] shadow-[0_10px_28px_rgba(180,15,75,0.18)] ring-1 ring-black/[0.04]">
            <div className="w-full h-full rounded-[17px] overflow-hidden">
              <img
                src={ticketingLogo}
                alt="DoubleClick IT Support"
                className="w-full h-full object-cover scale-[1.18]"
              />
            </div>
          </div>

          <div>
            <h3 className="text-base font-bold text-slate-900 tracking-tight">DoubleClick IT Support</h3>
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          </div>

          <Loader variant="android" size="md" color="magenta" text={statusText} minHeight="py-1" />
        </div>
      </div>
    );
  }

  if (mode === 'minimal') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <div className="flex flex-col items-center">
          <Loader variant="orbital" size="md" text={statusText} minHeight="py-2" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50/40 to-indigo-50/40 px-4">
      <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-lg shadow-slate-200/60 border border-slate-200/80 p-8 max-w-md w-full">
        <div className="text-center space-y-5">
          <div className="w-14 h-14 bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-2xl mx-auto flex items-center justify-center shadow-md shadow-blue-500/20">
            <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4"
              />
            </svg>
          </div>

          <div>
            <h3 className="text-lg font-semibold text-slate-900 tracking-tight">{title}</h3>
            <p className="text-slate-500 text-sm mt-1">{subtitle}</p>
          </div>

          <div className="flex justify-center py-1">
            <Loader variant="orbital" size="lg" text="" minHeight="py-0" />
          </div>

          <div className="space-y-2.5">
            <p className="text-sm text-slate-700 font-medium">{statusText}</p>
            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
              <div className="h-full w-2/5 bg-gradient-to-r from-blue-600 via-indigo-500 to-blue-600 rounded-full animate-loader-indeterminate" />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <p className="text-xs text-slate-400 tracking-wide">{stepsText}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Dashboard Shimmer Skeleton
 */
export const DashboardSkeleton: React.FC = () => (
  <div className="space-y-4">
    {/* Hero Banner Skeleton */}
    <div className="dash-card rounded-[20px] p-5 sm:px-7 sm:py-6 min-h-[138px] flex flex-col justify-center space-y-2.5">
      <div className="h-7 w-56 rounded-lg skeleton-shimmer" />
      <div className="h-4 w-80 max-w-full rounded skeleton-shimmer-soft" />
      <div className="pt-1">
        <div className="h-8 w-40 rounded-[10px] skeleton-shimmer" />
      </div>
    </div>

    {/* 6 KPI Stat Cards */}
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
      {Array.from({ length: 6 }).map((_, idx) => (
        <div
          key={idx}
          className="dash-card rounded-[16px] p-3.5 space-y-3 min-h-[106px]"
        >
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-[12px] skeleton-shimmer shrink-0" />
            <div className="space-y-1.5 flex-1">
              <div className="h-3 w-16 rounded skeleton-shimmer-soft" />
              <div className="h-6 w-12 rounded skeleton-shimmer" />
            </div>
          </div>
          <div className="h-5 w-full rounded-md skeleton-shimmer-soft" />
        </div>
      ))}
    </div>

    {/* Middle Row */}
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.95fr)_minmax(0,1.08fr)_minmax(0,0.88fr)] gap-4">
      <div className="dash-card rounded-[18px] p-5 space-y-4 min-h-[280px]">
        <div className="flex items-center justify-between">
          <div className="h-5 w-36 rounded skeleton-shimmer" />
          <div className="h-8 w-40 rounded-xl skeleton-shimmer-soft" />
        </div>
        <div className="h-[195px] w-full rounded-xl skeleton-shimmer-soft" />
      </div>

      <div className="dash-card rounded-[18px] p-5 space-y-4 min-h-[280px]">
        <div className="h-5 w-44 rounded skeleton-shimmer" />
        <div className="flex items-center gap-4 pt-3">
          <div className="h-36 w-36 rounded-full skeleton-shimmer shrink-0" />
          <div className="flex-1 space-y-2.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-3.5 w-full rounded skeleton-shimmer-soft" />
            ))}
          </div>
        </div>
      </div>

      <div className="dash-urgent-card rounded-[18px] p-4 space-y-3 min-h-[280px]">
        <div className="h-5 w-32 rounded skeleton-shimmer" />
        <div className="h-24 w-full rounded-xl skeleton-shimmer-soft" />
        <div className="h-24 w-full rounded-xl skeleton-shimmer-soft" />
      </div>
    </div>

    {/* Bottom Row */}
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,2.85fr)_minmax(0,1.02fr)] gap-4">
      <div className="dash-card rounded-[18px] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="h-5 w-32 rounded skeleton-shimmer" />
          <div className="h-4 w-16 rounded skeleton-shimmer-soft" />
        </div>
        <div className="space-y-2.5 pt-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-10 w-full rounded-lg skeleton-shimmer-soft" />
          ))}
        </div>
      </div>
      <div className="rounded-[18px] min-h-[246px] skeleton-shimmer" />
    </div>
  </div>
);

export default Loader;
