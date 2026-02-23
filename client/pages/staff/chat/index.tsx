import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import { isAuthenticated } from '@/lib/auth';
import { chatAPI } from '@/lib/chatAPI';
import createSocket from '@/lib/socket';
import { io, Socket } from 'socket.io-client';
import { toast } from 'react-toastify';
import OperatorChatPanel from '@/components/OperatorChatPanel';

export default function StaffChatPage() {
  const router = useRouter();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [conversations, setConversations] = useState<any[]>([]);
  const [filteredConversations, setFilteredConversations] = useState<any[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<number | null>(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [customerHistory, setCustomerHistory] = useState<any[]>([]);
  const [operators, setOperators] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showConversationsList, setShowConversationsList] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('open,assigned,waiting');
  const [searchQuery, setSearchQuery] = useState('');
  const [showHistory, setShowHistory] = useState(false);

  const loadConversations = useCallback(async (filter?: string) => {
    try {
      setLoading(true);
      // Get conversations based on filter
      const params = filter ? { status: filter } : {};
      const response = await chatAPI.getConversations(params);
      console.log('Loaded conversations:', response.data);
      setConversations(response.data.conversations || []);
      setFilteredConversations(response.data.conversations || []);
    } catch (error: any) {
      console.error('Error loading conversations:', error);
      toast.error('خطا در بارگذاری مکالمات');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadCustomerHistory = useCallback(async (customerId: string) => {
    try {
      const response = await chatAPI.getCustomerHistory(customerId);
      setCustomerHistory(response.data);
      setShowHistory(true);
    } catch (error) {
      console.error('Error loading customer history:', error);
      toast.error('خطا در بارگذاری تاریخچه');
    }
  }, []);

  // Filter conversations based on search query
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredConversations(conversations);
      return;
    }

    const query = searchQuery.toLowerCase().trim();
    const filtered = conversations.filter(conv => {
      const name = (conv.customer_name || '').toLowerCase();
      const phone = (conv.customer_phone || '').toLowerCase();
      return name.includes(query) || phone.includes(query);
    });
    setFilteredConversations(filtered);
  }, [searchQuery, conversations]);

  const initializeSocket = useCallback(() => {
    const newSocket = createSocket();

    newSocket.on('connect', () => {
      console.log('Operator connected');
      newSocket.emit('operator:connect');
    });

    newSocket.on('operator:connected', (data) => {
      console.log('Operator connected:', data);
    });

    newSocket.on('conversation:new_message', (data) => {
      toast.info(`پیام جدید از ${data.customerName}`);
      loadConversations(statusFilter);
    });

    newSocket.on('customer:online', (data) => {
      loadConversations(statusFilter);
    });

    newSocket.on('error', (error) => {
      toast.error(error.message);
    });

    setSocket(newSocket);
  }, [loadConversations, statusFilter]);

  const loadOperators = useCallback(async () => {
    try {
      const response = await chatAPI.getOperators();
      setOperators(response.data);
    } catch (error) {
      console.error('Error loading operators:', error);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated()) {
      router.push('/login');
      return;
    }

    initializeSocket();
    loadConversations(statusFilter);
    loadOperators();
  }, [router, initializeSocket, loadConversations, loadOperators, statusFilter]);

  useEffect(() => {
    return () => {
      if (socket) {
        socket.close();
      }
    };
  }, [socket]);

  const handleSelectConversation = (conversationId: number, customerId?: string) => {
    setSelectedConversation(conversationId);
    if (customerId) {
      setSelectedCustomerId(customerId);
      loadCustomerHistory(customerId);
    }
  };

  const handleAssignConversation = async (conversationId: number, operatorId: number) => {
    try {
      await chatAPI.assignConversation(conversationId, operatorId);
      toast.success('مکالمه اختصاص داده شد');
      loadConversations(statusFilter);
    } catch (error) {
      toast.error('خطا در اختصاص مکالمه');
    }
  };

  if (!isAuthenticated()) {
    return null;
  }

  return (
    <Layout>
      <div className="flex h-[calc(100vh-4rem)] relative">
        {/* Conversations List */}
        <div className={`${selectedConversation ? 'hidden lg:flex' : 'flex'} w-full lg:w-1/3 xl:w-1/4 2xl:w-1/5 border-r border-gray-700 bg-gray-900 flex flex-col absolute lg:relative inset-0 z-20 lg:z-auto`}>
          <div className="p-3 sm:p-4 lg:p-5 xl:p-6 bg-gray-800 border-b border-gray-700 flex items-center justify-between">
            <h2 className="text-lg sm:text-xl lg:text-2xl xl:text-3xl font-bold text-white">مکالمات</h2>
            <div className="flex items-center space-x-2 space-x-reverse">
              <button
                onClick={() => loadConversations(statusFilter)}
                className="text-xs sm:text-sm text-gray-400 hover:text-white px-2 py-1"
              >
                بروزرسانی
              </button>
              <button
                onClick={() => {
                  setStatusFilter('');
                  loadConversations('');
                }}
                className="text-xs sm:text-sm text-blue-400 hover:text-blue-300 px-2 py-1"
                title="نمایش همه"
              >
                همه
              </button>
              {selectedConversation && (
                <button
                  onClick={() => setSelectedConversation(null)}
                  className="lg:hidden text-gray-400 hover:text-white p-1"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          </div>
          
          {/* Search Bar */}
          <div className="p-3 bg-gray-800 border-b border-gray-700">
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجو بر اساس نام یا شماره تماس..."
                className="w-full px-4 py-2 bg-gray-900 border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 pr-10"
              />
              <svg className="absolute right-3 top-2.5 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="p-4 text-center text-gray-400 text-sm">در حال بارگذاری...</div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-4 text-center text-gray-400 text-sm">
                {searchQuery ? 'نتیجه‌ای یافت نشد' : 'مکالمه‌ای وجود ندارد'}
              </div>
            ) : (
              filteredConversations.map((conv) => (
                <div
                  key={conv.id}
                  onClick={() => {
                    handleSelectConversation(conv.id, conv.customer_id);
                    setShowConversationsList(false);
                  }}
                  className={`p-3 sm:p-4 border-b border-gray-700 cursor-pointer hover:bg-gray-800 transition-colors ${
                    selectedConversation === conv.id ? 'bg-gray-800' : ''
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-white text-sm sm:text-base lg:text-lg xl:text-xl truncate">{conv.customer_name || 'مشتری'}</div>
                      <div className="text-xs sm:text-sm lg:text-base text-gray-400 truncate">{conv.customer_phone}</div>
                    </div>
                    <div className="text-xs sm:text-sm lg:text-base text-gray-500 flex-shrink-0 mr-2">
                      {new Date(conv.last_message_at || conv.created_at).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center">
                    <span className={`text-xs sm:text-sm lg:text-base px-2 sm:px-3 py-0.5 sm:py-1 rounded ${
                      conv.status === 'open' ? 'bg-yellow-500/20 text-yellow-400' :
                      conv.status === 'assigned' ? 'bg-blue-500/20 text-blue-400' :
                      'bg-gray-500/20 text-gray-400'
                    }`}>
                      {conv.status === 'open' ? 'باز' : conv.status === 'assigned' ? 'اختصاص داده شده' : conv.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Chat Panel */}
        <div className={`${selectedConversation ? 'flex' : 'hidden lg:flex'} flex-1 flex relative`}>
          {selectedConversation ? (
            <>
              {/* Main Chat Area */}
              <div className="flex-1 flex flex-col">
                <div className="lg:hidden p-3 bg-gray-800 border-b border-gray-700 flex items-center">
                  <button
                    onClick={() => {
                      setSelectedConversation(null);
                      setShowConversationsList(true);
                    }}
                    className="text-gray-400 hover:text-white p-1 mr-2"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                  <span className="text-sm text-gray-300">بازگشت به لیست</span>
                  {customerHistory.length > 0 && (
                    <button
                      onClick={() => setShowHistory(!showHistory)}
                      className="mr-auto text-blue-400 hover:text-blue-300 px-3 py-1 text-sm"
                    >
                      {showHistory ? 'چت' : 'تاریخچه'}
                    </button>
                  )}
                </div>
                <OperatorChatPanel
                  conversationId={selectedConversation}
                  socket={socket}
                  operators={operators}
                  onAssign={handleAssignConversation}
                  onClose={() => {
                    setSelectedConversation(null);
                    setShowConversationsList(true);
                  }}
                />
              </div>

              {/* Customer History Sidebar */}
              {customerHistory.length > 0 && (
                <div className={`${showHistory ? 'block' : 'hidden'} lg:block w-full lg:w-80 xl:w-96 bg-gray-800 border-l border-gray-700 absolute lg:relative inset-0 z-30 lg:z-auto flex flex-col`}>
                  <div className="p-4 bg-gray-900 border-b border-gray-700 flex items-center justify-between">
                    <h3 className="text-white font-bold text-lg">تاریخچه مشتری</h3>
                    <button
                      onClick={() => setShowHistory(false)}
                      className="lg:hidden text-gray-400 hover:text-white p-1"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {customerHistory.map((historyConv) => (
                      <div
                        key={historyConv.id}
                        onClick={() => {
                          handleSelectConversation(historyConv.id, selectedCustomerId || undefined);
                          setShowHistory(false);
                        }}
                        className={`p-3 rounded-lg cursor-pointer transition-all ${
                          selectedConversation === historyConv.id
                            ? 'bg-blue-700'
                            : 'bg-gray-700 hover:bg-gray-600'
                        }`}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <span className="text-white text-sm font-medium">
                            مکالمه #{historyConv.id}
                          </span>
                          <span className={`text-xs px-2 py-0.5 rounded ${
                            historyConv.status === 'open' ? 'bg-green-500 text-white' :
                            historyConv.status === 'assigned' ? 'bg-blue-500 text-white' :
                            historyConv.status === 'closed' ? 'bg-gray-500 text-white' : 'bg-yellow-500 text-black'
                          }`}>
                            {historyConv.status === 'open' ? 'باز' :
                             historyConv.status === 'assigned' ? 'اختصاص داده شده' :
                             historyConv.status === 'closed' ? 'بسته' : historyConv.status}
                          </span>
                        </div>
                        <div className="text-xs text-gray-300 mb-1">
                          {new Date(historyConv.created_at).toLocaleDateString('fa-IR')} - {historyConv.message_count} پیام
                        </div>
                        {historyConv.recentMessages && historyConv.recentMessages.length > 0 && (
                          <div className="text-xs text-gray-400 truncate">
                            آخرین: {historyConv.recentMessages[historyConv.recentMessages.length - 1].message_text}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center justify-center h-full text-gray-400">
              <div className="text-center">
                <svg className="w-12 h-12 sm:w-16 sm:h-16 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                <p className="text-sm sm:text-base">یک مکالمه را انتخاب کنید</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}

