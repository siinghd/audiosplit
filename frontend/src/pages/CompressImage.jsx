import { useState } from 'react';
import axios from 'axios';
import { Image } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const presets = [
  { label: 'Best Quality', quality: 95, desc: 'Minimal compression' },
  { label: 'High Quality', quality: 85, desc: 'Great quality, good size' },
  { label: 'Balanced', quality: 70, desc: 'Good quality, smaller' },
  { label: 'Maximum', quality: 50, desc: 'Smallest file size' },
];

const CompressImage = () => {
  const [quality, setQuality] = useState(80);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('image', file);

    try {
      await axios.post(`${API_URL}/api/tools/compress-image?quality=${quality}`, formData, {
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
        title="Compress Image Online Free - JPEG, PNG, WebP | MediaTools"
        description="Compress images online for free. Reduce JPEG, PNG, WebP file sizes while maintaining quality. No signup required."
        keywords="compress image, image compressor, reduce image size, compress jpeg, compress png, compress webp, online image compression"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-orange-500 to-yellow-500 flex items-center justify-center">
            <Image className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Compress Image</h1>
          <p className="text-zinc-500">Reduce image file size while maintaining quality</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {/* Preset Buttons */}
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Quick Presets</label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {presets.map((preset) => (
                <button
                  key={preset.quality}
                  onClick={() => setQuality(preset.quality)}
                  className={`p-3 rounded-lg text-sm transition-all ${
                    quality === preset.quality
                      ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                      : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  <div className="font-medium">{preset.label}</div>
                  <div className="text-xs opacity-70">{preset.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Quality Slider */}
          <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-zinc-600">Quality Level</label>
              <span className="text-sm text-violet-500 font-medium">{quality}%</span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              value={quality}
              onChange={(e) => setQuality(parseInt(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-zinc-400 mt-1">
              <span>Smallest (10%)</span>
              <span>Best (100%)</span>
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
            sublabel="Supports JPEG, PNG, WebP, GIF"
          />
        </div>

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Compress Images Online</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Choose a quality preset or use the slider for custom compression</li>
            <li>Upload your image (drag & drop or click to browse)</li>
            <li>Wait for processing to complete</li>
            <li>Download your compressed image</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Why Compress Images?</h2>
          <p className="text-zinc-500">
            Compressed images load faster on websites, use less storage, and are easier to share.
            Our tool maintains visual quality while significantly reducing file size.
          </p>
        </div>
      </div>
    </>
  );
};

export default CompressImage;
