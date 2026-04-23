import { describe, it, expect, vi, beforeEach } from 'vitest';
import client from './client';
import { postsAPI, getFeed, getUserPosts, getPost, createPost, updatePost, deletePost, toggleLike, addComment, getComments, sharePost } from './posts';

vi.mock('./client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('postsAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getFeed', () => {
    it('calls GET /posts/feed with params', async () => {
      const mockResponse = { data: { items: [] } };
      client.get.mockResolvedValue(mockResponse);

      const params = { page: 1, page_size: 10 };
      const result = await postsAPI.getFeed(params);

      expect(client.get).toHaveBeenCalledWith('/posts/feed', { params });
      expect(result).toEqual(mockResponse);
    });

    it('calls GET /posts/feed without params', async () => {
      const mockResponse = { data: { items: [] } };
      client.get.mockResolvedValue(mockResponse);

      const result = await postsAPI.getFeed();

      expect(client.get).toHaveBeenCalledWith('/posts/feed', { params: undefined });
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      const error = new Error('Network error');
      client.get.mockRejectedValue(error);

      await expect(postsAPI.getFeed()).rejects.toThrow('Network error');
    });

    it('is also exported as named export', async () => {
      client.get.mockResolvedValue({ data: {} });
      await getFeed();
      expect(client.get).toHaveBeenCalledWith('/posts/feed', { params: undefined });
    });
  });

  describe('getUserPosts', () => {
    it('calls GET /posts/user/:userId with params', async () => {
      const mockResponse = { data: { items: [] } };
      client.get.mockResolvedValue(mockResponse);

      const params = { page: 2 };
      const result = await postsAPI.getUserPosts('user123', params);

      expect(client.get).toHaveBeenCalledWith('/posts/user/user123', { params });
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Server error'));
      await expect(postsAPI.getUserPosts('user123')).rejects.toThrow('Server error');
    });
  });

  describe('getPost', () => {
    it('calls GET /posts/:postId', async () => {
      const mockResponse = { data: { id: 'post1', content: 'Hello' } };
      client.get.mockResolvedValue(mockResponse);

      const result = await postsAPI.getPost('post1');

      expect(client.get).toHaveBeenCalledWith('/posts/post1');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors for invalid postId', async () => {
      client.get.mockRejectedValue(new Error('Not found'));
      await expect(postsAPI.getPost('invalid')).rejects.toThrow('Not found');
    });
  });

  describe('createPost', () => {
    it('calls POST /posts with data', async () => {
      const postData = { content: 'Hello world', post_type: 'TEXT' };
      const mockResponse = { data: { post: { id: 'new1', ...postData } } };
      client.post.mockResolvedValue(mockResponse);

      const result = await postsAPI.createPost(postData);

      expect(client.post).toHaveBeenCalledWith('/posts', postData);
      expect(result).toEqual(mockResponse);
    });

    it('calls POST /posts with image data', async () => {
      const postData = { content: 'Image post', post_type: 'IMAGE', image_url: 'https://img.jpg' };
      client.post.mockResolvedValue({ data: { post: {} } });

      await postsAPI.createPost(postData);

      expect(client.post).toHaveBeenCalledWith('/posts', postData);
    });

    it('propagates errors', async () => {
      client.post.mockRejectedValue(new Error('Validation failed'));
      await expect(postsAPI.createPost({})).rejects.toThrow('Validation failed');
    });
  });

  describe('updatePost', () => {
    it('calls PUT /posts/:postId with data', async () => {
      const updateData = { content: 'Updated content' };
      const mockResponse = { data: { post: { id: 'post1', ...updateData } } };
      client.put.mockResolvedValue(mockResponse);

      const result = await postsAPI.updatePost('post1', updateData);

      expect(client.put).toHaveBeenCalledWith('/posts/post1', updateData);
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.put.mockRejectedValue(new Error('Forbidden'));
      await expect(postsAPI.updatePost('post1', {})).rejects.toThrow('Forbidden');
    });
  });

  describe('deletePost', () => {
    it('calls DELETE /posts/:postId', async () => {
      const mockResponse = { data: { success: true } };
      client.delete.mockResolvedValue(mockResponse);

      const result = await postsAPI.deletePost('post1');

      expect(client.delete).toHaveBeenCalledWith('/posts/post1');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.delete.mockRejectedValue(new Error('Unauthorized'));
      await expect(postsAPI.deletePost('post1')).rejects.toThrow('Unauthorized');
    });
  });

  describe('toggleLike', () => {
    it('calls POST /posts/:postId/like', async () => {
      const mockResponse = { data: { liked: true } };
      client.post.mockResolvedValue(mockResponse);

      const result = await postsAPI.toggleLike('post1');

      expect(client.post).toHaveBeenCalledWith('/posts/post1/like');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.post.mockRejectedValue(new Error('Conflict'));
      await expect(postsAPI.toggleLike('post1')).rejects.toThrow('Conflict');
    });
  });

  describe('addComment', () => {
    it('calls POST /posts/:postId/comment with data', async () => {
      const commentData = { content: 'Great post!' };
      const mockResponse = { data: { comment: { id: 'c1', ...commentData } } };
      client.post.mockResolvedValue(mockResponse);

      const result = await postsAPI.addComment('post1', commentData);

      expect(client.post).toHaveBeenCalledWith('/posts/post1/comment', commentData);
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.post.mockRejectedValue(new Error('Bad request'));
      await expect(postsAPI.addComment('post1', {})).rejects.toThrow('Bad request');
    });
  });

  describe('getComments', () => {
    it('calls GET /posts/:postId/comments with params', async () => {
      const mockResponse = { data: { items: [], total: 0 } };
      client.get.mockResolvedValue(mockResponse);

      const params = { page: 1, page_size: 10 };
      const result = await postsAPI.getComments('post1', params);

      expect(client.get).toHaveBeenCalledWith('/posts/post1/comments', { params });
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Server error'));
      await expect(postsAPI.getComments('post1')).rejects.toThrow('Server error');
    });
  });

  describe('sharePost', () => {
    it('calls POST /posts/:postId/share with data', async () => {
      const shareData = { content: 'Check this out!' };
      const mockResponse = { data: { shared: true } };
      client.post.mockResolvedValue(mockResponse);

      const result = await postsAPI.sharePost('post1', shareData);

      expect(client.post).toHaveBeenCalledWith('/posts/post1/share', shareData);
      expect(result).toEqual(mockResponse);
    });

    it('calls POST /posts/:postId/share with empty data', async () => {
      client.post.mockResolvedValue({ data: { shared: true } });

      await postsAPI.sharePost('post1', { content: '' });

      expect(client.post).toHaveBeenCalledWith('/posts/post1/share', { content: '' });
    });

    it('propagates errors', async () => {
      client.post.mockRejectedValue(new Error('Cannot share'));
      await expect(postsAPI.sharePost('post1', {})).rejects.toThrow('Cannot share');
    });
  });

  describe('named exports', () => {
    it('all functions are exported as named exports', () => {
      expect(getFeed).toBe(postsAPI.getFeed);
      expect(getUserPosts).toBe(postsAPI.getUserPosts);
      expect(getPost).toBe(postsAPI.getPost);
      expect(createPost).toBe(postsAPI.createPost);
      expect(updatePost).toBe(postsAPI.updatePost);
      expect(deletePost).toBe(postsAPI.deletePost);
      expect(toggleLike).toBe(postsAPI.toggleLike);
      expect(addComment).toBe(postsAPI.addComment);
      expect(getComments).toBe(postsAPI.getComments);
      expect(sharePost).toBe(postsAPI.sharePost);
    });
  });
});
