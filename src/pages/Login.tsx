import { useFormik } from 'formik';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Headphones,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ButtonLoader } from '../components/Loader';
import TurnstileCaptcha, { TurnstileCaptchaHandle } from 'components/TurnstileCaptcha';
import { useAuth } from 'context/AuthContext';
import CustomInput from 'shared/CustomInput';
import ticketingLogo from '../assets/ticketing_logo.jpg';

const REMEMBERED_EMAIL_KEY = 'remembered_login_email';
const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';

const Login: React.FC = () => {
  const { login, isLoading } = useAuth();
  const savedEmail = localStorage.getItem(REMEMBERED_EMAIL_KEY) || '';
  const [rememberMe, setRememberMe] = useState<boolean>(Boolean(savedEmail));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string>('');
  const [captchaError, setCaptchaError] = useState<string>('');
  const [showMobilePassword, setShowMobilePassword] = useState(false);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : false
  );
  const captchaRef = useRef<TurnstileCaptchaHandle | null>(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 1024px)');
    const handleChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mediaQuery.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  const formik = useFormik({
    initialValues: {
      email: savedEmail,
      password: ''
    },
    validate: values => {
      const errors: Record<string, string> = {};
      const email = values.email.trim();
      if (!email) {
        errors.email = 'Email is required';
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.email = 'Enter a valid email address';
      }
      if (!values.password) {
        errors.password = 'Password is required';
      }
      return errors;
    },
    onSubmit: async values => {
      if (TURNSTILE_SITE_KEY && !captchaToken) {
        setCaptchaError('Please complete the security verification before signing in.');
        return;
      }

      const trimmedEmail = values.email.trim();
      setIsSubmitting(true);
      setCaptchaError('');
      try {
        if (rememberMe) {
          localStorage.setItem(REMEMBERED_EMAIL_KEY, trimmedEmail);
        } else {
          localStorage.removeItem(REMEMBERED_EMAIL_KEY);
        }
        await login(
          { email: trimmedEmail, password: values.password, captchaToken: captchaToken || undefined },
          rememberMe
        );
      } catch {
        setCaptchaToken('');
        captchaRef.current?.reset();
      } finally {
        setIsSubmitting(false);
      }
    }
  });

  const isPending = isSubmitting || isLoading;
  const emailError = formik.touched.email && formik.errors.email ? String(formik.errors.email) : '';
  const passwordError = formik.touched.password && formik.errors.password ? String(formik.errors.password) : '';

  if (!isDesktop) {
    return (
      <div className="min-h-[100dvh] w-full bg-white flex flex-col overflow-x-hidden">
        {/* Top Wavy Magenta Header */}
        <div
          className="relative flex-1 min-h-[120px] w-full overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, #BA134E 0%, #D21D60 52%, #E82770 100%)'
          }}
        >
          {/* Decorative Organic Wave Layers */}
          <svg
            viewBox="0 0 430 144"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full pointer-events-none"
            aria-hidden="true"
          >
            <path
              d="M-15,0 L445,0 L445,98 C355,134 250,42 145,86 C75,115 20,76 -15,104 Z"
              fill="rgba(255,255,255,0.08)"
            />
            <path
              d="M-10,0 L300,0 C248,80 138,112 -10,66 Z"
              fill="rgba(145,8,56,0.2)"
            />
            <path
              d="M-20,108 C85,68 185,128 310,96 C375,79 418,92 445,104 L445,144 L-20,144 Z"
              fill="rgba(255,130,180,0.12)"
            />
            <circle cx="385" cy="24" r="68" fill="rgba(255,120,170,0.14)" />
          </svg>
        </div>

        {/* Main White Curved-Top Sheet */}
        <div
          className="relative z-10 -mt-[28px] shrink-0 bg-white px-4 min-[360px]:px-7 flex flex-col"
          style={{
            borderTopLeftRadius: '50% 28px',
            borderTopRightRadius: '50% 28px'
          }}
        >
          {/* Overlapping App Icon */}
          <div className="-mt-[37px] mx-auto w-[74px] h-[74px] rounded-[20px] bg-white p-[3px] shadow-[0_8px_22px_rgba(180,15,75,0.22)] ring-1 ring-black/[0.04] shrink-0">
            <div className="w-full h-full rounded-[17px] overflow-hidden">
              <img
                src={ticketingLogo}
                alt="DoubleClick IT Support"
                className="w-full h-full object-cover scale-[1.18]"
              />
            </div>
          </div>

          {/* Main Content Wrapper */}
          <div className="w-full max-w-[400px] mx-auto flex flex-col">
            {/* Brand Header */}
            <div className="mt-5 text-center">
              <h1 className="text-[21px] font-bold text-[#151828] tracking-[-0.015em] leading-[26px]">
                DoubleClick IT Support
              </h1>
              <p className="mt-1 text-[13.5px] text-[#5B6070] leading-[19px]">Sign in to your support dashboard</p>
            </div>

            {/* Sign-In Form */}
            <form className="mt-7" onSubmit={formik.handleSubmit} noValidate>
              {/* Email Address */}
              <div>
                <label htmlFor="mobile-email" className="block text-[13.5px] font-semibold text-[#1B1F30] leading-[18px] mb-2">
                  Email Address
                </label>
                <div
                  className={`h-[46px] rounded-[13px] px-3.5 flex items-center gap-3 border transition-colors ${emailError
                    ? 'bg-red-50/40 border-red-400 focus-within:border-red-500 focus-within:ring-2 focus-within:ring-red-500/15'
                    : 'bg-[#FBF3F6] border-[#E8D8DF] focus-within:border-[#C21456] focus-within:ring-2 focus-within:ring-[#C21456]/15'
                    } ${isPending ? 'opacity-60' : ''}`}
                >
                  <Mail className="h-[18px] w-[18px] text-[#B81453] shrink-0" />
                  <input
                    id="mobile-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={formik.values.email}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    disabled={isPending}
                    placeholder="name@company.com"
                    className="w-full bg-transparent text-[14px] text-[#151828] placeholder:text-[#8E93A2] focus:outline-none disabled:cursor-not-allowed"
                  />
                </div>
                {emailError && <p className="mt-1.5 text-xs text-red-600">{emailError}</p>}
              </div>

              {/* Password */}
              <div className="mt-5">
                <label htmlFor="mobile-password" className="block text-[13.5px] font-semibold text-[#1B1F30] leading-[18px] mb-2">
                  Password
                </label>
                <div
                  className={`h-[46px] rounded-[13px] px-3.5 flex items-center gap-3 border transition-colors ${passwordError
                    ? 'bg-red-50/40 border-red-400 focus-within:border-red-500 focus-within:ring-2 focus-within:ring-red-500/15'
                    : 'bg-[#FBF3F6] border-[#E8D8DF] focus-within:border-[#C21456] focus-within:ring-2 focus-within:ring-[#C21456]/15'
                    } ${isPending ? 'opacity-60' : ''}`}
                >
                  <Lock className="h-[18px] w-[18px] text-[#B81453] shrink-0" />
                  <input
                    id="mobile-password"
                    name="password"
                    type={showMobilePassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={formik.values.password}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    disabled={isPending}
                    placeholder="Enter your password"
                    className="w-full bg-transparent text-[14px] text-[#151828] placeholder:text-[#8E93A2] focus:outline-none disabled:cursor-not-allowed"
                  />
                  <button
                    type="button"
                    onClick={() => setShowMobilePassword(prev => !prev)}
                    disabled={isPending}
                    aria-label={showMobilePassword ? 'Hide password' : 'Show password'}
                    className="text-[#9E2457] hover:text-[#B81453] p-1 -mr-1 focus:outline-none disabled:opacity-50 cursor-pointer"
                  >
                    {showMobilePassword ? <EyeOff className="h-[19px] w-[19px]" /> : <Eye className="h-[19px] w-[19px]" />}
                  </button>
                </div>
                {passwordError && <p className="mt-1.5 text-xs text-red-600">{passwordError}</p>}
              </div>

              {/* Remember me & Forgot password */}
              <div className="mt-[18px] flex items-center justify-between gap-2">
                <label htmlFor="remember-me" className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                  <span className="relative inline-flex items-center justify-center">
                    <input
                      id="remember-me"
                      name="remember-me"
                      type="checkbox"
                      checked={rememberMe}
                      onChange={e => setRememberMe(e.target.checked)}
                      className="peer sr-only"
                      disabled={isPending}
                    />
                    <span
                      className={`h-[18px] w-[18px] rounded-[5px] border flex items-center justify-center transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#D8165E]/30 ${rememberMe
                        ? 'bg-[#D8165E] border-[#D8165E] text-white'
                        : 'bg-white border-[#D4C3CA] text-transparent'
                        } ${isPending ? 'opacity-60' : ''}`}
                    >
                      <Check className="h-[13px] w-[13px]" strokeWidth={3} />
                    </span>
                  </span>
                  <span className="text-[13.5px] text-[#1F2333] font-medium">Remember me</span>
                </label>

                <Link
                  to="/forgot-password"
                  className="text-[13.5px] font-semibold text-[#C21456] hover:text-[#A30E46] transition-colors"
                  tabIndex={isPending ? -1 : 0}
                >
                  Forgot password?
                </Link>
              </div>

              {/* Security Verification */}
              {TURNSTILE_SITE_KEY && (
                <div className="mt-[22px]">
                  <TurnstileCaptcha
                    ref={captchaRef}
                    siteKey={TURNSTILE_SITE_KEY}
                    variant="mobile"
                    onVerify={token => {
                      setCaptchaToken(token);
                      setCaptchaError('');
                    }}
                    onExpire={() => {
                      setCaptchaToken('');
                    }}
                    onError={msg => {
                      setCaptchaToken('');
                      setCaptchaError(msg);
                    }}
                    error={captchaError}
                    disabled={isPending}
                  />
                </div>
              )}

              {/* Primary Gradient Sign-In Button */}
              <button
                type="submit"
                disabled={isPending}
                style={{
                  background: 'linear-gradient(90deg, #B80D4E 0%, #D8165E 50%, #FF2474 100%)'
                }}
                className="mt-[22px] w-full h-[50px] inline-flex items-center justify-center gap-2.5 px-4 rounded-[14px] text-[15.5px] font-semibold text-white shadow-[0_8px_20px_rgba(216,22,94,0.28)] active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#D8165E] disabled:opacity-60 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                {isPending ? (
                  <>
                    <ButtonLoader size="sm" className="text-white" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign in</span>
                    <ArrowRight className="h-[18px] w-[18px]" />
                  </>
                )}
              </button>
            </form>

            {/* Bottom Contact Administrator Card */}
            <div className="mt-[22px] rounded-[16px] border border-[#EFE3E8] bg-[#FCF9FA] px-4 py-3.5 flex items-center gap-4 shadow-[0_2px_10px_rgba(20,23,40,0.03)]">
              <div className="h-[44px] w-[44px] rounded-full bg-[#FCEBF1] flex items-center justify-center shrink-0">
                <Headphones className="h-[20px] w-[20px] text-[#B81453]" />
              </div>
              <div className="min-w-0">
                <p className="text-[12.5px] text-[#6E7485] leading-snug">Don&apos;t have an account?</p>
                <p className="text-[13.5px] font-bold text-[#9C1449] flex items-center gap-1 mt-0.5">
                  <span>Contact your administrator</span>
                  <ChevronRight className="h-4 w-4 shrink-0" />
                </p>
              </div>
            </div>

            {/* Footer */}
            <div className="pt-6 pb-5 text-center shrink-0">
              <p className="text-[12px] text-[#6E7485]">
                &copy; {new Date().getFullYear()} DoubleClick (DCC). All rights reserved.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-slate-100/80 flex flex-col justify-center px-4 py-5 sm:px-6 overflow-hidden">
      {/* Subtle Professional Ambient Glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-28 -left-28 h-80 w-80 rounded-full bg-blue-500/10 blur-3xl" />
        <div className="absolute -bottom-28 -right-28 h-80 w-80 rounded-full bg-indigo-500/10 blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-[400px] lg:max-w-4xl mx-auto">
        <div className="bg-white rounded-2xl shadow-xl shadow-slate-900/8 border border-slate-200/90 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left Brand Showcase (Desktop) */}
          <div className="hidden lg:flex lg:col-span-5 relative flex-col justify-between p-7 bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 text-white overflow-hidden">
            <div className="absolute -top-16 -right-16 h-48 w-48 rounded-full bg-blue-500/20 blur-2xl pointer-events-none" />
            <div className="absolute -bottom-20 -left-16 h-52 w-52 rounded-full bg-indigo-500/15 blur-2xl pointer-events-none" />

            <div className="relative z-10">
              <div className="inline-flex items-center gap-2.5">
                <img
                  src={ticketingLogo}
                  alt="DoubleClick IT Support"
                  className="h-10 w-10 rounded-xl bg-white/95 p-1 object-contain shadow-md shadow-blue-950/30 shrink-0"
                />
                <div>
                  <span className="block text-sm font-bold tracking-tight text-white">DoubleClick IT Support</span>
                  <span className="block text-[11px] text-slate-300">Ticketing System</span>
                </div>
              </div>

              <div className="mt-6 space-y-2">
                <h1 className="text-xl font-bold leading-snug tracking-tight text-white">
                  Streamlined IT Support &amp; SLA Management
                </h1>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Track requests, collaborate with your team, and meet every SLA target in one workspace.
                </p>
              </div>

              <div className="mt-5 space-y-2.5">
                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.06] border border-white/10">
                  <div className="h-7 w-7 rounded-lg bg-blue-500/20 flex items-center justify-center shrink-0">
                    <Clock className="h-3.5 w-3.5 text-blue-300" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white">Business-Hours SLA Tracking</p>
                    <p className="text-[11px] text-slate-300/90">Live response &amp; resolution timers.</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.06] border border-white/10">
                  <div className="h-7 w-7 rounded-lg bg-indigo-500/20 flex items-center justify-center shrink-0">
                    <Sparkles className="h-3.5 w-3.5 text-indigo-300" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white">Aiva AI Support Assistant</p>
                    <p className="text-[11px] text-slate-300/90">Instant ticket summaries &amp; insights.</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.06] border border-white/10">
                  <div className="h-7 w-7 rounded-lg bg-emerald-500/20 flex items-center justify-center shrink-0">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white">Role-Based Workspace</p>
                    <p className="text-[11px] text-slate-300/90">Tailored views for Agents, Heads &amp; Admins.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative z-10 pt-4 mt-5 border-t border-white/10 text-[11px] text-slate-400 flex items-center justify-between">
              <span>Support Portal</span>
              <span>Enterprise Security</span>
            </div>
          </div>

          {/* Right Sign-In Form */}
          <div className="lg:col-span-7 p-5 sm:p-8 flex flex-col justify-center bg-white">
            {/* Mobile / Tablet Brand Header */}
            <div className="lg:hidden flex flex-col items-center text-center mb-5">
              <img
                src={ticketingLogo}
                alt="DoubleClick IT Support"
                className="h-12 w-12 rounded-2xl object-contain shadow-md shadow-blue-600/15"
              />
              <h1 className="mt-2.5 text-lg sm:text-xl font-bold text-slate-900">DoubleClick IT Support</h1>
              <p className="text-xs text-slate-500">Sign in to your support dashboard</p>
            </div>

            {/* Desktop Heading */}
            <div className="hidden lg:block mb-5">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-100 mb-2">
                Support Portal
              </span>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">Welcome back</h2>
              <p className="mt-0.5 text-xs text-slate-500">Sign in with your account credentials to continue.</p>
            </div>

            <form className="space-y-4" onSubmit={formik.handleSubmit}>
              <CustomInput
                label="Email Address"
                formik={formik}
                name="email"
                type="email"
                size="md"
                placeholder="name@company.com"
                startDecorator={<Mail size={16} className="text-slate-400" />}
              />

              <CustomInput
                label="Password"
                formik={formik}
                name="password"
                type="password"
                size="md"
                placeholder="Enter your password"
                startDecorator={<Lock size={16} className="text-slate-400" />}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <label htmlFor="remember-me" className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    id="remember-me"
                    name="remember-me"
                    type="checkbox"
                    checked={rememberMe}
                    onChange={e => setRememberMe(e.target.checked)}
                    className="h-3.5 w-3.5 accent-blue-600 border-slate-300 rounded cursor-pointer"
                    disabled={isPending}
                  />
                  <span className="text-xs text-slate-600 font-medium">Remember me</span>
                </label>

                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline transition-colors"
                  tabIndex={isPending ? -1 : 0}
                >
                  Forgot password?
                </Link>
              </div>

              {TURNSTILE_SITE_KEY && (
                <TurnstileCaptcha
                  ref={captchaRef}
                  siteKey={TURNSTILE_SITE_KEY}
                  onVerify={token => {
                    setCaptchaToken(token);
                    setCaptchaError('');
                  }}
                  onExpire={() => {
                    setCaptchaToken('');
                  }}
                  onError={msg => {
                    setCaptchaToken('');
                    setCaptchaError(msg);
                  }}
                  error={captchaError}
                  disabled={isPending}
                />
              )}

              <button
                type="submit"
                disabled={isPending}
                className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md shadow-blue-600/20 hover:shadow-lg hover:shadow-blue-600/25 active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-60 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                {isPending ? (
                  <>
                    <ButtonLoader size="sm" className="text-white" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign in</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-slate-100 text-center">
              <p className="text-xs text-slate-500">
                Don&apos;t have an account?{' '}
                <span className="font-semibold text-slate-700">Contact your administrator</span>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 text-center">
          <p className="text-[11px] text-slate-500">
            &copy; {new Date().getFullYear()} DoubleClick (DCC). All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
