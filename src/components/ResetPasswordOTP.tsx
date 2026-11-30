import { useMutation } from '@tanstack/react-query';
import axiosInstance from 'configs/axios';
import { useFormik } from 'formik';
import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import CustomInput from 'shared/CustomInput';
import withToast from 'utils/withToast';

const resetPasswordOtpFn = async (payload: { email: string; password: string }) => {
  const { data } = await withToast(() => axiosInstance.post('/forgot-password/reset-with-otp', payload));
  return data;
};

const ResetPasswordOtp: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email;

  const { mutateAsync, isPending } = useMutation({
    mutationFn: resetPasswordOtpFn,
    onSuccess: () => {
      navigate('/login');
    }
  });

  const formik = useFormik({
    initialValues: { password: '' },
    onSubmit: async values => {
      await mutateAsync({ email, password: values.password });
    }
  });

  if (!email) return <p className="text-center">Invalid request</p>;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-md bg-white p-6 rounded-lg shadow">
        <h2 className="text-xl font-bold text-center mb-4">Set New Password</h2>

        <form onSubmit={formik.handleSubmit} className="space-y-4">
          <CustomInput
            label="New Password"
            name="password"
            type="password"
            formik={formik}
            placeholder="Enter new password"
          />

          <button type="submit" disabled={isPending} className="w-full bg-primary-600 text-white py-2 rounded">
            {isPending ? 'Updating...' : 'Reset Password'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ResetPasswordOtp;
