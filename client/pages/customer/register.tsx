import { useState } from 'react';
import { useRouter } from 'next/router';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { customerAuthAPI } from '@/lib/api';
import { setCustomerToken, setCustomerInfo } from '@/lib/auth';
import { toast } from 'react-toastify';

const RegisterSchema = Yup.object().shape({
  phoneNumber: Yup.string()
    .required('شماره تماس الزامی است')
    .matches(/^09\d{9}$/, 'شماره تماس معتبر نیست'),
  password: Yup.string()
    .required('رمز عبور الزامی است')
    .min(6, 'رمز عبور باید حداقل ۶ کاراکتر باشد'),
  confirmPassword: Yup.string()
    .required('تکرار رمز عبور الزامی است')
    .oneOf([Yup.ref('password')], 'رمز عبور و تکرار آن باید یکسان باشند'),
  email: Yup.string()
    .email('ایمیل معتبر نیست')
    .optional(),
  firstName: Yup.string().optional(),
  lastName: Yup.string().optional(),
});

export default function CustomerRegister() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const formik = useFormik({
    initialValues: {
      phoneNumber: '',
      password: '',
      confirmPassword: '',
      email: '',
      firstName: '',
      lastName: '',
    },
    validationSchema: RegisterSchema,
    onSubmit: async (values) => {
      setLoading(true);
      try {
        const response = await customerAuthAPI.register({
          phoneNumber: values.phoneNumber,
          password: values.password,
          email: values.email || undefined,
          firstName: values.firstName || undefined,
          lastName: values.lastName || undefined,
        });

        setCustomerToken(response.data.token);
        setCustomerInfo(response.data.customer);
        toast.success('ثبت‌نام با موفقیت انجام شد');
        router.push('/chat');
      } catch (error: any) {
        const errorMessage = error.response?.data?.message || 
                            error.response?.data?.errors?.[0]?.msg ||
                            'خطا در ثبت‌نام';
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
              ثبت‌نام مشتری
            </h2>
            <p className="text-gray-300 text-sm">
              برای استفاده از چت، لطفاً ثبت‌نام کنید
            </p>
          </div>

          <form className="mt-8 space-y-6" onSubmit={formik.handleSubmit}>
            <div className="space-y-4">
              <div>
                <label htmlFor="phoneNumber" className="label">
                  شماره تماس <span className="text-red-400">*</span>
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
                  رمز عبور <span className="text-red-400">*</span>
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  className="input"
                  placeholder="حداقل ۶ کاراکتر"
                  value={formik.values.password}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                />
                {formik.touched.password && formik.errors.password && (
                  <p className="mt-1 text-sm text-red-400">{formik.errors.password}</p>
                )}
              </div>

              <div>
                <label htmlFor="confirmPassword" className="label">
                  تکرار رمز عبور <span className="text-red-400">*</span>
                </label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  className="input"
                  placeholder="رمز عبور را دوباره وارد کنید"
                  value={formik.values.confirmPassword}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                />
                {formik.touched.confirmPassword && formik.errors.confirmPassword && (
                  <p className="mt-1 text-sm text-red-400">{formik.errors.confirmPassword}</p>
                )}
              </div>

              <div>
                <label htmlFor="email" className="label">
                  ایمیل (اختیاری)
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  className="input"
                  placeholder="ali@example.com"
                  value={formik.values.email}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                />
                {formik.touched.email && formik.errors.email && (
                  <p className="mt-1 text-sm text-red-400">{formik.errors.email}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="firstName" className="label">
                    نام (اختیاری)
                  </label>
                  <input
                    id="firstName"
                    name="firstName"
                    type="text"
                    className="input"
                    placeholder="علی"
                    value={formik.values.firstName}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                  />
                </div>

                <div>
                  <label htmlFor="lastName" className="label">
                    نام خانوادگی (اختیاری)
                  </label>
                  <input
                    id="lastName"
                    name="lastName"
                    type="text"
                    className="input"
                    placeholder="احمدی"
                    value={formik.values.lastName}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                  />
                </div>
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={loading}
                className="w-full btn btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'در حال ثبت‌نام...' : 'ثبت‌نام'}
              </button>
            </div>

            <div className="text-center">
              <p className="text-sm text-gray-400">
                قبلاً ثبت‌نام کرده‌اید؟{' '}
                <button
                  type="button"
                  onClick={() => router.push('/customer/login')}
                  className="text-indigo-400 hover:text-indigo-300 font-medium"
                >
                  ورود
                </button>
              </p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

