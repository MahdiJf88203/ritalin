import { useEffect } from 'react';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import PatientList from '@/components/PatientList';
import { isAuthenticated } from '@/lib/auth';

export default function PatientsPage() {
  const router = useRouter();

  useEffect(() => {
    if (!isAuthenticated()) {
      router.push('/login');
    }
  }, [router]);

  if (!isAuthenticated()) {
    return null;
  }

  return (
    <Layout>
      <PatientList />
    </Layout>
  );
}

