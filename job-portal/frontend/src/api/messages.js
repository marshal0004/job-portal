import client from './client';

const createConversation = (data) => client.post('/messages/conversations', data);
const getConversations = (params) => client.get('/messages/conversations', { params });
const getMessages = (conversationId, params) => client.get(`/messages/conversations/${conversationId}`, { params });
const sendMessage = (conversationId, data) => client.post(`/messages/conversations/${conversationId}`, data);
const markAsRead = (conversationId) => client.put(`/messages/conversations/${conversationId}/read`);
const getUnreadCount = () => client.get('/messages/unread-count');

export const messagesAPI = { createConversation, getConversations, getMessages, sendMessage, markAsRead, getUnreadCount };
