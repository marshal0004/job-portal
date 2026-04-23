import { describe, it, expect, vi, beforeEach } from 'vitest';
import client from './client';
import { resumeBuilderAPI } from './resumeBuilder';

vi.mock('./client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('resumeBuilderAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getResumes', () => {
    it('calls GET /resumes', async () => {
      const mockResponse = { data: { items: [] } };
      client.get.mockResolvedValue(mockResponse);

      const result = await resumeBuilderAPI.getResumes();

      expect(client.get).toHaveBeenCalledWith('/resumes');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Unauthorized'));
      await expect(resumeBuilderAPI.getResumes()).rejects.toThrow('Unauthorized');
    });
  });

  describe('getResume', () => {
    it('calls GET /resumes/:resumeId', async () => {
      const mockResponse = { data: { id: 'res1', name: 'My Resume' } };
      client.get.mockResolvedValue(mockResponse);

      const result = await resumeBuilderAPI.getResume('res1');

      expect(client.get).toHaveBeenCalledWith('/resumes/res1');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Not found'));
      await expect(resumeBuilderAPI.getResume('invalid')).rejects.toThrow('Not found');
    });
  });

  describe('createResume', () => {
    it('calls POST /resumes with data', async () => {
      const data = { name: 'New Resume', sections: [] };
      const mockResponse = { data: { id: 'res1', ...data } };
      client.post.mockResolvedValue(mockResponse);

      const result = await resumeBuilderAPI.createResume(data);

      expect(client.post).toHaveBeenCalledWith('/resumes', data);
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.post.mockRejectedValue(new Error('Validation failed'));
      await expect(resumeBuilderAPI.createResume({})).rejects.toThrow('Validation failed');
    });
  });

  describe('updateResume', () => {
    it('calls PUT /resumes/:resumeId with data', async () => {
      const data = { name: 'Updated Resume' };
      const mockResponse = { data: { id: 'res1', ...data } };
      client.put.mockResolvedValue(mockResponse);

      const result = await resumeBuilderAPI.updateResume('res1', data);

      expect(client.put).toHaveBeenCalledWith('/resumes/res1', data);
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.put.mockRejectedValue(new Error('Forbidden'));
      await expect(resumeBuilderAPI.updateResume('res1', {})).rejects.toThrow('Forbidden');
    });
  });

  describe('deleteResume', () => {
    it('calls DELETE /resumes/:resumeId', async () => {
      const mockResponse = { data: { success: true } };
      client.delete.mockResolvedValue(mockResponse);

      const result = await resumeBuilderAPI.deleteResume('res1');

      expect(client.delete).toHaveBeenCalledWith('/resumes/res1');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.delete.mockRejectedValue(new Error('Not found'));
      await expect(resumeBuilderAPI.deleteResume('invalid')).rejects.toThrow('Not found');
    });
  });

  describe('calculateAtsScore', () => {
    it('calls POST /resumes/:resumeId/ats-score', async () => {
      const mockResponse = { data: { score: 85, suggestions: [] } };
      client.post.mockResolvedValue(mockResponse);

      const result = await resumeBuilderAPI.calculateAtsScore('res1');

      expect(client.post).toHaveBeenCalledWith('/resumes/res1/ats-score');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.post.mockRejectedValue(new Error('Processing error'));
      await expect(resumeBuilderAPI.calculateAtsScore('res1')).rejects.toThrow('Processing error');
    });
  });

  describe('setPrimary', () => {
    it('calls PUT /resumes/:resumeId/set-primary', async () => {
      const mockResponse = { data: { id: 'res1', is_primary: true } };
      client.put.mockResolvedValue(mockResponse);

      const result = await resumeBuilderAPI.setPrimary('res1');

      expect(client.put).toHaveBeenCalledWith('/resumes/res1/set-primary');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.put.mockRejectedValue(new Error('Server error'));
      await expect(resumeBuilderAPI.setPrimary('res1')).rejects.toThrow('Server error');
    });
  });

  describe('API object completeness', () => {
    it('exports all 7 functions', () => {
      const expectedMethods = [
        'getResumes', 'getResume', 'createResume', 'updateResume',
        'deleteResume', 'calculateAtsScore', 'setPrimary',
      ];
      expectedMethods.forEach((method) => {
        expect(typeof resumeBuilderAPI[method]).toBe('function');
      });
      expect(Object.keys(resumeBuilderAPI)).toHaveLength(7);
    });
  });
});
