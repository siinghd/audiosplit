import { useState } from 'react';
import axios from 'axios';
import { ImageIcon } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const presets = [
  { width: 1920, height: 1080, label: '1920x1080', desc: 'Full HD' },
  { width: 1280, height: 720, label: '1280x720', desc: 'HD' },
  { width: 1080, height: 1080, label: '1080x1080', desc: 'Square' },
  { width: 800, height: 600, label: '800x600', desc: 'Standard' },
  { width: 640, height: 480, label: '640x480', desc: 'Small' },
  { width: 256, height: 256, label: '256x256', desc: 'Icon' },
];

const ResizeImage = () => {
  const [width, setWidth] = useState(800);
  const [height, setHeight] = useState(600);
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
    formData.append('image', file);

    try {
      await axios.post(`${API_URL}/api/tools/resize-image?width=${width}&height=${height}`, formData, {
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
        title="Resize Image Online Free - Change Dimensions | MediaTools"
        description="Resize image online for free. Change image dimensions easily. No signup required."
        keywords="resize image, image resizer, change image size, scale image, image dimensions"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center">
            <ImageIcon className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Resize Image</h1>
          <p className="text-zinc-500">Change image dimensions easily</p>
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
                  <div className="text-sm font-bold">{p.label}</div>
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
            accept="image/*"
            onFileSelect={handleFileSelect}
            label={uploading ? 'Uploading...' : 'Drop image here or click to browse'}
            sublabel="Supports JPG, PNG, WebP, GIF"
          />
        </div>

        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Resize</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Select a preset or enter custom dimensions</li>
            <li>Upload your image</li>
            <li>Download your resized image</li>
          </ol>
        </div>
      </div>
    </>
  );
};

export default ResizeImage;
