import { useState } from 'react';
import { useRouter } from 'next/router';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { customerAuthAPI } from '@/lib/api';
import { setCustomerToken, setCustomerInfo } from '@/lib/auth';
import { toast } from 'react-toastify';

const LoginSchema = Yup.object().shape({
  phoneNumber: Yup.string()
    .required('شماره تماس الزامی است')
    .matches(/^09\d{9}$/, 'شماره تماس معتبر نیست'),
  password: Yup.string().required('رمز عبور الزامی است'),
});

export default function CustomerLogin() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const formik = useFormik({
    initialValues: {
      phoneNumber: '',
      password: '',
    },
    validationSchema: LoginSchema,
    onSubmit: async (values) => {
      setLoading(true);
      try {
        const response = await customerAuthAPI.login(values.phoneNumber, values.password);
        
        setCustomerToken(response.data.token);
        setCustomerInfo(response.data.customer);
        toast.success('ورود با موفقیت انجام شد');
        router.push('/chat');
      } catch (error: any) {
        const errorMessage = error.response?.data?.message || 
                            error.response?.data?.errors?.[0]?.msg ||
                            'خطا در ورود';
        toast.error(errorMessage);
      } finally {
        setLoading(false);
      }
    },
  });

  return (
    <div className="min-h-screen flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 relative">
      <div className="max-w-md w-full space-y-8 relative z-10">
        <div className="glass-card p-8">
          <div className="text-center mb-6">
            <h2 className="text-3xl font-extrabold text-white mb-2">
              ورود مشتری
            </h2>
            <p className="text-gray-300 text-sm">
              برای استفاده از چت، لطفاً وارد شوید
            </p>
          </div>

          <form className="mt-8 space-y-6" onSubmit={formik.handleSubmit}>
            <div className="space-y-4">
              <div>
                <label htmlFor="phoneNumber" className="label">
                  شماره تماس
                </label>
                <input
                  id="phoneNumber"
                  name="phoneNumber"
                  type="tel"
                  className="input"
                  placeholder="09123456789"
                  value={formik.values.phoneNumber}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                />
                {formik.touched.phoneNumber && formik.errors.phoneNumber && (
                  <p className="mt-1 text-sm text-red-400">{formik.errors.phoneNumber}</p>
                )}
              </div>

              <div>
                <label htmlFor="password" className="label">
                  رمز عبور
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  className="input"
                  placeholder="رمز عبور خود را وارد کنید"
                  value={formik.values.password}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                />
                {formik.touched.password && formik.errors.password && (
                  <p className="mt-1 text-sm text-red-400">{formik.errors.password}</p>
                )}
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={loading}
                className="w-full btn btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'در حال ورود...' : 'ورود'}
              </button>
            </div>

            <div className="text-center">
              <p className="text-sm text-gray-400">
                هنوز ثبت‌نام نکرده‌اید؟{' '}
                <button
                  type="button"
                  onClick={() => router.push('/customer/register')}
                  className="text-indigo-400 hover:text-indigo-300 font-medium"
                >
                  ثبت‌نام
                </button>
              </p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

