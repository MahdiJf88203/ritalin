import { useState } from 'react';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { patientAPI } from '@/lib/api';
import { toast } from 'react-toastify';

const PatientSchema = Yup.object().shape({
  firstName: Yup.string().required('نام الزامی است'),
  lastName: Yup.string().required('نام خانوادگی الزامی است'),
  phoneNumber: Yup.string()
    .required('شماره همراه الزامی است')
    .matches(/^09\d{9}$/, 'شماره همراه معتبر نیست'),
  nationalId: Yup.string()
    .required('کد ملی الزامی است')
    .matches(/^\d{10}$/, 'کد ملی باید ۱۰ رقم باشد'),
  medication: Yup.string(),
});

export default function PatientRegistrationForm() {
  const [loading, setLoading] = useState(false);
  const [patientId, setPatientId] = useState<string | null>(null);
  const [documents, setDocuments] = useState<File[]>([]);
  const [documentTypes, setDocumentTypes] = useState<string[]>([]);

  const formik = useFormik({
    initialValues: {
      firstName: '',
      lastName: '',
      phoneNumber: '',
      nationalId: '',
      medication: '',
    },
    validationSchema: PatientSchema,
    onSubmit: async (values) => {
      setLoading(true);
      try {
        const response = await patientAPI.register({
          ...values,
          documents,
          documentTypes,
        });
        setPatientId(response.data.patientId);
        toast.success(`ثبت‌نام با موفقیت انجام شد. شناسه بیمار: ${response.data.patientId}`);
        formik.resetForm();
        setDocuments([]);
        setDocumentTypes([]);
      } catch (error: any) {
        toast.error(error.response?.data?.message || 'خطا در ثبت اطلاعات');
      } finally {
        setLoading(false);
      }
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      setDocuments([...documents, ...files]);
      setDocumentTypes([...documentTypes, ...files.map(() => 'other')]);
    }
  };

  const removeDocument = (index: number) => {
    setDocuments(documents.filter((_, i) => i !== index));
    setDocumentTypes(documentTypes.filter((_, i) => i !== index));
  };

  const updateDocumentType = (index: number, type: string) => {
    const newTypes = [...documentTypes];
    newTypes[index] = type;
    setDocumentTypes(newTypes);
  };

  if (patientId) {
    return (
      <div className="glass-card text-center p-6">
        <div className="mb-4">
          <svg
            className="mx-auto h-12 w-12 text-green-500"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">
          ثبت‌نام با موفقیت انجام شد
        </h2>
        <p className="text-lg text-gray-300 mb-4">
          شناسه بیمار شما: <span className="font-bold text-indigo-400">{patientId}</span>
        </p>
        <p className="text-sm text-gray-400 mb-6">
          لطفا این شناسه را یادداشت کنید.
        </p>
        <button
          onClick={() => {
            setPatientId(null);
            formik.resetForm();
            setDocuments([]);
            setDocumentTypes([]);
          }}
          className="btn btn-primary"
        >
          ثبت بیمار جدید
        </button>
      </div>
    );
  }

  return (
    <div className="glass-card p-6">
      <form onSubmit={formik.handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label htmlFor="firstName" className="label">
              نام بیمار
            </label>
            <input
              id="firstName"
              name="firstName"
              type="text"
              className="input"
              value={formik.values.firstName}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
            />
            {formik.touched.firstName && formik.errors.firstName && (
              <p className="mt-1 text-sm text-red-400">{formik.errors.firstName}</p>
            )}
          </div>

          <div>
            <label htmlFor="lastName" className="label">
              نام خانوادگی بیمار
            </label>
            <input
              id="lastName"
              name="lastName"
              type="text"
              className="input"
              value={formik.values.lastName}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
            />
            {formik.touched.lastName && formik.errors.lastName && (
              <p className="mt-1 text-sm text-red-400">{formik.errors.lastName}</p>
            )}
          </div>

          <div>
            <label htmlFor="phoneNumber" className="label">
              شماره همراه
            </label>
            <input
              id="phoneNumber"
              name="phoneNumber"
              type="text"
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
            <label htmlFor="nationalId" className="label">
              کد ملی بیمار
            </label>
            <input
              id="nationalId"
              name="nationalId"
              type="text"
              className="input"
              placeholder="1234567890"
              value={formik.values.nationalId}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
            />
            {formik.touched.nationalId && formik.errors.nationalId && (
              <p className="mt-1 text-sm text-red-400">{formik.errors.nationalId}</p>
            )}
          </div>
        </div>

        <div>
          <label className="label">
            انتخاب نوع دارو (اختیاری)
          </label>
          <div className="space-y-2">
            <div className="flex items-center">
              <input
                id="medication-ritalin"
                name="medication"
                type="radio"
                value="ritalin"
                checked={formik.values.medication === 'ritalin'}
                onChange={formik.handleChange}
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300"
              />
              <label htmlFor="medication-ritalin" className="mr-3 block text-sm font-medium text-gray-200">
                ریتالین(متیل فنیدیت)
              </label>
            </div>
            <div className="flex items-center">
              <input
                id="medication-vyas"
                name="medication"
                type="radio"
                value="vyas"
                checked={formik.values.medication === 'vyas'}
                onChange={formik.handleChange}
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300"
              />
              <label htmlFor="medication-vyas" className="mr-3 block text-sm font-medium text-gray-200">
                ویاس
              </label>
            </div>
            <div className="flex items-center">
              <input
                id="medication-modafinil"
                name="medication"
                type="radio"
                value="modafinil"
                checked={formik.values.medication === 'modafinil'}
                onChange={formik.handleChange}
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300"
              />
              <label htmlFor="medication-modafinil" className="mr-3 block text-sm font-medium text-gray-200">
                مدافنیل
              </label>
            </div>
            <div className="flex items-center">
              <input
                id="medication-oxycodone"
                name="medication"
                type="radio"
                value="oxycodone"
                checked={formik.values.medication === 'oxycodone'}
                onChange={formik.handleChange}
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300"
              />
              <label htmlFor="medication-oxycodone" className="mr-3 block text-sm font-medium text-gray-200">
                اکسی کدون
              </label>
            </div>
            <div className="flex items-center">
              <input
                id="medication-other"
                name="medication"
                type="radio"
                value="other"
                checked={formik.values.medication === 'other'}
                onChange={formik.handleChange}
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300"
              />
              <label htmlFor="medication-other" className="mr-3 block text-sm font-medium text-gray-200">
                سایر
              </label>
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="documents" className="label">
            آپلود مدارک (کارت ملی، سند منزل و غیره)
          </label>
          <input
            id="documents"
            name="documents"
            type="file"
            multiple
            accept="image/*,.pdf"
            className="input"
            onChange={handleFileChange}
          />
          <p className="mt-1 text-sm text-gray-400">
            فرمت‌های مجاز: JPG, PNG, PDF (حداکثر ۱۰ مگابایت)
          </p>

          {documents.length > 0 && (
            <div className="mt-4 space-y-2">
              {documents.map((file, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 bg-gray-800/60 rounded-lg border border-gray-700"
                >
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-200">{file.name}</p>
                    <p className="text-xs text-gray-400">
                      {(file.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                  <select
                    value={documentTypes[index] || 'other'}
                    onChange={(e) => updateDocumentType(index, e.target.value)}
                    className="ml-2 px-2 py-1 text-sm bg-gray-800 border border-gray-700 rounded text-gray-200"
                  >
                    <option value="national_id">کارت ملی</option>
                    <option value="home_document">سند منزل</option>
                    <option value="other">سایر</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => removeDocument(index)}
                    className="ml-2 text-red-400 hover:text-red-300"
                  >
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <button
            type="submit"
            disabled={loading}
            className="w-full btn btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'در حال ثبت...' : 'ثبت اطلاعات'}
          </button>
        </div>
      </form>
    </div>
  );
}

