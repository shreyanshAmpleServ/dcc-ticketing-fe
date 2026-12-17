import React from 'react';

export type LoaderVariant = 'orbital' | 'dots' | 'bars' | 'ring';
export type LoaderSize = 'xs' | 'sm' | 'md' | 'lg';
export type LoaderTone = 'primary' | 'indigo' | 'emerald' | 'amber' | 'slate';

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
  sm: { ring: 28, stroke: 2.5, dot: 'w-2 h-2', barW: 'w-1', barH: 'h-5', text: 'text-xs' },
  md: { ring: 40, stroke: 3, dot: 'w-2.5 h-2.5', barW: 'w-1.5', barH: 'h-7', text: 'text-sm' },
  lg: { ring: 54, stroke: 3.5, dot: 'w-3 h-3', barW: 'w-2', barH: 'h-9', text: 'text-base' }
};

const TONE_MAP: Record<LoaderTone, { primary: string; secondary: string; bg: string; softBg: string }> = {
  primary: {
    primary: '#2563eb',
    secondary: '#60a5fa',
    bg: 'bg-blue-600',
    softBg: 'bg-blue-50'
  },
  indigo: {
    primary: '#4f46e5',
    secondary: '#818cf8',
    bg: 'bg-indigo-600',
    softBg: 'bg-indigo-50'
  },
  emerald: {
    primary: '#059669',
    secondary: '#34d399',
    bg: 'bg-emerald-600',
    softBg: 'bg-emerald-50'
  },
  amber: {
    primary: '#d97706',
    secondary: '#fbbf24',
    bg: 'bg-amber-600',
    softBg: 'bg-amber-50'
  },
  slate: {
    primary: '#475569',
    secondary: '#94a3b8',
    bg: 'bg-slate-600',
    softBg: 'bg-slate-100'
  }
};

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
  if (color.includes('indigo')) return 'indigo';
  if (color.includes('emerald') || color.includes('green')) return 'emerald';
  if (color.includes('amber') || color.includes('yellow') || color.includes('orange')) return 'amber';
  if (color.includes('slate') || color.includes('gray')) return 'slate';
  return 'primary';
}

/**
 * Section / Panel / Content Loader
 * Supports orbital (default), dots, bars, and ring variants.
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
  const resolvedSize = resolveSize(size);
  const resolvedTone = resolveTone(color);
  const dims = SIZE_MAP[resolvedSize];
  const palette = TONE_MAP[resolvedTone];

  const renderGraphic = () => {
    if (variant === 'dots') {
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

    if (variant === 'bars') {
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

    if (variant === 'ring') {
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
          <circle cx="20" cy="20" r="16" stroke="#e2e8f0" strokeWidth={dims.stroke} />
          <path
            d="M20 4a16 16 0 0 1 16 16"
            stroke={palette.primary}
            strokeWidth={dims.stroke}
            strokeLinecap="round"
          />
        </svg>
      );
    }

    // Default: 'orbital' — dual-ring concentric spinner with subtle center pulse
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
          <circle cx="24" cy="24" r="20" stroke="#e2e8f0" strokeWidth="3.5" />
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
  <div className="space-y-6">
    {/* Header */}
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="space-y-2">
        <div className="h-7 w-48 rounded-lg skeleton-shimmer" />
        <div className="h-4 w-72 rounded-md skeleton-shimmer-soft" />
      </div>
      <div className="h-9 w-36 rounded-lg skeleton-shimmer" />
    </div>

    {/* KPI Stat Cards */}
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="h-4 w-24 rounded skeleton-shimmer-soft" />
            <div className="h-9 w-9 rounded-lg skeleton-shimmer" />
          </div>
          <div className="h-8 w-16 rounded-md skeleton-shimmer" />
          <div className="h-3 w-32 rounded skeleton-shimmer-soft" />
        </div>
      ))}
    </div>

    {/* Main Content Panels */}
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="h-5 w-40 rounded skeleton-shimmer" />
          <div className="h-8 w-28 rounded-lg skeleton-shimmer-soft" />
        </div>
        <div className="space-y-3 pt-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 w-full rounded-lg skeleton-shimmer-soft" />
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm space-y-4">
        <div className="h-5 w-36 rounded skeleton-shimmer" />
        <div className="space-y-3 pt-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 w-full rounded-xl skeleton-shimmer-soft" />
          ))}
        </div>
      </div>
    </div>
  </div>
);

export default Loader;
