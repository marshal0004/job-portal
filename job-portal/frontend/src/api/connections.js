import client from './client';

const sendRequest = (data) => client.post('/connections/request', data);
const acceptRequest = (connectionId) => client.put(`/connections/${connectionId}/accept`);
const rejectRequest = (connectionId) => client.put(`/connections/${connectionId}/reject`);
const getPending = (params) => client.get('/connections/pending', { params });
const getConnections = (params) => client.get('/connections', { params });
const getSuggestions = (params) => client.get('/connections/suggestions', { params });
const removeConnection = (connectionId) => client.delete(`/connections/${connectionId}`);
const getStatus = (userId) => client.get(`/connections/status/${userId}`);
const getMutual = (userId, params) => client.get(`/connections/mutual/${userId}`, { params });

export const connectionsAPI = { sendRequest, acceptRequest, rejectRequest, getPending, getConnections, getSuggestions, removeConnection, getStatus, getMutual };
