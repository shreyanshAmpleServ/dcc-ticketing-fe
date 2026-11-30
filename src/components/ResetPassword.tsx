import { useMutation } from '@tanstack/react-query';
import axiosInstance from 'configs/axios';
import { useFormik } from 'formik';
import { Lock, Ticket } from 'lucide-react';
import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import CustomInput from 'shared/CustomInput';
import withToast from 'utils/withToast';

const resetPasswordFn = async ({ token, password }: { token: string; password: string }) => {
  const { data } = await withToast(() => axiosInstance.post(`reset-password/${token}`, { password }));
  return data;
};

const ResetPassword: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  if (!token) {
    return <div>Invalid reset link</div>;
  }
  // const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();

  const { mutateAsync, isPending, isSuccess } = useMutation({
    mutationFn: resetPasswordFn,
    onSuccess: () => {
      setTimeout(() => navigate('/login'), 2000);
    }
  });

  const formik = useFormik({
    initialValues: { password: '' },
    onSubmit: async values => {
      if (!token) return;
      await mutateAsync({ token, password: values.password });
    }
  });

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12">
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
            <p className="text-green-600 text-center text-sm">Password updated successfully. Redirecting to login…</p>
          ) : (
            <form onSubmit={formik.handleSubmit} className="space-y-6">
              <CustomInput
                label="New Password"
                formik={formik}
                name="password"
                type="password"
                placeholder="Enter new password"
                startDecorator={<Lock size={20} />}
              />

              <button
                type="submit"
                disabled={isPending}
                className="w-full py-2 px-4 rounded-md text-white bg-primary-600 hover:bg-primary-700 disabled:bg-gray-400"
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
