import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/router';
import { io, Socket } from 'socket.io-client';
import { chatAPI } from '@/lib/chatAPI';
import { toast } from 'react-toastify';
import createSocket from '@/lib/socket';
import { isCustomerAuthenticated, getCustomerInfo, removeCustomerToken, removeCustomerInfo } from '@/lib/auth';

interface Message {
  id: number;
  sender_type: string;
  sender_name: string;
  message_text: string;
  message_type: string;
  status: string;
  created_at: string;
  attachments?: any[];
}

interface Conversation {
  id: number;
  status: string;
  created_at: string;
  last_message_at: string;
  customer_name: string;
  message_count: number;
  recentMessages?: Message[];
}

export default function ChatPage() {
  const router = useRouter();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [previousConversations, setPreviousConversations] = useState<Conversation[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [selectedHistoryConv, setSelectedHistoryConv] = useState<number | null>(null);
  const [messageText, setMessageText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const [customerInfo, setCustomerInfo] = useState({
    customerId: '',
    customerName: '',
    customerPhone: '',
    customerEmail: ''
  });
  const [uploading, setUploading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const initializeSocket = useCallback((customerId: string, name: string, phone: string, email: string) => {
    const newSocket = createSocket();

    newSocket.on('connect', () => {
      console.log('Connected to server');
      setConnected(true);
      newSocket.emit('customer:connect', {
        customerId,
        customerName: name,
        customerPhone: phone,
        customerEmail: email
      });
    });

    newSocket.on('customer:connected', async (data) => {
      setConversationId(data.conversationId);
      // Set previous conversations from websocket response
      if (data.previousConversations) {
        setPreviousConversations(data.previousConversations);
      }
      // Load existing messages for current conversation
      try {
        const response = await chatAPI.getMessages(data.conversationId);
        setMessages(response.data);
      } catch (error) {
        console.error('Error loading messages:', error);
      }
    });

    newSocket.on('message:new', (message: Message) => {
      setMessages(prev => [...prev, message]);
      scrollToBottom();
    });

    newSocket.on('typing:status', (data: { userType: string; isTyping: boolean; userId: string }) => {
      if (data.userType === 'operator') {
        setIsTyping(data.isTyping);
        if (data.isTyping) {
          setTypingUser('اپراتور در حال تایپ است...');
        } else {
          setTypingUser(null);
        }
      }
    });

    newSocket.on('error', (error: { message: string }) => {
      toast.error(error.message);
    });

    newSocket.on('disconnect', () => {
      setConnected(false);
      toast.warning('اتصال قطع شد. در حال تلاش برای اتصال مجدد...');
    });

    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, [scrollToBottom]);

  useEffect(() => {
    // Check if customer is authenticated
    if (!isCustomerAuthenticated()) {
      setCheckingAuth(false);
      router.push('/customer/login');
      return;
    }

    // Get customer info from localStorage
    const customer = getCustomerInfo();
    if (customer) {
      const customerId = `customer_${customer.id}`;
      const customerName = `${customer.firstName || ''} ${customer.lastName || ''}`.trim() || 'مشتری';
      
      setCustomerInfo({
        customerId,
        customerName,
        customerPhone: customer.phoneNumber,
        customerEmail: customer.email || ''
      });
      setCheckingAuth(false);
      
      // Initialize socket connection
      initializeSocket(
        customerId,
        customerName,
        customer.phoneNumber,
        customer.email || ''
      );
    } else {
      // If no customer info, redirect to login
      removeCustomerToken();
      router.push('/customer/login');
    }
  }, [router, initializeSocket]);

  const handleLogout = () => {
    removeCustomerToken();
    removeCustomerInfo();
    if (socket) {
      socket.close();
    }
    router.push('/customer/login');
  };

  const handleViewHistory = async (convId: number) => {
    try {
      const response = await chatAPI.getMessages(convId);
      setSelectedHistoryConv(convId);
      setMessages(response.data);
      setShowHistory(false);
      // Scroll to top to show history indicator
      window.scrollTo(0, 0);
    } catch (error) {
      console.error('Error loading history:', error);
      toast.error('خطا در بارگذاری تاریخچه');
    }
  };

  const handleBackToCurrentChat = () => {
    if (conversationId) {
      handleViewHistory(conversationId);
      setSelectedHistoryConv(null);
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) {
      toast.error('لطفاً پیامی وارد کنید');
      return;
    }
    if (!socket) {
      toast.error('اتصال برقرار نشده است. لطفاً منتظر بمانید...');
      return;
    }
    if (!conversationId) {
      toast.error('در حال اتصال به سرور... لطفاً منتظر بمانید');
      return;
    }

    socket.emit('message:send', {
      conversationId,
      messageText: messageText.trim(),
      messageType: 'text'
    });

    setMessageText('');
    
    // Stop typing indicator
    if (socket && conversationId) {
      socket.emit('typing:stop', { conversationId });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !socket || !conversationId) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'}/chat/upload`, {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });

      if (!response.ok) throw new Error('خطا در آپلود فایل');

      const fileInfo = await response.json();

      socket.emit('message:send', {
        conversationId,
        messageText: fileInfo.fileName,
        messageType: fileInfo.fileType,
        attachments: [fileInfo]
      });

      toast.success('فایل با موفقیت ارسال شد');
    } catch (error: any) {
      toast.error(error.message || 'خطا در آپلود فایل');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleTyping = () => {
    if (!socket || !conversationId) return;

    socket.emit('typing:start', { conversationId });

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      if (socket && conversationId) {
        socket.emit('typing:stop', { conversationId });
      }
    }, 3000);
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="h-screen flex flex-col relative overflow-hidden">
      <div className="flex-1 flex flex-col max-w-4xl xl:max-w-5xl 2xl:max-w-6xl mx-auto w-full relative z-10 p-2 sm:p-4 lg:p-6 xl:p-8 pb-2 sm:pb-4 lg:pb-6 xl:pb-8">
        <div className="glass-card bg-gray-900/90 backdrop-blur-sm overflow-hidden flex flex-col h-full">
          {/* Header */}
          <div className="bg-gradient-to-r from-green-600 to-green-800 p-3 sm:p-4 lg:p-5 xl:p-6 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center space-x-2 sm:space-x-3 lg:space-x-4 space-x-reverse">
              <div className="w-2 h-2 sm:w-3 sm:h-3 lg:w-4 lg:h-4 rounded-full bg-white animate-pulse"></div>
              <h1 className="text-base sm:text-xl lg:text-2xl xl:text-3xl font-bold text-white">چت با داروخانه</h1>
              {selectedHistoryConv && selectedHistoryConv !== conversationId && (
                <span className="text-xs sm:text-sm bg-yellow-500 text-black px-2 py-1 rounded">
                  تاریخچه
                </span>
              )}
            </div>
            <div className="flex items-center space-x-2 sm:space-x-3 space-x-reverse">
              {selectedHistoryConv && selectedHistoryConv !== conversationId && (
                <button
                  onClick={handleBackToCurrentChat}
                  className="text-xs sm:text-sm text-white bg-green-700 hover:bg-green-600 px-2 sm:px-3 py-1 rounded transition-colors"
                  title="بازگشت به چت فعلی"
                >
                  چت فعلی
                </button>
              )}
              {previousConversations.length > 1 && (
                <button
                  onClick={() => setShowHistory(!showHistory)}
                  className="text-xs sm:text-sm text-white hover:text-green-200 px-2 py-1 rounded transition-colors flex items-center space-x-1 space-x-reverse"
                  title="تاریخچه چت‌ها"
                >
                  <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="hidden sm:inline">تاریخچه</span>
                </button>
              )}
              <div className="text-xs sm:text-sm lg:text-base xl:text-lg text-green-100">
                {connected ? 'آنلاین' : 'در حال اتصال...'}
              </div>
              <button
                onClick={handleLogout}
                className="text-xs sm:text-sm text-white hover:text-green-200 px-2 py-1 rounded transition-colors"
                title="خروج"
              >
                خروج
              </button>
            </div>
          </div>

          {/* History Panel */}
          {showHistory && (
            <div className="bg-gray-800 border-b border-gray-700 p-3 sm:p-4 max-h-64 overflow-y-auto">
              <h3 className="text-white font-bold mb-3 text-sm sm:text-base">تاریخچه چت‌های قبلی</h3>
              <div className="space-y-2">
                {previousConversations.map((conv) => (
                  <div
                    key={conv.id}
                    onClick={() => handleViewHistory(conv.id)}
                    className={`p-3 rounded-lg cursor-pointer transition-all ${
                      selectedHistoryConv === conv.id || (!selectedHistoryConv && conv.id === conversationId)
                        ? 'bg-green-700'
                        : 'bg-gray-700 hover:bg-gray-600'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 space-x-reverse mb-1">
                          <span className="text-white text-sm font-medium">
                            مکالمه #{conv.id}
                          </span>
                          <span className={`text-xs px-2 py-0.5 rounded ${
                            conv.status === 'open' ? 'bg-green-500 text-white' :
                            conv.status === 'assigned' ? 'bg-blue-500 text-white' :
                            conv.status === 'closed' ? 'bg-gray-500 text-white' : 'bg-yellow-500 text-black'
                          }`}>
                            {conv.status === 'open' ? 'باز' :
                             conv.status === 'assigned' ? 'در حال پاسخ' :
                             conv.status === 'closed' ? 'بسته شده' : conv.status}
                          </span>
                        </div>
                        <div className="text-xs text-gray-300">
                          {new Date(conv.created_at).toLocaleDateString('fa-IR')} - {conv.message_count} پیام
                        </div>
                        {conv.recentMessages && conv.recentMessages.length > 0 && (
                          <div className="text-xs text-gray-400 mt-1 truncate">
                            آخرین پیام: {conv.recentMessages[conv.recentMessages.length - 1].message_text}
                          </div>
                        )}
                      </div>
                      <svg className="w-4 h-4 text-gray-400 flex-shrink-0 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Loading */}
          {checkingAuth && (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-gray-400">در حال بررسی...</div>
            </div>
          )}

          {/* Messages */}
          {!checkingAuth && (
            <>
              <div className="flex-1 overflow-y-auto p-3 sm:p-4 lg:p-5 xl:p-6 space-y-3 sm:space-y-4 lg:space-y-5 bg-gray-800/50 min-h-0">
                {messages.length === 0 ? (
                  <div className="text-center text-gray-400 py-8 lg:py-12 xl:py-16">
                    <p className="text-sm sm:text-base lg:text-lg xl:text-xl">هنوز پیامی ارسال نشده است.</p>
                    <p className="text-xs sm:text-sm lg:text-base xl:text-lg mt-2">پیام خود را بنویسید...</p>
                  </div>
                ) : (
                  messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${message.sender_type === 'customer' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[75%] sm:max-w-xs md:max-w-sm lg:max-w-md xl:max-w-lg 2xl:max-w-xl px-3 sm:px-4 lg:px-5 xl:px-6 py-2 sm:py-2.5 lg:py-3 xl:py-4 rounded-lg ${
                          message.sender_type === 'customer'
                            ? 'bg-green-600 text-white'
                            : 'bg-gray-700 text-gray-100'
                        }`}
                      >
                        <div className="text-xs sm:text-sm lg:text-base opacity-75 mb-1 lg:mb-2">
                          {message.sender_name}
                        </div>
                        {message.message_type === 'image' && message.attachments?.[0] ? (
                          <div>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}${message.attachments[0].filePath}`}
                              alt={message.attachments[0].fileName}
                              className="max-w-full h-auto rounded mt-2"
                            />
                            {message.message_text && (
                              <div className="text-xs sm:text-sm mt-2 break-words">{message.message_text}</div>
                            )}
                          </div>
                        ) : message.message_type === 'audio' && message.attachments?.[0] ? (
                          <div>
                            <audio
                              controls
                              src={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}${message.attachments[0].filePath}`}
                              className="w-full mt-2"
                            />
                            {message.message_text && (
                              <div className="text-xs sm:text-sm mt-2 break-words">{message.message_text}</div>
                            )}
                          </div>
                        ) : message.message_type === 'file' && message.attachments?.[0] ? (
                          <div>
                            <a
                              href={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}${message.attachments[0].filePath}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center space-x-2 space-x-reverse text-blue-300 hover:text-blue-200 mt-2"
                            >
                              <svg className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                              </svg>
                              <span className="text-xs sm:text-sm truncate">{message.attachments[0].fileName}</span>
                            </a>
                            {message.message_text && (
                              <div className="text-xs sm:text-sm mt-2 break-words">{message.message_text}</div>
                            )}
                          </div>
                        ) : (
                          <div className="text-xs sm:text-sm lg:text-base xl:text-lg break-words whitespace-pre-wrap">{message.message_text}</div>
                        )}
                        <div className="text-[10px] sm:text-xs lg:text-sm opacity-50 mt-1 lg:mt-2 text-left">
                          {formatTime(message.created_at)}
                        </div>
                      </div>
                    </div>
                  ))
                )}
                {typingUser && (
                  <div className="flex justify-start">
                    <div className="bg-gray-700 text-gray-100 px-4 py-2 rounded-lg">
                      <div className="flex space-x-1 space-x-reverse">
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input */}
              <form onSubmit={handleSendMessage} className="p-3 sm:p-4 lg:p-5 xl:p-6 bg-gray-800 border-t border-gray-700 flex-shrink-0">
                {selectedHistoryConv && selectedHistoryConv !== conversationId ? (
                  <div className="text-center text-gray-400 py-3">
                    <p className="text-sm">در حال مشاهده تاریخچه چت هستید.</p>
                    <button
                      onClick={handleBackToCurrentChat}
                      className="mt-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg transition-colors text-sm"
                    >
                      بازگشت به چت فعلی برای ارسال پیام
                    </button>
                  </div>
                ) : (
                <div className="flex space-x-2 sm:space-x-3 lg:space-x-4 space-x-reverse">
                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={handleFileUpload}
                    accept="image/*,audio/*,.pdf,.doc,.docx,.txt"
                    className="hidden"
                    id="file-upload"
                    disabled={!connected || uploading}
                  />
                  <label
                    htmlFor="file-upload"
                    className="bg-gray-700 hover:bg-gray-600 disabled:bg-gray-600 disabled:cursor-not-allowed text-white px-3 sm:px-4 lg:px-5 xl:px-6 py-2.5 sm:py-3 lg:py-3.5 xl:py-4 rounded-lg transition-colors cursor-pointer flex items-center flex-shrink-0"
                  >
                    <svg className="w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7 xl:w-8 xl:h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                    </svg>
                  </label>
                  <input
                    type="text"
                    value={messageText}
                    onChange={(e) => {
                      setMessageText(e.target.value);
                      handleTyping();
                    }}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage(e);
                      }
                    }}
                    placeholder="پیام خود را بنویسید..."
                    className="flex-1 px-3 sm:px-4 lg:px-5 xl:px-6 py-2.5 sm:py-3 lg:py-3.5 xl:py-4 text-base sm:text-lg lg:text-xl bg-gray-900 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-green-500"
                    disabled={!connected || uploading}
                  />
                  <button
                    type="submit"
                    disabled={!connected || !messageText.trim() || uploading}
                    className="bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white px-4 sm:px-6 lg:px-8 xl:px-10 py-2.5 sm:py-3 lg:py-3.5 xl:py-4 rounded-lg transition-colors text-sm sm:text-base lg:text-lg xl:text-xl flex-shrink-0"
                  >
                    {uploading ? '...' : 'ارسال'}
                  </button>
                </div>
                )}
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

