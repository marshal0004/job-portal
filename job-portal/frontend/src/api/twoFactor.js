import client from './client';

export const twoFactorAPI = {
  setup: () => client.post('/auth/2fa/setup'),
  verify: (code) => client.post('/auth/2fa/verify', { code }),
  disable: (data) => client.post('/auth/2fa/disable', data),
  login: (data) => client.post('/auth/2fa/login', data),
  regenerateBackupCodes: (code) => client.post('/auth/2fa/backup-codes', { code }),
};
