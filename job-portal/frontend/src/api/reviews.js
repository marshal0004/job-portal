import client from './client';

const getCompanyReviews = (employerId, params) => client.get(`/reviews/company/${employerId}`, { params });
const getReviewSummary = (employerId) => client.get(`/reviews/company/${employerId}/summary`);
const createReview = (data) => client.post('/reviews', data);
const getReview = (id) => client.get(`/reviews/${id}`);
const voteReview = (reviewId, voteType) => client.post(`/reviews/${reviewId}/vote`, { vote_type: voteType });
const getReviewVotes = (reviewId) => client.get(`/reviews/${reviewId}/votes`);

export const reviewsAPI = { getCompanyReviews, getReviewSummary, createReview, getReview, voteReview, getReviewVotes };

export { getCompanyReviews, getReviewSummary, createReview, getReview, voteReview, getReviewVotes };
