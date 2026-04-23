import client from './client';

const getRecommendations = (params) => client.get('/recommendations', { params });
const getTrending = (params) => client.get('/recommendations/trending', { params });

export const recommendationsAPI = { getRecommendations, getTrending };
