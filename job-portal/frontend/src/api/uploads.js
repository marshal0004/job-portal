import client from './client';

/**
 * Upload an image file to the server.
 * @param {File} file - The image file to upload
 * @param {string} folder - Subfolder category: 'posts', 'logos', 'avatars'
 * @returns {Promise<{url: string, filename: string, size: number}>}
 */
const uploadImage = (file, folder = 'posts') => {
  const formData = new FormData();
  formData.append('file', file);
  return client.post('/uploads/image', formData, {
    params: { folder },
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

/**
 * Upload a resume file (PDF/DOCX) and update the user's profile.
 * @param {File} file - The resume file to upload
 * @returns {Promise<{url: string, filename: string, size: number}>}
 */
const uploadResume = (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return client.post('/uploads/resume', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const uploadsAPI = { uploadImage, uploadResume };
export { uploadImage, uploadResume };
