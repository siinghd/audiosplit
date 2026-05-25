import { useState } from 'react';
import axios from 'axios';
import { RefreshCcw } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const Boomerang = () => {
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/boomerang`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    } catch (err) {
      setError(err.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <SEO
        title="Boomerang Video Online Free - Forward & Reverse | MediaTools"
        description="Create boomerang video online for free. Play forward then reverse like Instagram. No signup required."
        keywords="boomerang video, forward reverse, instagram boomerang, loop video, video effect"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-500 flex items-center justify-center">
            <RefreshCcw className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Boomerang</h1>
          <p className="text-zinc-500">Create forward-reverse loop effect</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          <div className="mb-6 p-4 rounded-lg bg-violet-50 border border-violet-200">
            <p className="text-sm text-violet-600">
              This tool plays your video forward and then reverses it, creating the popular
              boomerang effect. Works best with short clips (under 5 seconds).
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
              {error}
            </div>
          )}

          <FileUpload
            accept="video/*"
            onFileSelect={handleFileSelect}
            label={uploading ? 'Uploading...' : 'Drop video here or click to browse'}
            sublabel="Best with short clips (1-5 seconds)"
          />
        </div>

        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">Tips for Best Results</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>Use short clips for the best effect</li>
            <li>Actions that look good reversed work best</li>
            <li>Great for creative social media content</li>
            <li>Output will be double the original duration</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default Boomerang;
