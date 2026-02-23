import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/router';
import { patientAPI } from '@/lib/api';
import { toast } from 'react-toastify';

interface Patient {
  id: number;
  patient_id: string;
  first_name: string;
  last_name: string;
  phone_number: string;
  national_id: string;
  medication?: string;
  document_count: number;
  created_at: string;
}

// Helper function to display medication names in Persian
const medicationDisplayName = (medication: string) => {
  const medicationNames: { [key: string]: string } = {
    'ritalin': 'ریتالین',
    'vyas': 'ویاس',
    'modafinil': 'مدافنیل',
    'oxycodone': 'اکسی کدون',
    'other': 'سایر'
  };
  return medicationNames[medication] || medication;
};

export default function PatientList() {
  const router = useRouter();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    try {
      const response = await patientAPI.getAll(page, 10, search);
      setPatients(response.data.patients);
      setTotalPages(response.data.pagination.pages);
    } catch (error: any) {
      toast.error('خطا در بارگذاری اطلاعات');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchPatients();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-white mb-4">لیست بیماران</h2>
        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            type="text"
            placeholder="جستجو بر اساس نام، کد ملی یا شناسه بیمار..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 input"
          />
          <button type="submit" className="btn btn-primary">
            جستجو
          </button>
        </form>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <p className="text-gray-400">در حال بارگذاری...</p>
        </div>
      ) : patients.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-400">بیماری یافت نشد</p>
        </div>
      ) : (
        <>
          <div className="glass-card bg-gray-900/80 backdrop-blur-md overflow-hidden">
            <ul className="divide-y divide-gray-800">
              {patients.map((patient) => (
                <li
                  key={patient.id}
                  onClick={() => router.push(`/staff/patients/${patient.id}`)}
                  className="cursor-pointer hover:bg-gray-800/50 transition-colors"
                >
                  <div className="px-4 py-4 sm:px-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <div>
                          <p className="text-sm font-medium text-white">
                            {patient.first_name} {patient.last_name}
                          </p>
                          <p className="text-sm text-gray-400">
                            شناسه: {patient.patient_id}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-4">
                        <div className="text-right">
                          <p className="text-sm text-white">
                            کد ملی: {patient.national_id}
                          </p>
                          <p className="text-sm text-gray-400">
                            {patient.phone_number}
                          </p>
                          {patient.medication && (
                            <p className="text-sm text-blue-400">
                              دارو: {medicationDisplayName(patient.medication)}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center">
                          <svg
                            className="w-5 h-5 text-gray-500"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                            />
                          </svg>
                          <span className="ml-1 text-sm text-gray-400">
                            {patient.document_count} سند
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex justify-center space-x-2">
              <button
                onClick={() => setPage(page - 1)}
                disabled={page === 1}
                className="btn btn-secondary disabled:opacity-50"
              >
                قبلی
              </button>
              <span className="px-4 py-2 text-sm text-gray-300">
                صفحه {page} از {totalPages}
              </span>
              <button
                onClick={() => setPage(page + 1)}
                disabled={page === totalPages}
                className="btn btn-secondary disabled:opacity-50"
              >
                بعدی
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

