import { describe, it, expect, vi, beforeEach } from 'vitest';
import client from './client';
import { matchingAPI } from './matching';

vi.mock('./client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('matchingAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getMatchedJobs', () => {
    it('calls GET /matching/jobs with params', async () => {
      const mockResponse = { data: { items: [], total: 0 } };
      client.get.mockResolvedValue(mockResponse);

      const params = { page: 1, page_size: 10 };
      const result = await matchingAPI.getMatchedJobs(params);

      expect(client.get).toHaveBeenCalledWith('/matching/jobs', { params });
      expect(result).toEqual(mockResponse);
    });

    it('calls GET /matching/jobs without params', async () => {
      client.get.mockResolvedValue({ data: { items: [] } });

      await matchingAPI.getMatchedJobs();

      expect(client.get).toHaveBeenCalledWith('/matching/jobs', { params: undefined });
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Server error'));
      await expect(matchingAPI.getMatchedJobs()).rejects.toThrow('Server error');
    });
  });

  describe('getInsights', () => {
    it('calls GET /matching/insights', async () => {
      const mockResponse = { data: { skill_gaps: [], match_score: 85 } };
      client.get.mockResolvedValue(mockResponse);

      const result = await matchingAPI.getInsights();

      expect(client.get).toHaveBeenCalledWith('/matching/insights');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Unauthorized'));
      await expect(matchingAPI.getInsights()).rejects.toThrow('Unauthorized');
    });
  });

  describe('getJobFit', () => {
    it('calls GET /matching/jobs/:jobId/fit', async () => {
      const mockResponse = { data: { fit_score: 92, matching_skills: ['React', 'TypeScript'] } };
      client.get.mockResolvedValue(mockResponse);

      const result = await matchingAPI.getJobFit('job1');

      expect(client.get).toHaveBeenCalledWith('/matching/jobs/job1/fit');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Not found'));
      await expect(matchingAPI.getJobFit('invalid')).rejects.toThrow('Not found');
    });
  });

  describe('easyApply', () => {
    it('calls POST /jobs/:jobId/easy-apply', async () => {
      const mockResponse = { data: { success: true, application_id: 'app1' } };
      client.post.mockResolvedValue(mockResponse);

      const result = await matchingAPI.easyApply('job1');

      expect(client.post).toHaveBeenCalledWith('/jobs/job1/easy-apply');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.post.mockRejectedValue(new Error('Already applied'));
      await expect(matchingAPI.easyApply('job1')).rejects.toThrow('Already applied');
    });
  });

  describe('API object completeness', () => {
    it('exports all 4 functions', () => {
      const expectedMethods = ['getMatchedJobs', 'getInsights', 'getJobFit', 'easyApply'];
      expectedMethods.forEach((method) => {
        expect(typeof matchingAPI[method]).toBe('function');
      });
      expect(Object.keys(matchingAPI)).toHaveLength(4);
    });
  });
});
