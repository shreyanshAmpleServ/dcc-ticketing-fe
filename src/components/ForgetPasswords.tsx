import React from 'react';
import { useFormik } from 'formik';
import { Mail, Ticket } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import CustomInput from 'shared/CustomInput';
// import axios from 'axios';
import axiosInstance from 'configs/axios';
import withToast from 'utils/withToast';

const forgotPasswordFn = async (email: string) => {
  const { data } = await withToast(() =>
    axiosInstance.post('/forgot-password', { email, FRONTEND_URL: window.location.origin })
  );
  return data;
};
const ForgotPassword: React.FC = () => {
  const navigate = useNavigate();

  const { mutateAsync, isPending, isSuccess } = useMutation({
    mutationFn: forgotPasswordFn,
    onSuccess: (_, email) => {
      navigate('/verify-otp', { state: { email } });
    }
  });

  const formik = useFormik({
    initialValues: { email: '' },
    validate: values => {
      const errors: Record<string, string> = {};
      const email = values.email.trim();
      if (!email) {
        errors.email = 'Email is required';
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.email = 'Enter a valid email address';
      }
      return errors;
    },
    onSubmit: async values => {
      await mutateAsync(values.email.trim());
    }
  });

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="bg-primary-600 p-3 rounded-lg">
            <Ticket className="h-8 w-8 text-white" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-bold text-gray-900">Forgot Password</h2>
        <p className="mt-2 text-center text-sm text-gray-600">Enter your email to receive a reset link</p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-sm sm:rounded-lg sm:px-10 border border-gray-200">
          {isSuccess ? (
            <p className="text-green-600 text-sm text-center">
              If your account exists, a reset link has been sent to your email.
            </p>
          ) : (
            <form onSubmit={formik.handleSubmit} className="space-y-6">
              <CustomInput
                label="Email"
                formik={formik}
                name="email"
                type="email"
                placeholder="Enter your email"
                startDecorator={<Mail size={20} />}
              />

              <button
                type="submit"
                disabled={isPending}
                className="w-full py-2 px-4 rounded-md text-white bg-primary-600 hover:bg-primary-700 disabled:bg-gray-400"
              >
                {isPending ? 'Sending...' : 'Send Reset Link/OTP'}
              </button>
            </form>
          )}

          <div className="mt-6 text-center">
            <Link to="/login" className="text-sm text-primary-600">
              Back to login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
