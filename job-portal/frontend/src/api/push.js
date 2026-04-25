import client from './client';

export const pushAPI = {
  subscribe: (subscription) => client.post('/push/subscribe', subscription),
  unsubscribe: (endpoint) => client.post('/push/unsubscribe', { endpoint }),
  getVapidKey: () => client.get('/push/vapid-key'),
  sendTest: () => client.post('/push/test'),
};
