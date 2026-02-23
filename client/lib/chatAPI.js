import api from './api';

// Chat API
export const chatAPI = {
  // Conversations
  getConversations: (params) => api.get('/chat/conversations', { params }),
  getConversation: (id) => api.get(`/chat/conversations/${id}`),
  getMessages: (conversationId, params) => 
    api.get(`/chat/conversations/${conversationId}/messages`, { params }),
  getCustomerHistory: (customerId) => api.get(`/chat/customer/${customerId}/history`),
  assignConversation: (conversationId, operatorId) =>
    api.post(`/chat/conversations/${conversationId}/assign`, { operatorId }),
  transferConversation: (conversationId, newOperatorId) =>
    api.post(`/chat/conversations/${conversationId}/transfer`, { newOperatorId }),
  closeConversation: (conversationId) =>
    api.post(`/chat/conversations/${conversationId}/close`),
  
  // Operators
  getOperators: () => api.get('/chat/operators'),
  
  // Canned Responses
  getCannedResponses: (params) => api.get('/chat/canned-responses', { params }),
  createCannedResponse: (data) => api.post('/chat/canned-responses', data),
  updateCannedResponse: (id, data) => api.put(`/chat/canned-responses/${id}`, data),
  deleteCannedResponse: (id) => api.delete(`/chat/canned-responses/${id}`),
  
  // Tickets
  getTickets: (params) => api.get('/chat/tickets', { params }),
  createTicket: (data) => api.post('/chat/tickets', data),
  
  // Analytics
  getAnalytics: (params) => api.get('/chat/analytics', { params }),
  searchChatHistory: (params) => api.get('/chat/search', { params }),
  downloadChatHistory: (conversationId, format = 'json') =>
    api.get(`/chat/conversations/${conversationId}/download/${format}`, {
      responseType: format === 'json' ? 'json' : 'blob'
    }),
};

export default chatAPI;

