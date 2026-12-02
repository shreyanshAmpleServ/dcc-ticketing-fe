import { useMutation } from '@tanstack/react-query';
import { useFormik } from 'formik';
import { Mail, Ticket } from 'lucide-react';
import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import CustomInput from 'shared/CustomInput';
import axiosInstance from 'configs/axios';
import withToast from 'utils/withToast';

const sendOtpFn = async (email: string) => {
  const { data } = await withToast(() =>
    axiosInstance.post('/forgot-password', {
      email,
      FRONTEND_URL: window.location.origin
    })
  );
  return data;
};

const ForgotPasswordOtp: React.FC = () => {
  const navigate = useNavigate();

  const { mutateAsync, isPending } = useMutation({
    mutationFn: sendOtpFn,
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
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-sm border border-gray-200">
        <div className="flex justify-center mb-4">
          <div className="bg-primary-600 p-3 rounded-lg">
            <Ticket className="h-8 w-8 text-white" />
          </div>
        </div>

        <h2 className="text-2xl font-bold text-center text-gray-900 mb-2">Reset via OTP</h2>
        <p className="text-center text-sm text-gray-600 mb-6">Enter your email to receive a 6-digit OTP</p>

        <form onSubmit={formik.handleSubmit} className="space-y-4">
          <CustomInput
            label="Email"
            name="email"
            type="email"
            formik={formik}
            placeholder="Enter your email"
            startDecorator={<Mail size={18} />}
          />

          <button
            type="submit"
            disabled={isPending}
            className="w-full bg-primary-600 hover:bg-primary-700 disabled:bg-gray-400 text-white py-2 px-4 rounded-md font-medium transition-colors"
          >
            {isPending ? 'Sending OTP...' : 'Send OTP'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <Link to="/login" className="text-sm text-primary-600 hover:text-primary-500">
            Back to login
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordOtp;
