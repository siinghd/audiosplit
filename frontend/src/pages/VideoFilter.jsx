import { useState } from 'react';
import axios from 'axios';
import { Palette } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const filters = [
  { value: 'grayscale', label: 'Grayscale', desc: 'Black & white' },
  { value: 'sepia', label: 'Sepia', desc: 'Warm vintage' },
  { value: 'negative', label: 'Negative', desc: 'Inverted colors' },
  { value: 'blur', label: 'Blur', desc: 'Soft focus' },
  { value: 'sharpen', label: 'Sharpen', desc: 'Crisp details' },
  { value: 'vintage', label: 'Vintage', desc: 'Retro look' },
  { value: 'vignette', label: 'Vignette', desc: 'Dark edges' },
  { value: 'mirror', label: 'Mirror', desc: 'Split mirror' },
];

const VideoFilter = () => {
  const [filterType, setFilterType] = useState('grayscale');
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/video-filter?filter_type=${filterType}`, formData, {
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
        title="Video Filters Online Free - Grayscale, Sepia, Blur | MediaTools"
        description="Apply filters to video online for free. Add grayscale, sepia, blur, sharpen effects. No signup required."
        keywords="video filter, grayscale video, sepia video, blur video, video effects, vintage filter"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-pink-500 to-purple-500 flex items-center justify-center">
            <Palette className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Video Filters</h1>
          <p className="text-zinc-500">Apply visual effects to your videos</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Select Filter</label>
            <div className="grid grid-cols-4 gap-2">
              {filters.map((f) => (
                <button
                  key={f.value}
                  onClick={() => setFilterType(f.value)}
                  className={`p-3 rounded-lg text-center transition-all ${
                    filterType === f.value
                      ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                      : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  <div className="text-sm font-bold">{f.label}</div>
                  <div className="text-xs opacity-70">{f.desc}</div>
                </button>
              ))}
            </div>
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
            sublabel="Supports MP4, MOV, AVI, MKV, WebM"
          />
        </div>

        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">Filter Guide</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>Grayscale:</strong> Classic black and white look</li>
            <li><strong>Sepia:</strong> Warm, brownish vintage tone</li>
            <li><strong>Negative:</strong> Inverted colors effect</li>
            <li><strong>Blur:</strong> Soft, dreamy appearance</li>
            <li><strong>Sharpen:</strong> Enhanced detail and clarity</li>
            <li><strong>Vintage:</strong> Retro film-like colors</li>
            <li><strong>Vignette:</strong> Darkened edges, focused center</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default VideoFilter;
