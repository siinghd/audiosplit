import { useState } from 'react';
import axios from 'axios';
import { Scaling } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const presets = [
  { width: 1920, height: 1080, label: '1080p', desc: 'Full HD' },
  { width: 1280, height: 720, label: '720p', desc: 'HD' },
  { width: 854, height: 480, label: '480p', desc: 'SD' },
  { width: 640, height: 360, label: '360p', desc: 'Low' },
  { width: 3840, height: 2160, label: '4K', desc: 'Ultra HD' },
  { width: 1080, height: 1920, label: '1080x1920', desc: 'Vertical HD' },
];

const ResizeVideo = () => {
  const [width, setWidth] = useState(1280);
  const [height, setHeight] = useState(720);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handlePreset = (preset) => {
    setWidth(preset.width);
    setHeight(preset.height);
  };

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/resize-video?width=${width}&height=${height}`, formData, {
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
        title="Resize Video Online Free - Change Resolution | MediaTools"
        description="Resize video online for free. Change video resolution to 1080p, 720p, 4K or custom size. No signup required."
        keywords="resize video, change video resolution, scale video, video resizer, 1080p, 720p, 4K"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-500 flex items-center justify-center">
            <Scaling className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Resize Video</h1>
          <p className="text-zinc-500">Change video resolution and dimensions</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Presets</label>
            <div className="grid grid-cols-3 gap-2">
              {presets.map((p) => (
                <button
                  key={p.label}
                  onClick={() => handlePreset(p)}
                  className={`p-3 rounded-lg text-center transition-all ${
                    width === p.width && height === p.height
                      ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                      : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  <div className="text-lg font-bold">{p.label}</div>
                  <div className="text-xs opacity-70">{p.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Custom Size</label>
            <div className="flex gap-4 items-center">
              <div className="flex-1">
                <label className="block text-xs text-zinc-400 mb-1">Width</label>
                <input
                  type="number"
                  value={width}
                  onChange={(e) => setWidth(parseInt(e.target.value) || 0)}
                  className="w-full px-4 py-2 rounded-lg bg-white border border-zinc-200 text-zinc-900 focus:outline-none focus:border-purple-500"
                />
              </div>
              <span className="text-zinc-400 mt-5">x</span>
              <div className="flex-1">
                <label className="block text-xs text-zinc-400 mb-1">Height</label>
                <input
                  type="number"
                  value={height}
                  onChange={(e) => setHeight(parseInt(e.target.value) || 0)}
                  className="w-full px-4 py-2 rounded-lg bg-white border border-zinc-200 text-zinc-900 focus:outline-none focus:border-purple-500"
                />
              </div>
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
          <h2 className="text-xl font-bold text-zinc-900 mb-4">Resolution Guide</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>4K (3840x2160):</strong> Highest quality, large file size</li>
            <li><strong>1080p (1920x1080):</strong> Full HD, great for most uses</li>
            <li><strong>720p (1280x720):</strong> HD, good balance of quality and size</li>
            <li><strong>480p (854x480):</strong> SD, smaller file size</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default ResizeVideo;
