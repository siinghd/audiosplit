import { useState } from 'react';
import axios from 'axios';
import { Sparkles } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const filters = [
  { value: 'grayscale', label: 'Grayscale', desc: 'Black & white' },
  { value: 'sepia', label: 'Sepia', desc: 'Warm vintage' },
  { value: 'invert', label: 'Invert', desc: 'Inverted colors' },
  { value: 'blur', label: 'Blur', desc: 'Soft focus' },
  { value: 'sharpen', label: 'Sharpen', desc: 'Crisp details' },
  { value: 'emboss', label: 'Emboss', desc: '3D relief' },
  { value: 'edge', label: 'Edge Detect', desc: 'Outline edges' },
];

const ImageFilter = () => {
  const [filterType, setFilterType] = useState('grayscale');
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      await axios.post(`${API_URL}/api/tools/image-filter?filter_type=${filterType}`, formData, {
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
        title="Apply Image Filters Online Free - Grayscale, Sepia, Blur | MediaTools"
        description="Apply filters to images online for free. Add grayscale, sepia, invert, blur, sharpen, emboss, and edge detection effects. No signup required."
        keywords="image filter, grayscale image, sepia image, blur image, sharpen image, emboss image, edge detection, image effects online"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-pink-500 to-rose-600 flex items-center justify-center shadow-lg">
            <Sparkles className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Image Filter</h1>
          <p className="text-zinc-500">Apply visual effects to your images</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {/* Filter Selection */}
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
            accept="image/*"
            onFileSelect={handleFileSelect}
            label={uploading ? 'Processing...' : 'Drop image here or click to browse'}
            sublabel="PNG, JPG, WebP, BMP"
          />
        </div>

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">Filter Guide</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>Grayscale:</strong> Classic black and white conversion</li>
            <li><strong>Sepia:</strong> Warm, brownish vintage tone</li>
            <li><strong>Invert:</strong> Inverts all colors for a negative effect</li>
            <li><strong>Blur:</strong> Soft, dreamy gaussian blur</li>
            <li><strong>Sharpen:</strong> Enhanced detail and clarity</li>
            <li><strong>Emboss:</strong> Creates a raised 3D relief effect</li>
            <li><strong>Edge Detect:</strong> Highlights edges and outlines in the image</li>
          </ul>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">How to Apply Image Filters</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Choose the filter effect you want to apply</li>
            <li>Upload your image file</li>
            <li>Wait for processing to complete</li>
            <li>Download your filtered image</li>
          </ol>
        </div>
      </div>
    </>
  );
};

export default ImageFilter;
