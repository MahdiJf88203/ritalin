import PatientRegistrationForm from '@/components/PatientRegistrationForm';

export default function RegisterPage() {
  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 relative">
      <div className="glass-card max-w-3xl mx-auto relative z-10 p-8">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-white mb-2 drop-shadow-lg">
            تشکیل پرونده بیمار
          </h1>
          <p className="text-lg text-gray-300">
            لطفا اطلاعات خود را وارد کنید
          </p>
        </div>
        <PatientRegistrationForm />
      </div>
    </div>
  );
}

