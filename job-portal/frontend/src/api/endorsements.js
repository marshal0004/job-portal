import client from './client';

const endorse = (data) => client.post('/endorsements', data);
const unendorse = (data) => client.delete('/endorsements', { data });
const getUserEndorsements = (userId) => client.get(`/endorsements/user/${userId}`);

export const endorsementsAPI = { endorse, unendorse, getUserEndorsements };
