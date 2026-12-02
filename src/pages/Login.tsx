import { useFormik } from 'formik';
import { Lock, Mail, Ticket } from 'lucide-react';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from 'context/AuthContext';
import CustomInput from 'shared/CustomInput';

const REMEMBERED_EMAIL_KEY = 'remembered_login_email';

const Login: React.FC = () => {
  const { login, isLoading } = useAuth();
  const savedEmail = localStorage.getItem(REMEMBERED_EMAIL_KEY) || '';
  const [rememberMe, setRememberMe] = useState<boolean>(Boolean(savedEmail));
  const [isSubmitting, setIsSubmitting] = useState(false);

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
      const trimmedEmail = values.email.trim();
      setIsSubmitting(true);
      try {
        if (rememberMe) {
          localStorage.setItem(REMEMBERED_EMAIL_KEY, trimmedEmail);
        } else {
          localStorage.removeItem(REMEMBERED_EMAIL_KEY);
        }
        await login({ email: trimmedEmail, password: values.password });
      } finally {
        setIsSubmitting(false);
      }
    }
  });

  const isPending = isSubmitting || isLoading;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="bg-primary-600 p-3 rounded-lg">
            <Ticket className="h-8 w-8 text-white" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-bold text-gray-900">Support Portal</h2>
        <p className="mt-2 text-center text-sm text-gray-600">Sign in to your support dashboard</p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-sm sm:rounded-lg sm:px-10 border border-gray-200">
          <form className="space-y-6" onSubmit={formik.handleSubmit}>
            <CustomInput
              label="Email"
              formik={formik}
              name="email"
              type="email"
              placeholder="Enter your email"
              startDecorator={<Mail size={20} />}
            />

            <CustomInput
              label="Password"
              formik={formik}
              name="password"
              type="password"
              placeholder="Enter your password"
              startDecorator={<Lock size={20} />}
            />

            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <input
                  id="remember-me"
                  name="remember-me"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={e => setRememberMe(e.target.checked)}
                  className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                  disabled={isPending}
                />
                <label htmlFor="remember-me" className="ml-2 block text-sm text-gray-900">
                  Remember me
                </label>
              </div>
              {/* <div className="flex justify-between text-sm mt-4">
                <Link to="/forgot-password" className="text-primary-600">
                  Reset via Link
                </Link>
                <Link to="/forgot-password-otp" className="text-primary-600">
                  Reset via OTP
                </Link>
              </div> */}

              <div className="text-sm">
                <Link
                  to="/forgot-password"
                  className="font-medium text-primary-600 hover:text-primary-500"
                  tabIndex={isPending ? -1 : 0}
                >
                  Forgot your password?
                </Link>
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={isPending}
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
              >
                {isPending ? (
                  <div className="flex items-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Signing in...
                  </div>
                ) : (
                  'Sign in'
                )}
              </button>
            </div>
          </form>

          <div className="mt-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-300" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-gray-500">Need help?</span>
              </div>
            </div>

            <div className="mt-6 text-center">
              <p className="text-sm text-gray-600">
                Don't have an account?{' '}
                <span className="font-medium" tabIndex={isPending ? -1 : 0}>
                  Contact your administrator
                </span>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 text-center space-y-1.5">
          <p className="text-xs text-gray-500">Protected by enterprise security • Support Portal v2.1</p>
          <p className="text-xs text-gray-500">
            &copy; {new Date().getFullYear()} DoubleClick (DCC). All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
