import { useFormik } from 'formik';
import { ArrowRight, Clock, Lock, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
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
  const captchaRef = useRef<TurnstileCaptchaHandle | null>(null);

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
                    <span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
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
