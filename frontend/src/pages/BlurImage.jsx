import { useState } from 'react';
import axios from 'axios';
import { EyeOff } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const BlurImage = () => {
  const [radius, setRadius] = useState(10);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      await axios.post(`${API_URL}/api/tools/blur-image?radius=${radius}`, formData, {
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
        title="Blur Image Online Free - Gaussian Blur with Adjustable Radius | MediaTools"
        description="Blur images online for free. Apply gaussian blur with adjustable radius. Perfect for privacy, backgrounds, or creative effects. No signup required."
        keywords="blur image, gaussian blur, blur photo, image blur tool, blur background, soften image, blur effect online"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-slate-500 to-zinc-600 flex items-center justify-center shadow-lg">
            <EyeOff className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Blur Image</h1>
          <p className="text-zinc-500">Apply gaussian blur with adjustable intensity</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {/* Blur Radius Slider */}
          <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-zinc-600">Blur Radius</label>
              <span className="text-sm text-violet-500 font-medium">{radius}px</span>
            </div>
            <input
              type="range"
              min="1"
              max="30"
              value={radius}
              onChange={(e) => setRadius(parseInt(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-zinc-400 mt-1">
              <span>Subtle (1px)</span>
              <span>Heavy (30px)</span>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Quick Presets</label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { value: 2, label: 'Light', desc: 'Subtle softening' },
                { value: 5, label: 'Medium', desc: 'Noticeable blur' },
                { value: 10, label: 'Strong', desc: 'Heavy blur' },
                { value: 20, label: 'Maximum', desc: 'Very heavy blur' },
              ].map((preset) => (
                <button
                  key={preset.value}
                  onClick={() => setRadius(preset.value)}
                  className={`p-3 rounded-lg text-center transition-all ${
                    radius === preset.value
                      ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                      : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  <div className="text-sm font-bold">{preset.label}</div>
                  <div className="text-xs opacity-70">{preset.desc}</div>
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
            accept="image/*"
            onFileSelect={handleFileSelect}
            label={uploading ? 'Processing...' : 'Drop image here or click to browse'}
            sublabel="PNG, JPG, WebP, BMP"
          />
        </div>

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Blur an Image Online</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Adjust the blur radius using the slider or select a preset</li>
            <li>Upload your image file</li>
            <li>Wait for processing to complete</li>
            <li>Download your blurred image</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Common Uses</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>Protect privacy by blurring sensitive information</li>
            <li>Create soft background effects for presentations</li>
            <li>Add artistic blur effects to photographs</li>
            <li>Soften harsh details or noise in images</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default BlurImage;
