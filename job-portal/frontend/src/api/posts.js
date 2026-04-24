import client from './client';

const getFeed = (params) => client.get('/posts/feed', { params });
const getUserPosts = (userId, params) => client.get(`/posts/user/${userId}`, { params });
const getPost = (postId) => client.get(`/posts/${postId}`);
const createPost = (data) => client.post('/posts', data);
const updatePost = (postId, data) => client.put(`/posts/${postId}`, data);
const deletePost = (postId) => client.delete(`/posts/${postId}`);
const toggleLike = (postId) => client.post(`/posts/${postId}/like`);
const addComment = (postId, data) => client.post(`/posts/${postId}/comment`, data);
const getComments = (postId, params) => client.get(`/posts/${postId}/comments`, { params });
const sharePost = (postId, data) => client.post(`/posts/${postId}/share`, data);

export const postsAPI = { getFeed, getUserPosts, getPost, createPost, updatePost, deletePost, toggleLike, addComment, getComments, sharePost };
export { getFeed, getUserPosts, getPost, createPost, updatePost, deletePost, toggleLike, addComment, getComments, sharePost };
