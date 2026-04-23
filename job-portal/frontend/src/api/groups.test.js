import { describe, it, expect, vi, beforeEach } from 'vitest';
import client from './client';
import { groupsAPI } from './groups';

vi.mock('./client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('groupsAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getGroups', () => {
    it('calls GET /groups with params', async () => {
      const mockResponse = { data: { items: [], total: 0 } };
      client.get.mockResolvedValue(mockResponse);

      const params = { page: 1, page_size: 10, search: 'react' };
      const result = await groupsAPI.getGroups(params);

      expect(client.get).toHaveBeenCalledWith('/groups', { params });
      expect(result).toEqual(mockResponse);
    });

    it('calls GET /groups without params', async () => {
      client.get.mockResolvedValue({ data: { items: [] } });

      await groupsAPI.getGroups();

      expect(client.get).toHaveBeenCalledWith('/groups', { params: undefined });
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Server error'));
      await expect(groupsAPI.getGroups()).rejects.toThrow('Server error');
    });
  });

  describe('getGroup', () => {
    it('calls GET /groups/:groupId', async () => {
      const mockResponse = { data: { id: 'g1', name: 'React Developers', member_count: 150 } };
      client.get.mockResolvedValue(mockResponse);

      const result = await groupsAPI.getGroup('g1');

      expect(client.get).toHaveBeenCalledWith('/groups/g1');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Not found'));
      await expect(groupsAPI.getGroup('invalid')).rejects.toThrow('Not found');
    });
  });

  describe('createGroup', () => {
    it('calls POST /groups with data', async () => {
      const data = { name: 'New Group', description: 'A test group', privacy: 'public' };
      const mockResponse = { data: { id: 'g1', ...data } };
      client.post.mockResolvedValue(mockResponse);

      const result = await groupsAPI.createGroup(data);

      expect(client.post).toHaveBeenCalledWith('/groups', data);
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.post.mockRejectedValue(new Error('Validation failed'));
      await expect(groupsAPI.createGroup({})).rejects.toThrow('Validation failed');
    });
  });

  describe('updateGroup', () => {
    it('calls PUT /groups/:groupId with data', async () => {
      const data = { name: 'Updated Group', description: 'Updated description' };
      const mockResponse = { data: { id: 'g1', ...data } };
      client.put.mockResolvedValue(mockResponse);

      const result = await groupsAPI.updateGroup('g1', data);

      expect(client.put).toHaveBeenCalledWith('/groups/g1', data);
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.put.mockRejectedValue(new Error('Forbidden'));
      await expect(groupsAPI.updateGroup('g1', {})).rejects.toThrow('Forbidden');
    });
  });

  describe('joinGroup', () => {
    it('calls POST /groups/:groupId/join', async () => {
      const mockResponse = { data: { success: true } };
      client.post.mockResolvedValue(mockResponse);

      const result = await groupsAPI.joinGroup('g1');

      expect(client.post).toHaveBeenCalledWith('/groups/g1/join');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.post.mockRejectedValue(new Error('Already a member'));
      await expect(groupsAPI.joinGroup('g1')).rejects.toThrow('Already a member');
    });
  });

  describe('leaveGroup', () => {
    it('calls DELETE /groups/:groupId/leave', async () => {
      const mockResponse = { data: { success: true } };
      client.delete.mockResolvedValue(mockResponse);

      const result = await groupsAPI.leaveGroup('g1');

      expect(client.delete).toHaveBeenCalledWith('/groups/g1/leave');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.delete.mockRejectedValue(new Error('Not a member'));
      await expect(groupsAPI.leaveGroup('g1')).rejects.toThrow('Not a member');
    });
  });

  describe('getMembers', () => {
    it('calls GET /groups/:groupId/members with params', async () => {
      const mockResponse = { data: { items: [], total: 0 } };
      client.get.mockResolvedValue(mockResponse);

      const params = { page: 1, page_size: 20 };
      const result = await groupsAPI.getMembers('g1', params);

      expect(client.get).toHaveBeenCalledWith('/groups/g1/members', { params });
      expect(result).toEqual(mockResponse);
    });

    it('calls GET /groups/:groupId/members without params', async () => {
      client.get.mockResolvedValue({ data: { items: [] } });

      await groupsAPI.getMembers('g1');

      expect(client.get).toHaveBeenCalledWith('/groups/g1/members', { params: undefined });
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Unauthorized'));
      await expect(groupsAPI.getMembers('g1')).rejects.toThrow('Unauthorized');
    });
  });

  describe('createGroupPost', () => {
    it('calls POST /groups/:groupId/posts with data', async () => {
      const data = { content: 'Hello group!', post_type: 'TEXT' };
      const mockResponse = { data: { id: 'p1', ...data } };
      client.post.mockResolvedValue(mockResponse);

      const result = await groupsAPI.createGroupPost('g1', data);

      expect(client.post).toHaveBeenCalledWith('/groups/g1/posts', data);
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.post.mockRejectedValue(new Error('Not a member'));
      await expect(groupsAPI.createGroupPost('g1', {})).rejects.toThrow('Not a member');
    });
  });

  describe('getGroupPosts', () => {
    it('calls GET /groups/:groupId/posts with params', async () => {
      const mockResponse = { data: { items: [], total: 0 } };
      client.get.mockResolvedValue(mockResponse);

      const params = { page: 1, page_size: 10 };
      const result = await groupsAPI.getGroupPosts('g1', params);

      expect(client.get).toHaveBeenCalledWith('/groups/g1/posts', { params });
      expect(result).toEqual(mockResponse);
    });

    it('calls GET /groups/:groupId/posts without params', async () => {
      client.get.mockResolvedValue({ data: { items: [] } });

      await groupsAPI.getGroupPosts('g1');

      expect(client.get).toHaveBeenCalledWith('/groups/g1/posts', { params: undefined });
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Server error'));
      await expect(groupsAPI.getGroupPosts('g1')).rejects.toThrow('Server error');
    });
  });

  describe('API object completeness', () => {
    it('exports all 9 functions', () => {
      const expectedMethods = [
        'getGroups', 'getGroup', 'createGroup', 'updateGroup',
        'joinGroup', 'leaveGroup', 'getMembers', 'createGroupPost', 'getGroupPosts',
      ];
      expectedMethods.forEach((method) => {
        expect(typeof groupsAPI[method]).toBe('function');
      });
      expect(Object.keys(groupsAPI)).toHaveLength(9);
    });
  });
});
