import { useMutation } from '@tanstack/react-query';
import axiosInstance from 'configs/axios';
import { useFormik } from 'formik';
import { Lock, Ticket } from 'lucide-react';
import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import CustomInput from 'shared/CustomInput';
import withToast from 'utils/withToast';

const resetPasswordOtpFn = async (payload: { email: string; otp?: string; password: string }) => {
  const { data } = await withToast(() => axiosInstance.post('/forgot-password/reset-with-otp', payload));
  return data;
};

const ResetPasswordOtp: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email;
  const otp = location.state?.otp;

  const { mutateAsync, isPending } = useMutation({
    mutationFn: resetPasswordOtpFn,
    onSuccess: () => {
      navigate('/login', { replace: true });
    }
  });

  const formik = useFormik({
    initialValues: { password: '', confirmPassword: '' },
    validate: values => {
      const errors: Record<string, string> = {};
      if (!values.password) {
        errors.password = 'New password is required';
      } else if (values.password.length < 6) {
        errors.password = 'Password must be at least 6 characters';
      }
      if (!values.confirmPassword) {
        errors.confirmPassword = 'Confirm password is required';
      } else if (values.confirmPassword !== values.password) {
        errors.confirmPassword = 'Passwords do not match';
      }
      return errors;
    },
    onSubmit: async values => {
      if (!email) return;
      await mutateAsync({ email, otp, password: values.password });
    }
  });

  if (!email) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-sm border border-gray-200 text-center space-y-4">
          <h2 className="text-xl font-bold text-gray-900">Session Expired</h2>
          <p className="text-sm text-gray-600">Please restart the password reset process.</p>
          <Link
            to="/forgot-password"
            className="inline-block w-full py-2 px-4 rounded-md text-white bg-primary-600 hover:bg-primary-700 font-medium"
          >
            Back to Forgot Password
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-sm border border-gray-200">
        <div className="flex justify-center mb-4">
          <div className="bg-primary-600 p-3 rounded-lg">
            <Ticket className="h-8 w-8 text-white" />
          </div>
        </div>
        <h2 className="text-2xl font-bold text-center text-gray-900 mb-4">Set New Password</h2>

        <form onSubmit={formik.handleSubmit} className="space-y-4">
          <CustomInput
            label="New Password"
            name="password"
            type="password"
            formik={formik}
            placeholder="Enter new password (min 6 chars)"
            startDecorator={<Lock size={18} />}
          />

          <CustomInput
            label="Confirm Password"
            name="confirmPassword"
            type="password"
            formik={formik}
            placeholder="Re-enter new password"
            startDecorator={<Lock size={18} />}
          />

          <button
            type="submit"
            disabled={isPending}
            className="w-full bg-primary-600 hover:bg-primary-700 disabled:bg-gray-400 text-white py-2 px-4 rounded-md font-medium transition-colors"
          >
            {isPending ? 'Updating...' : 'Reset Password'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ResetPasswordOtp;
