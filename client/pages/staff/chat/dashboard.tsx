import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import { isAuthenticated } from '@/lib/auth';
import { chatAPI } from '@/lib/chatAPI';
import { toast } from 'react-toastify';

export default function ChatDashboard() {
  const router = useRouter();
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated()) {
      router.push('/login');
      return;
    }

    loadAnalytics();
  }, [router]);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      const response = await chatAPI.getAnalytics();
      setAnalytics(response.data);
    } catch (error) {
      toast.error('خطا در بارگذاری آمار');
    } finally {
      setLoading(false);
    }
  };

  if (!isAuthenticated()) {
    return null;
  }

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-400">در حال بارگذاری...</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="p-6">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-white">داشبورد چت</h1>
          <p className="text-gray-400 mt-2">آمار و تحلیل سیستم چت</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="glass-card bg-gradient-to-br from-blue-600 to-blue-800 p-6">
            <div className="text-blue-200 text-sm mb-2">مکالمات امروز</div>
            <div className="text-3xl font-bold text-white">
              {analytics?.todayConversations || 0}
            </div>
          </div>

          <div className="glass-card bg-gradient-to-br from-green-600 to-green-800 p-6">
            <div className="text-green-200 text-sm mb-2">پیام‌های امروز</div>
            <div className="text-3xl font-bold text-white">
              {analytics?.todayMessages || 0}
            </div>
          </div>

          <div className="glass-card bg-gradient-to-br from-purple-600 to-purple-800 p-6">
            <div className="text-purple-200 text-sm mb-2">متوسط زمان پاسخ (دقیقه)</div>
            <div className="text-3xl font-bold text-white">
              {analytics?.avgResponseTime ? Math.round(analytics.avgResponseTime) : 0}
            </div>
          </div>

          <div className="glass-card bg-gradient-to-br from-orange-600 to-orange-800 p-6">
            <div className="text-orange-200 text-sm mb-2">مکالمات بسته شده</div>
            <div className="text-3xl font-bold text-white">
              {analytics?.closedConversations || 0}
            </div>
          </div>
        </div>

        {/* Operator Performance */}
        <div className="glass-card bg-gray-800 p-6">
          <h2 className="text-xl font-bold text-white mb-4">عملکرد اپراتورها</h2>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-700">
                  <th className="text-right py-3 px-4 text-gray-300">نام اپراتور</th>
                  <th className="text-right py-3 px-4 text-gray-300">وضعیت</th>
                  <th className="text-right py-3 px-4 text-gray-300">تعداد مکالمات</th>
                  <th className="text-right py-3 px-4 text-gray-300">تعداد پیام‌ها</th>
                </tr>
              </thead>
              <tbody>
                {analytics?.operatorPerformance?.length > 0 ? (
                  analytics.operatorPerformance.map((op: any) => (
                    <tr key={op.id} className="border-b border-gray-700 hover:bg-gray-700/50">
                      <td className="py-3 px-4 text-white">{op.username}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-1 rounded text-xs ${
                          op.is_online ? 'bg-green-500/20 text-green-400' : 'bg-gray-500/20 text-gray-400'
                        }`}>
                          {op.is_online ? 'آنلاین' : 'آفلاین'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-gray-300">{op.total_conversations || 0}</td>
                      <td className="py-3 px-4 text-gray-300">{op.total_messages || 0}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-gray-400">
                      داده‌ای وجود ندارد
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Layout>
  );
}

