import { useMutation } from '@tanstack/react-query';
import axiosInstance from 'configs/axios';
import { useFormik } from 'formik';
import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import CustomInput from 'shared/CustomInput';
import withToast from 'utils/withToast';

const verifyOtpFn = async (payload: { email: string; otp: string }) => {
  const { data } = await withToast(() => axiosInstance.post('/forgot-password/verify-otp', payload));
  return data;
};

const VerifyOtp: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email;

  const { mutateAsync, isPending } = useMutation({
    mutationFn: verifyOtpFn,
    onSuccess: () => {
      setTimeout(() => navigate('/reset-password-otp', { state: { email } }), 2000);
    }
  });

  const formik = useFormik({
    initialValues: { otp: '' },
    onSubmit: async values => {
      await mutateAsync({ email, otp: values.otp });
    }
  });

  if (!email) return <p className="text-center">Invalid request</p>;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-md bg-white p-6 rounded-lg shadow">
        <h2 className="text-xl font-bold text-center mb-4">Verify OTP</h2>

        <form onSubmit={formik.handleSubmit} className="space-y-4">
          <CustomInput label="OTP" name="otp" type="text" formik={formik} placeholder="Enter 6-digit OTP" />

          <button type="submit" disabled={isPending} className="w-full bg-primary-600 text-white py-2 rounded">
            {isPending ? 'Verifying...' : 'Verify OTP'}
          </button>
        </form>
        <div className="mt-6 text-center">
          <Link to="/forgot-password" className="text-sm text-primary-600">
            Back to Forgot Password
          </Link>
        </div>
      </div>
    </div>
  );
};

export default VerifyOtp;
