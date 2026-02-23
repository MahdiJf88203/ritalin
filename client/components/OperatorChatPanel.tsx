import { useState, useEffect, useRef, useCallback } from 'react';
import { Socket } from 'socket.io-client';
import { chatAPI } from '@/lib/chatAPI';
import { toast } from 'react-toastify';

interface Message {
  id: number;
  conversation_id: number;
  sender_type: string;
  sender_name: string;
  message_text: string;
  message_type: string;
  status: string;
  created_at: string;
  attachments?: any[];
}

interface OperatorChatPanelProps {
  conversationId: number;
  socket: Socket | null;
  operators: any[];
  onAssign: (conversationId: number, operatorId: number) => void;
  onClose: () => void;
}

export default function OperatorChatPanel({
  conversationId,
  socket,
  operators,
  onAssign,
  onClose
}: OperatorChatPanelProps) {
  const [conversation, setConversation] = useState<any>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const [cannedResponses, setCannedResponses] = useState<any[]>([]);
  const [showCannedResponses, setShowCannedResponses] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const loadConversation = useCallback(async () => {
    try {
      const response = await chatAPI.getConversation(conversationId);
      setConversation(response.data);
    } catch (error) {
      toast.error('خطا در بارگذاری مکالمه');
    }
  }, [conversationId]);

  const loadMessages = useCallback(async () => {
    try {
      const response = await chatAPI.getMessages(conversationId);
      setMessages(response.data);
      scrollToBottom();
    } catch (error) {
      toast.error('خطا در بارگذاری پیام‌ها');
    }
  }, [conversationId, scrollToBottom]);

  const loadCannedResponses = useCallback(async () => {
    try {
      const response = await chatAPI.getCannedResponses();
      setCannedResponses(response.data);
    } catch (error) {
      console.error('Error loading canned responses:', error);
    }
  }, []);

  useEffect(() => {
    loadConversation();
    loadMessages();
    loadCannedResponses();

    if (socket) {
      socket.emit('conversation:assign', { conversationId });

      socket.on('message:new', (message: Message) => {
        if (message.conversation_id === conversationId) {
          setMessages(prev => [...prev, message]);
          scrollToBottom();
        }
      });

      socket.on('typing:status', (data: { conversationId: number; userType: string; isTyping: boolean }) => {
        if (data.conversationId === conversationId && data.userType === 'customer') {
          setIsTyping(data.isTyping);
          if (data.isTyping) {
            setTypingUser('مشتری در حال تایپ است...');
          } else {
            setTypingUser(null);
          }
        }
      });
    }

    return () => {
      if (socket) {
        socket.off('message:new');
        socket.off('typing:status');
      }
    };
  }, [conversationId, socket, loadConversation, loadMessages, loadCannedResponses, scrollToBottom]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim() || !socket) return;

    socket.emit('message:send', {
      conversationId,
      messageText: messageText.trim(),
      messageType: 'text'
    });

    setMessageText('');

    if (socket) {
      socket.emit('typing:stop', { conversationId });
    }
  };

  const handleTyping = () => {
    if (!socket) return;

    socket.emit('typing:start', { conversationId });

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      if (socket) {
        socket.emit('typing:stop', { conversationId });
      }
    }, 3000);
  };

  const handleUseCannedResponse = (response: any) => {
    setMessageText(response.content);
    setShowCannedResponses(false);
    chatAPI.updateCannedResponse(response.id, { ...response, usage_count: (response.usage_count || 0) + 1 });
  };

  const handleCloseConversation = async () => {
    try {
      await chatAPI.closeConversation(conversationId);
      toast.success('مکالمه بسته شد');
      onClose();
    } catch (error) {
      toast.error('خطا در بستن مکالمه');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !socket) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'}/chat/upload`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
        headers: {
          'Authorization': `Bearer ${document.cookie.split('token=')[1]?.split(';')[0] || ''}`
        }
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

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
  };

  if (!conversation) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-gray-400">در حال بارگذاری...</div>
      </div>
    );
  }

  return (
    <div className="glass-card flex flex-col h-full bg-gray-900/90">
      {/* Header */}
      <div className="bg-gray-800 border-b border-gray-700 p-3 sm:p-4 lg:p-5 xl:p-6 flex items-center justify-between flex-shrink-0">
        <div className="flex-1 min-w-0">
          <div className="font-bold text-white text-sm sm:text-base lg:text-lg xl:text-xl 2xl:text-2xl truncate">{conversation.customer_name || 'مشتری'}</div>
          <div className="text-xs sm:text-sm lg:text-base xl:text-lg text-gray-400 truncate">{conversation.customer_phone}</div>
        </div>
        <div className="flex space-x-1 sm:space-x-2 lg:space-x-3 space-x-reverse flex-shrink-0 mr-2 sm:mr-0">
          <button
            onClick={() => setShowCannedResponses(!showCannedResponses)}
            className="px-2 sm:px-3 lg:px-4 xl:px-5 py-1.5 sm:py-2 lg:py-2.5 xl:py-3 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm lg:text-base xl:text-lg rounded"
            title="پاسخ‌های پیش‌فرض"
          >
            <span className="hidden sm:inline">پاسخ‌های پیش‌فرض</span>
            <span className="sm:hidden">پاسخ</span>
          </button>
          <button
            onClick={handleCloseConversation}
            className="px-2 sm:px-3 lg:px-4 xl:px-5 py-1.5 sm:py-2 lg:py-2.5 xl:py-3 bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm lg:text-base xl:text-lg rounded"
            title="بستن مکالمه"
          >
            <span className="hidden sm:inline">بستن</span>
            <span className="sm:hidden">✕</span>
          </button>
        </div>
      </div>

      {/* Canned Responses */}
      {showCannedResponses && (
        <div className="bg-gray-800 border-b border-gray-700 p-3 sm:p-4 max-h-48 overflow-y-auto flex-shrink-0">
          <div className="text-xs sm:text-sm text-gray-300 mb-2">پاسخ‌های پیش‌فرض:</div>
          <div className="space-y-2">
            {cannedResponses.length === 0 ? (
              <div className="text-gray-400 text-xs sm:text-sm">پاسخ پیش‌فرضی وجود ندارد</div>
            ) : (
              cannedResponses.map((response) => (
                <button
                  key={response.id}
                  onClick={() => handleUseCannedResponse(response)}
                  className="block w-full text-right p-2 sm:p-2.5 bg-gray-700 hover:bg-gray-600 rounded text-xs sm:text-sm text-gray-200"
                >
                  <div className="font-medium truncate">{response.title}</div>
                  <div className="text-xs text-gray-400 mt-1 line-clamp-2">{response.content.substring(0, 50)}...</div>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-4 lg:p-5 xl:p-6 space-y-3 sm:space-y-4 lg:space-y-5 bg-gray-900 min-h-0">
        {messages.length === 0 ? (
          <div className="text-center text-gray-400 py-8 lg:py-12 xl:py-16">
            <p className="text-xs sm:text-sm lg:text-base xl:text-lg">هنوز پیامی ارسال نشده است.</p>
          </div>
        ) : (
                  messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${message.sender_type === 'operator' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[75%] sm:max-w-xs md:max-w-sm lg:max-w-md xl:max-w-lg 2xl:max-w-xl px-3 sm:px-4 lg:px-5 xl:px-6 py-2 sm:py-2.5 lg:py-3 xl:py-4 rounded-lg ${
                          message.sender_type === 'operator'
                            ? 'bg-blue-600 text-white'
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
        <div className="flex space-x-2 sm:space-x-3 lg:space-x-4 space-x-reverse">
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileUpload}
            accept="image/*,audio/*,.pdf,.doc,.docx,.txt"
            className="hidden"
            id="file-upload-operator"
            disabled={uploading}
          />
          <label
            htmlFor="file-upload-operator"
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
            className="flex-1 px-3 sm:px-4 lg:px-5 xl:px-6 py-2.5 sm:py-3 lg:py-3.5 xl:py-4 text-base sm:text-lg lg:text-xl bg-gray-900 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            disabled={uploading}
          />
          <button
            type="submit"
            disabled={!messageText.trim() || uploading}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white px-4 sm:px-6 lg:px-8 xl:px-10 py-2.5 sm:py-3 lg:py-3.5 xl:py-4 rounded-lg transition-colors text-sm sm:text-base lg:text-lg xl:text-xl flex-shrink-0"
          >
            {uploading ? '...' : 'ارسال'}
          </button>
        </div>
      </form>
    </div>
  );
}

