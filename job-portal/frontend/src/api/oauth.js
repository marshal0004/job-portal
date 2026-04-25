import client from './client';

export const oauthAPI = {
  getGoogleAuthUrl: () => client.get('/auth/google'),
  getLinkedInAuthUrl: () => client.get('/auth/linkedin'),
};
