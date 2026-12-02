import { useMutation } from '@tanstack/react-query';
import axiosInstance from 'configs/axios';
import { useFormik } from 'formik';
import { Lock, Ticket } from 'lucide-react';
import React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import CustomInput from 'shared/CustomInput';
import withToast from 'utils/withToast';

const resetPasswordFn = async ({ token, password }: { token: string; password: string }) => {
  const { data } = await withToast(() => axiosInstance.post(`reset-password/${token}`, { password }));
  return data;
};

const ResetPassword: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();

  const { mutateAsync, isPending, isSuccess } = useMutation({
    mutationFn: resetPasswordFn,
    onSuccess: () => {
      setTimeout(() => navigate('/login', { replace: true }), 1500);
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
      if (!token) return;
      await mutateAsync({ token, password: values.password });
    }
  });

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-sm border border-gray-200 text-center space-y-4">
          <h2 className="text-xl font-bold text-gray-900">Invalid Reset Link</h2>
          <p className="text-sm text-gray-600">This password reset link is missing or invalid.</p>
          <Link
            to="/forgot-password"
            className="inline-block w-full py-2 px-4 rounded-md text-white bg-primary-600 hover:bg-primary-700 font-medium"
          >
            Request New Reset Link
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 px-4">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="bg-primary-600 p-3 rounded-lg">
            <Ticket className="h-8 w-8 text-white" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-bold text-gray-900">Reset Password</h2>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-sm sm:rounded-lg sm:px-10 border border-gray-200">
          {isSuccess ? (
            <p className="text-green-600 text-center text-sm font-medium">
              Password updated successfully. Redirecting to login…
            </p>
          ) : (
            <form onSubmit={formik.handleSubmit} className="space-y-5">
              <CustomInput
                label="New Password"
                formik={formik}
                name="password"
                type="password"
                placeholder="Enter new password (min 6 chars)"
                startDecorator={<Lock size={18} />}
              />

              <CustomInput
                label="Confirm Password"
                formik={formik}
                name="confirmPassword"
                type="password"
                placeholder="Re-enter new password"
                startDecorator={<Lock size={18} />}
              />

              <button
                type="submit"
                disabled={isPending}
                className="w-full py-2 px-4 rounded-md text-white bg-primary-600 hover:bg-primary-700 disabled:bg-gray-400 font-medium transition-colors"
              >
                {isPending ? 'Updating...' : 'Reset Password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
