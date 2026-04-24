import client from './client';

const getGroups = (params) => client.get('/groups', { params });
const getGroup = (groupId) => client.get(`/groups/${groupId}`);
const createGroup = (data) => client.post('/groups', data);
const updateGroup = (groupId, data) => client.put(`/groups/${groupId}`, data);
const joinGroup = (groupId) => client.post(`/groups/${groupId}/join`);
const leaveGroup = (groupId) => client.delete(`/groups/${groupId}/leave`);
const getMembers = (groupId, params) => client.get(`/groups/${groupId}/members`, { params });
const createGroupPost = (groupId, data) => client.post(`/groups/${groupId}/posts`, data);
const getGroupPosts = (groupId, params) => client.get(`/groups/${groupId}/posts`, { params });

export const groupsAPI = { getGroups, getGroup, createGroup, updateGroup, joinGroup, leaveGroup, getMembers, createGroupPost, getGroupPosts };
