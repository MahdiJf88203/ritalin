import { useRouter } from 'next/router';

export default function Home() {
  const router = useRouter();

  return (
    <div className="py-12 px-4 sm:px-6 lg:px-8 relative">
      <div className="max-w-4xl mx-auto relative z-10">
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold text-white mb-4 drop-shadow-lg">
            سیستم مدیریت خدمات داروخانه دکتر جلیل زاده
          </h1>
          <p className="text-xl text-gray-300 mb-8">
            لطفاً بخش مورد نظر خود را انتخاب کنید
          </p>
        </div>
        
        <div className="grid md:grid-cols-2 gap-8 mt-12">
          {/* دکمه تشکیل پرونده */}
          <button
            onClick={() => router.push('/register')}
            className="glass-card group relative bg-gradient-to-br from-blue-600 to-blue-800 hover:from-blue-700 hover:to-blue-900 text-white p-8 transform transition-all duration-300 hover:scale-105"
          >
            <div className="flex flex-col items-center space-y-4">
              <div className="bg-white/20 rounded-full p-6 group-hover:bg-white/30 transition-all">
                <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold">تشکیل پرونده</h2>
              <p className="text-blue-100 text-sm">
                ثبت اطلاعات بیمار و بارگذاری مدارک
              </p>
            </div>
          </button>

          {/* دکمه چت با داروخانه */}
          <button
            onClick={() => router.push('/customer/login')}
            className="glass-card group relative bg-gradient-to-br from-green-600 to-green-800 hover:from-green-700 hover:to-green-900 text-white p-8 transform transition-all duration-300 hover:scale-105"
          >
            <div className="flex flex-col items-center space-y-4">
              <div className="bg-white/20 rounded-full p-6 group-hover:bg-white/30 transition-all">
                <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold">چت با داروخانه</h2>
              <p className="text-green-100 text-sm">
                ارتباط مستقیم با پشتیبانی داروخانه
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
