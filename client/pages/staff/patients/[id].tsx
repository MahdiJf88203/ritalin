import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import { patientAPI, documentAPI } from '@/lib/api';
import { isAuthenticated } from '@/lib/auth';
import { toast } from 'react-toastify';

interface Patient {
  id: number;
  patient_id: string;
  first_name: string;
  last_name: string;
  phone_number: string;
  national_id: string;
  created_at: string;
}

interface Document {
  id: number;
  file_name: string;
  file_path: string;
  file_type: string;
  file_size: number;
  document_type: string;
  uploaded_at: string;
}

export default function PatientDetailPage() {
  const router = useRouter();
  const { id } = router.query;
  const [patient, setPatient] = useState<Patient | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPatientData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const response = await patientAPI.getById(id as string);
      setPatient(response.data.patient);
      setDocuments(response.data.documents);
    } catch (error: any) {
      toast.error('خطا در بارگذاری اطلاعات بیمار');
      router.push('/staff/patients');
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    if (!isAuthenticated()) {
      router.push('/login');
      return;
    }

    if (id) {
      fetchPatientData();
    }
  }, [id, router, fetchPatientData]);

  const handleViewDocument = async (documentId: number) => {
    try {
      const response = await documentAPI.get(documentId);
      const blob = new Blob([response.data], { type: response.headers['content-type'] });
      const url = window.URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch (error: any) {
      toast.error('خطا در نمایش سند');
    }
  };

  const handlePrintDocument = async (documentId: number) => {
    try {
      const response = await documentAPI.get(documentId);
      const blob = new Blob([response.data], { type: response.headers['content-type'] });
      const url = window.URL.createObjectURL(blob);
      const printWindow = window.open(url, '_blank');
      if (printWindow) {
        printWindow.onload = () => {
          setTimeout(() => {
            printWindow.print();
          }, 500);
        };
      }
    } catch (error: any) {
      toast.error('خطا در پرینت سند');
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center py-12">
            <p className="text-gray-400">در حال بارگذاری...</p>
          </div>
        </div>
      </Layout>
    );
  }

  if (!patient) {
    return null;
  }

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <button
          onClick={() => router.back()}
          className="mb-4 text-indigo-400 hover:text-indigo-300 flex items-center transition-colors"
        >
          <svg
            className="w-5 h-5 ml-1"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
          بازگشت
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-card p-6">
            <h2 className="text-2xl font-bold text-white mb-4">
              اطلاعات بیمار
            </h2>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-400">شناسه بیمار</label>
                <p className="text-lg text-white">{patient.patient_id}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-400">نام و نام خانوادگی</label>
                <p className="text-lg text-white">
                  {patient.first_name} {patient.last_name}
                </p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-400">شماره همراه</label>
                <p className="text-lg text-white">{patient.phone_number}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-400">کد ملی</label>
                <p className="text-lg text-white">{patient.national_id}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-400">تاریخ ثبت</label>
                <p className="text-lg text-white">
                  {new Date(patient.created_at).toLocaleDateString('fa-IR')}
                </p>
              </div>
            </div>
          </div>

          <div className="glass-card p-6">
            <h2 className="text-2xl font-bold text-white mb-4">مدارک</h2>
            {documents.length === 0 ? (
              <p className="text-gray-400">مدرکی یافت نشد</p>
            ) : (
              <div className="space-y-3">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between p-3 bg-gray-800/60 rounded-lg border border-gray-700"
                  >
                    <div className="flex-1">
                      <p className="text-sm font-medium text-white">{doc.file_name}</p>
                      <p className="text-xs text-gray-400">
                        {(doc.file_size / 1024 / 1024).toFixed(2)} MB -{' '}
                        {doc.document_type === 'national_id'
                          ? 'کارت ملی'
                          : doc.document_type === 'home_document'
                          ? 'سند منزل'
                          : 'سایر'}
                      </p>
                    </div>
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleViewDocument(doc.id)}
                        className="px-3 py-1 text-sm bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded hover:from-indigo-500 hover:to-purple-500 transition-all"
                      >
                        مشاهده
                      </button>
                      <button
                        onClick={() => handlePrintDocument(doc.id)}
                        className="px-3 py-1 text-sm bg-gray-700 text-white rounded hover:bg-gray-600 transition-colors"
                      >
                        پرینت
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}

