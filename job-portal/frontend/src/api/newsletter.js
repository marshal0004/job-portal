import client from './client';

const subscribe = (email) => client.post('/newsletter/subscribe', { email });

export const newsletterAPI = { subscribe };

export default newsletterAPI;
