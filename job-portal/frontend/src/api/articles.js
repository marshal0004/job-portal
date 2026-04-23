import client from './client';

const getArticles = (params) => client.get('/articles', { params });
const getArticle = (articleId) => client.get(`/articles/${articleId}`);
const createArticle = (data) => client.post('/articles', data);
const updateArticle = (articleId, data) => client.put(`/articles/${articleId}`, data);
const deleteArticle = (articleId) => client.delete(`/articles/${articleId}`);
const toggleLike = (articleId) => client.post(`/articles/${articleId}/like`);

export const articlesAPI = { getArticles, getArticle, createArticle, updateArticle, deleteArticle, toggleLike };
