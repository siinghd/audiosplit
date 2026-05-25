import { useState } from 'react';
import axios from 'axios';
import { FlipHorizontal, FlipVertical } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const directions = [
  { value: 'horizontal', label: 'Horizontal', desc: 'Mirror left-right', icon: FlipHorizontal },
  { value: 'vertical', label: 'Vertical', desc: 'Mirror top-bottom', icon: FlipVertical },
];

const FlipVideo = () => {
  const [direction, setDirection] = useState('horizontal');
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/flip-video?direction=${direction}`, formData, {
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
        title="Flip Video Online Free - Mirror Horizontal & Vertical | MediaTools"
        description="Flip video online for free. Mirror videos horizontally or vertically. No signup required."
        keywords="flip video, mirror video, horizontal flip, vertical flip, video mirror tool"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center">
            <FlipHorizontal className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Flip Video</h1>
          <p className="text-zinc-500">Mirror your video horizontally or vertically</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Flip Direction</label>
            <div className="grid grid-cols-2 gap-3">
              {directions.map((d) => {
                const Icon = d.icon;
                return (
                  <button
                    key={d.value}
                    onClick={() => setDirection(d.value)}
                    className={`p-4 rounded-lg text-center transition-all ${
                      direction === d.value
                        ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                        : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                    }`}
                  >
                    <Icon className="w-8 h-8 mx-auto mb-2" />
                    <div className="text-lg font-bold">{d.label}</div>
                    <div className="text-xs opacity-70">{d.desc}</div>
                  </button>
                );
              })}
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
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Flip Video</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Select horizontal or vertical flip direction</li>
            <li>Upload your video file</li>
            <li>Wait for processing to complete</li>
            <li>Download your flipped video</li>
          </ol>
        </div>
      </div>
    </>
  );
};

export default FlipVideo;
