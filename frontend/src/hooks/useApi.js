import { useState, useCallback } from 'react';
import axios from 'axios';
import { API_URL } from '../config/api';

/**
 * Shared API hook with error handling and upload progress.
 */
export const useApi = () => {
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState(null);

  const upload = useCallback(async (endpoint, formData, params = {}) => {
    setUploading(true);
    setError(null);
    setUploadProgress(0);

    const queryString = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== null)
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('&');
    const url = `${API_URL}${endpoint}${queryString ? '?' + queryString : ''}`;

    try {
      const response = await axios.post(url, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (e) => {
          if (e.total) setUploadProgress(Math.round((e.loaded / e.total) * 100));
        },
      });
      return response.data;
    } catch (err) {
      const msg = err.response?.data?.detail || 'Upload failed';
      setError(msg);
      throw err;
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  }, []);

  const get = useCallback(async (endpoint) => {
    try {
      const response = await axios.get(`${API_URL}${endpoint}`);
      return response.data;
    } catch (err) {
      const msg = err.response?.data?.detail || 'Request failed';
      setError(msg);
      throw err;
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return { upload, get, uploading, uploadProgress, error, clearError };
};
