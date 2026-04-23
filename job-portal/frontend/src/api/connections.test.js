import { describe, it, expect, vi, beforeEach } from 'vitest';
import client from './client';
import { connectionsAPI } from './connections';

vi.mock('./client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('connectionsAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('sendRequest', () => {
    it('calls POST /connections/request with data', async () => {
      const data = { recipient_id: 'user2' };
      const mockResponse = { data: { id: 'conn1', status: 'pending' } };
      client.post.mockResolvedValue(mockResponse);

      const result = await connectionsAPI.sendRequest(data);

      expect(client.post).toHaveBeenCalledWith('/connections/request', data);
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.post.mockRejectedValue(new Error('Already connected'));
      await expect(connectionsAPI.sendRequest({})).rejects.toThrow('Already connected');
    });
  });

  describe('acceptRequest', () => {
    it('calls PUT /connections/:connectionId/accept', async () => {
      const mockResponse = { data: { id: 'conn1', status: 'accepted' } };
      client.put.mockResolvedValue(mockResponse);

      const result = await connectionsAPI.acceptRequest('conn1');

      expect(client.put).toHaveBeenCalledWith('/connections/conn1/accept');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.put.mockRejectedValue(new Error('Not found'));
      await expect(connectionsAPI.acceptRequest('invalid')).rejects.toThrow('Not found');
    });
  });

  describe('rejectRequest', () => {
    it('calls PUT /connections/:connectionId/reject', async () => {
      const mockResponse = { data: { id: 'conn1', status: 'rejected' } };
      client.put.mockResolvedValue(mockResponse);

      const result = await connectionsAPI.rejectRequest('conn1');

      expect(client.put).toHaveBeenCalledWith('/connections/conn1/reject');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.put.mockRejectedValue(new Error('Forbidden'));
      await expect(connectionsAPI.rejectRequest('conn1')).rejects.toThrow('Forbidden');
    });
  });

  describe('getPending', () => {
    it('calls GET /connections/pending with params', async () => {
      const mockResponse = { data: { items: [] } };
      client.get.mockResolvedValue(mockResponse);

      const params = { page: 1 };
      const result = await connectionsAPI.getPending(params);

      expect(client.get).toHaveBeenCalledWith('/connections/pending', { params });
      expect(result).toEqual(mockResponse);
    });

    it('calls GET /connections/pending without params', async () => {
      client.get.mockResolvedValue({ data: { items: [] } });

      await connectionsAPI.getPending();

      expect(client.get).toHaveBeenCalledWith('/connections/pending', { params: undefined });
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Server error'));
      await expect(connectionsAPI.getPending()).rejects.toThrow('Server error');
    });
  });

  describe('getConnections', () => {
    it('calls GET /connections with params', async () => {
      const mockResponse = { data: { items: [], total: 0 } };
      client.get.mockResolvedValue(mockResponse);

      const params = { page: 2, page_size: 20 };
      const result = await connectionsAPI.getConnections(params);

      expect(client.get).toHaveBeenCalledWith('/connections', { params });
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Unauthorized'));
      await expect(connectionsAPI.getConnections()).rejects.toThrow('Unauthorized');
    });
  });

  describe('getSuggestions', () => {
    it('calls GET /connections/suggestions with params', async () => {
      const mockResponse = { data: { items: [{ id: 'u1', name: 'Alice' }] } };
      client.get.mockResolvedValue(mockResponse);

      const params = { limit: 5 };
      const result = await connectionsAPI.getSuggestions(params);

      expect(client.get).toHaveBeenCalledWith('/connections/suggestions', { params });
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Network error'));
      await expect(connectionsAPI.getSuggestions()).rejects.toThrow('Network error');
    });
  });

  describe('removeConnection', () => {
    it('calls DELETE /connections/:connectionId', async () => {
      const mockResponse = { data: { success: true } };
      client.delete.mockResolvedValue(mockResponse);

      const result = await connectionsAPI.removeConnection('conn1');

      expect(client.delete).toHaveBeenCalledWith('/connections/conn1');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.delete.mockRejectedValue(new Error('Not found'));
      await expect(connectionsAPI.removeConnection('invalid')).rejects.toThrow('Not found');
    });
  });

  describe('getStatus', () => {
    it('calls GET /connections/status/:userId', async () => {
      const mockResponse = { data: { status: 'connected' } };
      client.get.mockResolvedValue(mockResponse);

      const result = await connectionsAPI.getStatus('user2');

      expect(client.get).toHaveBeenCalledWith('/connections/status/user2');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Server error'));
      await expect(connectionsAPI.getStatus('user2')).rejects.toThrow('Server error');
    });
  });

  describe('getMutual', () => {
    it('calls GET /connections/mutual/:userId with params', async () => {
      const mockResponse = { data: { items: [], total: 0 } };
      client.get.mockResolvedValue(mockResponse);

      const params = { page: 1 };
      const result = await connectionsAPI.getMutual('user2', params);

      expect(client.get).toHaveBeenCalledWith('/connections/mutual/user2', { params });
      expect(result).toEqual(mockResponse);
    });

    it('calls GET /connections/mutual/:userId without params', async () => {
      client.get.mockResolvedValue({ data: { items: [] } });

      await connectionsAPI.getMutual('user2');

      expect(client.get).toHaveBeenCalledWith('/connections/mutual/user2', { params: undefined });
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Forbidden'));
      await expect(connectionsAPI.getMutual('user2')).rejects.toThrow('Forbidden');
    });
  });

  describe('API object completeness', () => {
    it('exports all 9 functions', () => {
      const expectedMethods = [
        'sendRequest', 'acceptRequest', 'rejectRequest', 'getPending',
        'getConnections', 'getSuggestions', 'removeConnection', 'getStatus', 'getMutual',
      ];
      expectedMethods.forEach((method) => {
        expect(typeof connectionsAPI[method]).toBe('function');
      });
      expect(Object.keys(connectionsAPI)).toHaveLength(9);
    });
  });
});
