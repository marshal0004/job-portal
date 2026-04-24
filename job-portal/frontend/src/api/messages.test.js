import { describe, it, expect, vi, beforeEach } from 'vitest';
import client from './client';
import { messagesAPI } from './messages';

vi.mock('./client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

describe('messagesAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('createConversation', () => {
    it('calls POST /messages/conversations with data', async () => {
      const data = { participant_ids: ['user2', 'user3'] };
      const mockResponse = { data: { id: 'conv1', participants: data.participant_ids } };
      client.post.mockResolvedValue(mockResponse);

      const result = await messagesAPI.createConversation(data);

      expect(client.post).toHaveBeenCalledWith('/messages/conversations', data);
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.post.mockRejectedValue(new Error('Cannot create'));
      await expect(messagesAPI.createConversation({})).rejects.toThrow('Cannot create');
    });
  });

  describe('getConversations', () => {
    it('calls GET /messages/conversations with params', async () => {
      const mockResponse = { data: { items: [] } };
      client.get.mockResolvedValue(mockResponse);

      const params = { page: 1, page_size: 20 };
      const result = await messagesAPI.getConversations(params);

      expect(client.get).toHaveBeenCalledWith('/messages/conversations', { params });
      expect(result).toEqual(mockResponse);
    });

    it('calls GET /messages/conversations without params', async () => {
      client.get.mockResolvedValue({ data: { items: [] } });

      await messagesAPI.getConversations();

      expect(client.get).toHaveBeenCalledWith('/messages/conversations', { params: undefined });
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Unauthorized'));
      await expect(messagesAPI.getConversations()).rejects.toThrow('Unauthorized');
    });
  });

  describe('getMessages', () => {
    it('calls GET /messages/conversations/:conversationId with params', async () => {
      const mockResponse = { data: { items: [], total: 0 } };
      client.get.mockResolvedValue(mockResponse);

      const params = { page: 2, page_size: 50 };
      const result = await messagesAPI.getMessages('conv1', params);

      expect(client.get).toHaveBeenCalledWith('/messages/conversations/conv1', { params });
      expect(result).toEqual(mockResponse);
    });

    it('calls GET /messages/conversations/:conversationId without params', async () => {
      client.get.mockResolvedValue({ data: { items: [] } });

      await messagesAPI.getMessages('conv1');

      expect(client.get).toHaveBeenCalledWith('/messages/conversations/conv1', { params: undefined });
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Not found'));
      await expect(messagesAPI.getMessages('invalid')).rejects.toThrow('Not found');
    });
  });

  describe('sendMessage', () => {
    it('calls POST /messages/conversations/:conversationId with data', async () => {
      const data = { content: 'Hello there!' };
      const mockResponse = { data: { id: 'msg1', ...data } };
      client.post.mockResolvedValue(mockResponse);

      const result = await messagesAPI.sendMessage('conv1', data);

      expect(client.post).toHaveBeenCalledWith('/messages/conversations/conv1', data);
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.post.mockRejectedValue(new Error('Bad request'));
      await expect(messagesAPI.sendMessage('conv1', {})).rejects.toThrow('Bad request');
    });
  });

  describe('markAsRead', () => {
    it('calls PUT /messages/conversations/:conversationId/read', async () => {
      const mockResponse = { data: { success: true } };
      client.put.mockResolvedValue(mockResponse);

      const result = await messagesAPI.markAsRead('conv1');

      expect(client.put).toHaveBeenCalledWith('/messages/conversations/conv1/read');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.put.mockRejectedValue(new Error('Forbidden'));
      await expect(messagesAPI.markAsRead('conv1')).rejects.toThrow('Forbidden');
    });
  });

  describe('getUnreadCount', () => {
    it('calls GET /messages/unread-count', async () => {
      const mockResponse = { data: { count: 5 } };
      client.get.mockResolvedValue(mockResponse);

      const result = await messagesAPI.getUnreadCount();

      expect(client.get).toHaveBeenCalledWith('/messages/unread-count');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Network error'));
      await expect(messagesAPI.getUnreadCount()).rejects.toThrow('Network error');
    });
  });

  describe('API object completeness', () => {
    it('exports all 6 functions', () => {
      const expectedMethods = [
        'createConversation', 'getConversations', 'getMessages',
        'sendMessage', 'markAsRead', 'getUnreadCount',
      ];
      expectedMethods.forEach((method) => {
        expect(typeof messagesAPI[method]).toBe('function');
      });
      expect(Object.keys(messagesAPI)).toHaveLength(6);
    });
  });
});
