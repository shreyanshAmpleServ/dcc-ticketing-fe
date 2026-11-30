import { useMutation } from '@tanstack/react-query';
import { useFormik } from 'formik';
import { Mail, Ticket } from 'lucide-react';
import React from 'react';
import { useNavigate } from 'react-router-dom';
import CustomInput from 'shared/CustomInput';
import axios from 'axios';

const sendOtpFn = async (email: string) => {
  const { data } = await axios.post('/api/auth/forgot-password', {
    email,
    FRONTEND_URL: window.location.origin
  });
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
    onSubmit: async values => {
      await mutateAsync(values.email);
    }
  });

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-md bg-white p-6 rounded-lg shadow">
        <div className="flex justify-center mb-4">
          <Ticket className="h-8 w-8 text-primary-600" />
        </div>

        <h2 className="text-xl font-bold text-center mb-2">Reset via OTP</h2>

        <form onSubmit={formik.handleSubmit} className="space-y-4">
          <CustomInput
            label="Email"
            name="email"
            type="email"
            formik={formik}
            placeholder="Enter your email"
            startDecorator={<Mail size={18} />}
          />

          <button type="submit" disabled={isPending} className="w-full bg-primary-600 text-white py-2 rounded">
            {isPending ? 'Sending OTP...' : 'Send OTP'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ForgotPasswordOtp;
