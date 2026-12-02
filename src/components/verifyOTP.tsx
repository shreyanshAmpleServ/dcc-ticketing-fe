import { useMutation } from '@tanstack/react-query';
import axiosInstance from 'configs/axios';
import { useFormik } from 'formik';
import { KeyRound, Ticket } from 'lucide-react';
import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import CustomInput from 'shared/CustomInput';
import withToast from 'utils/withToast';

const verifyOtpFn = async (payload: { email: string; otp: string }) => {
  const { data } = await withToast(() => axiosInstance.post('/forgot-password/verify-otp', payload));
  return data;
};

const resendOtpFn = async (email: string) => {
  const { data } = await withToast(() =>
    axiosInstance.post('/forgot-password', { email, FRONTEND_URL: window.location.origin })
  );
  return data;
};

const VerifyOtp: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email;

  const { mutateAsync, isPending } = useMutation({
    mutationFn: verifyOtpFn,
    onSuccess: (_, variables) => {
      navigate('/reset-password-otp', { state: { email, otp: variables.otp } });
    }
  });

  const { mutateAsync: resendOtp, isPending: isResending } = useMutation({
    mutationFn: resendOtpFn
  });

  const formik = useFormik({
    initialValues: { otp: '' },
    validate: values => {
      const errors: Record<string, string> = {};
      const otp = values.otp.trim();
      if (!otp) {
        errors.otp = 'OTP is required';
      } else if (!/^\d{6}$/.test(otp)) {
        errors.otp = 'Enter a valid 6-digit OTP';
      }
      return errors;
    },
    onSubmit: async values => {
      if (!email) return;
      await mutateAsync({ email, otp: values.otp.trim() });
    }
  });

  if (!email) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-sm border border-gray-200 text-center space-y-4">
          <h2 className="text-xl font-bold text-gray-900">Session Expired</h2>
          <p className="text-sm text-gray-600">Please enter your email again to receive a reset OTP.</p>
          <Link
            to="/forgot-password"
            className="inline-block w-full py-2 px-4 rounded-md text-white bg-primary-600 hover:bg-primary-700 font-medium"
          >
            Go to Forgot Password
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
        <h2 className="text-2xl font-bold text-center text-gray-900 mb-1">Verify OTP</h2>
        <p className="text-center text-sm text-gray-600 mb-6">
          Enter the 6-digit code sent to <span className="font-medium text-gray-900">{email}</span>
        </p>

        <form onSubmit={formik.handleSubmit} className="space-y-4">
          <CustomInput
            label="OTP"
            name="otp"
            type="text"
            formik={formik}
            placeholder="Enter 6-digit OTP"
            startDecorator={<KeyRound size={18} />}
          />

          <button
            type="submit"
            disabled={isPending}
            className="w-full bg-primary-600 hover:bg-primary-700 disabled:bg-gray-400 text-white py-2 px-4 rounded-md font-medium transition-colors"
          >
            {isPending ? 'Verifying...' : 'Verify OTP'}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-sm">
          <button
            type="button"
            disabled={isResending}
            onClick={() => resendOtp(email)}
            className="text-primary-600 hover:text-primary-500 font-medium disabled:text-gray-400"
          >
            {isResending ? 'Resending...' : 'Resend OTP'}
          </button>
          <Link to="/forgot-password" className="text-gray-600 hover:text-gray-800">
            Change email
          </Link>
        </div>
      </div>
    </div>
  );
};

export default VerifyOtp;
