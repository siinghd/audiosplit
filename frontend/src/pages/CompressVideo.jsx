import { useState } from 'react';
import axios from 'axios';
import { FileArchive } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const presets = [
  { label: 'High Quality', crf: 18, desc: 'Minimal compression, best quality' },
  { label: 'Balanced', crf: 23, desc: 'Good quality, moderate size' },
  { label: 'Small File', crf: 28, desc: 'More compression, good quality' },
  { label: 'Smallest', crf: 35, desc: 'Maximum compression' },
];

const CompressVideo = () => {
  const [quality, setQuality] = useState(23);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/compress-video?crf=${quality}`, formData, {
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
        title="Compress Video Online Free | MediaTools"
        description="Compress video files online for free. Reduce video file size while maintaining quality. Supports MP4, MOV, AVI, MKV. No signup required."
        keywords="compress video, reduce video size, video compressor, shrink video, mp4 compressor, online video compression"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-green-500 to-teal-500 flex items-center justify-center">
            <FileArchive className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Compress Video</h1>
          <p className="text-zinc-500">Reduce video file size while maintaining quality</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {/* Preset Buttons */}
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Quick Presets</label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {presets.map((preset) => (
                <button
                  key={preset.crf}
                  onClick={() => setQuality(preset.crf)}
                  className={`p-3 rounded-lg text-sm transition-all ${
                    quality === preset.crf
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
              <label className="text-sm text-zinc-600">Fine-tune Quality</label>
              <span className="text-sm text-violet-500 font-medium">CRF: {quality}</span>
            </div>
            <input
              type="range"
              min="0"
              max="51"
              value={quality}
              onChange={(e) => setQuality(parseInt(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-zinc-400 mt-1">
              <span>Lossless (0)</span>
              <span>Smallest (51)</span>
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

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Compress Video Online</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Choose a quality preset or adjust the slider for custom compression</li>
            <li>Upload your video file (drag & drop or click to browse)</li>
            <li>Wait for processing to complete</li>
            <li>Download your compressed video</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Supported Formats</h2>
          <p className="text-zinc-500">
            Our video compressor supports all major formats including MP4, MOV, AVI, MKV, WebM, and more.
            Output is always in MP4 format with H.264 encoding for maximum compatibility.
          </p>
        </div>
      </div>
    </>
  );
};

export default CompressVideo;
