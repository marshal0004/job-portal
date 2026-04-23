import { describe, it, expect, vi, beforeEach } from 'vitest';
import client from './client';
import { assessmentsAPI } from './assessments';

vi.mock('./client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('assessmentsAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getAssessments', () => {
    it('calls GET /assessments with params', async () => {
      const mockResponse = { data: { items: [], total: 0 } };
      client.get.mockResolvedValue(mockResponse);

      const params = { page: 1, page_size: 10, category: 'technical' };
      const result = await assessmentsAPI.getAssessments(params);

      expect(client.get).toHaveBeenCalledWith('/assessments', { params });
      expect(result).toEqual(mockResponse);
    });

    it('calls GET /assessments without params', async () => {
      client.get.mockResolvedValue({ data: { items: [] } });

      await assessmentsAPI.getAssessments();

      expect(client.get).toHaveBeenCalledWith('/assessments', { params: undefined });
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Server error'));
      await expect(assessmentsAPI.getAssessments()).rejects.toThrow('Server error');
    });
  });

  describe('getAssessment', () => {
    it('calls GET /assessments/:assessmentId', async () => {
      const mockResponse = { data: { id: 'a1', title: 'React Skills', questions: [] } };
      client.get.mockResolvedValue(mockResponse);

      const result = await assessmentsAPI.getAssessment('a1');

      expect(client.get).toHaveBeenCalledWith('/assessments/a1');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Not found'));
      await expect(assessmentsAPI.getAssessment('invalid')).rejects.toThrow('Not found');
    });
  });

  describe('startAttempt', () => {
    it('calls POST /assessments/:assessmentId/start', async () => {
      const mockResponse = { data: { attempt_id: 'att1', started_at: '2024-01-01' } };
      client.post.mockResolvedValue(mockResponse);

      const result = await assessmentsAPI.startAttempt('a1');

      expect(client.post).toHaveBeenCalledWith('/assessments/a1/start');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.post.mockRejectedValue(new Error('Already started'));
      await expect(assessmentsAPI.startAttempt('a1')).rejects.toThrow('Already started');
    });
  });

  describe('submitAttempt', () => {
    it('calls POST /assessments/attempts/:attemptId/submit with data', async () => {
      const data = { answers: [{ question_id: 'q1', answer: 'A' }] };
      const mockResponse = { data: { score: 90, passed: true } };
      client.post.mockResolvedValue(mockResponse);

      const result = await assessmentsAPI.submitAttempt('att1', data);

      expect(client.post).toHaveBeenCalledWith('/assessments/attempts/att1/submit', data);
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.post.mockRejectedValue(new Error('Time expired'));
      await expect(assessmentsAPI.submitAttempt('att1', {})).rejects.toThrow('Time expired');
    });
  });

  describe('getMyAttempts', () => {
    it('calls GET /assessments/my-attempts with params', async () => {
      const mockResponse = { data: { items: [] } };
      client.get.mockResolvedValue(mockResponse);

      const params = { page: 1, page_size: 10 };
      const result = await assessmentsAPI.getMyAttempts(params);

      expect(client.get).toHaveBeenCalledWith('/assessments/my-attempts', { params });
      expect(result).toEqual(mockResponse);
    });

    it('calls GET /assessments/my-attempts without params', async () => {
      client.get.mockResolvedValue({ data: { items: [] } });

      await assessmentsAPI.getMyAttempts();

      expect(client.get).toHaveBeenCalledWith('/assessments/my-attempts', { params: undefined });
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Unauthorized'));
      await expect(assessmentsAPI.getMyAttempts()).rejects.toThrow('Unauthorized');
    });
  });

  describe('getMyBadges', () => {
    it('calls GET /assessments/my-badges', async () => {
      const mockResponse = { data: { badges: [{ id: 'b1', name: 'React Pro' }] } };
      client.get.mockResolvedValue(mockResponse);

      const result = await assessmentsAPI.getMyBadges();

      expect(client.get).toHaveBeenCalledWith('/assessments/my-badges');
      expect(result).toEqual(mockResponse);
    });

    it('propagates errors', async () => {
      client.get.mockRejectedValue(new Error('Network error'));
      await expect(assessmentsAPI.getMyBadges()).rejects.toThrow('Network error');
    });
  });

  describe('API object completeness', () => {
    it('exports all 6 functions', () => {
      const expectedMethods = [
        'getAssessments', 'getAssessment', 'startAttempt',
        'submitAttempt', 'getMyAttempts', 'getMyBadges',
      ];
      expectedMethods.forEach((method) => {
        expect(typeof assessmentsAPI[method]).toBe('function');
      });
      expect(Object.keys(assessmentsAPI)).toHaveLength(6);
    });
  });
});
