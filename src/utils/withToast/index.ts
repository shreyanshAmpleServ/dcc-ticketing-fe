import toast from 'react-hot-toast';
import { startMobileLoader, stopMobileLoader } from 'utils/mobileLoader';
import { isPhoneView } from 'utils/mobileView';

const getErrorMessage = (error: any): string =>
  error?.response?.data?.message || error?.message || 'An unexpected error occurred. Please try again.';

/**
 * Wraps a promise-returning function with loading & toast feedback.
 * On phone view, suppresses the "Processing..." toast and shows the Android-style loader instead.
 *
 * @param {Function} fn - The function to wrap.
 * @returns {Promise<any>} The promise returned by fn.
 */
const withToast = (fn: () => Promise<any>) => {
  if (isPhoneView()) {
    startMobileLoader();
    let promise: Promise<any>;
    try {
      promise = fn();
    } catch (error) {
      stopMobileLoader();
      toast.error(getErrorMessage(error));
      throw error;
    }

    Promise.resolve(promise).then(
      (response: { data?: any; message?: string }) => {
        stopMobileLoader();
        if (response?.message) {
          toast.success(response.message);
        }
      },
      (error: any) => {
        stopMobileLoader();
        toast.error(getErrorMessage(error));
      }
    );

    return promise;
  }

  const toastOptions = {
    /**
     * The message to display when the promise is pending.
     */
    loading: 'Processing...',
    /**
     * A function that takes the response and returns the success message.
     *
     * @param {Object} response - The response object.
     * @param {string} response.message - The success message.
     * @returns {string} The success message.
     */
    success: (response: { data: PromiseLike<any>; message: string }): string => response?.message,
    /**
     * A function that takes the error and returns the error message.
     *
     * @param {Object} error - The error object.
     * @returns {string} The error message.
     */
    error: getErrorMessage
  };

  return toast.promise(fn(), toastOptions);
};

export default withToast;
