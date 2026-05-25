import { useState } from 'react';
import axios from 'axios';
import { Type } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const positions = [
  { value: 'top-left', label: 'Top Left' },
  { value: 'top-right', label: 'Top Right' },
  { value: 'center', label: 'Center' },
  { value: 'bottom-left', label: 'Bottom Left' },
  { value: 'bottom-right', label: 'Bottom Right' },
];

const fontSizes = [
  { value: 16, label: 'Small' },
  { value: 24, label: 'Medium' },
  { value: 36, label: 'Large' },
  { value: 48, label: 'Extra Large' },
];

const Watermark = () => {
  const [text, setText] = useState('');
  const [position, setPosition] = useState('bottom-right');
  const [fontSize, setFontSize] = useState(24);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;
    if (!text.trim()) {
      setError('Please enter watermark text');
      return;
    }

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      const params = new URLSearchParams({
        text: text.trim(),
        position,
        font_size: fontSize.toString(),
      });
      await axios.post(`${API_URL}/api/tools/watermark?${params}`, formData, {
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
        title="Add Watermark to Video Online Free | MediaTools"
        description="Add text watermark to video online for free. Customize position and size. No signup required."
        keywords="add watermark, video watermark, text overlay, brand video, watermark tool"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center">
            <Type className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Add Watermark</h1>
          <p className="text-zinc-500">Add text watermark to your videos</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-2">Watermark Text</label>
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Enter your watermark text..."
              className="w-full px-4 py-3 rounded-lg bg-white border border-zinc-200 text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-purple-500"
            />
          </div>

          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Position</label>
            <div className="grid grid-cols-3 gap-2">
              {positions.map((p) => (
                <button
                  key={p.value}
                  onClick={() => setPosition(p.value)}
                  className={`p-3 rounded-lg text-center transition-all text-sm ${
                    position === p.value
                      ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                      : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Font Size</label>
            <div className="grid grid-cols-4 gap-2">
              {fontSizes.map((f) => (
                <button
                  key={f.value}
                  onClick={() => setFontSize(f.value)}
                  className={`p-3 rounded-lg text-center transition-all text-sm ${
                    fontSize === f.value
                      ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                      : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  {f.label}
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
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Add Watermark</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Enter your watermark text</li>
            <li>Choose position and font size</li>
            <li>Upload your video file</li>
            <li>Download your watermarked video</li>
          </ol>
        </div>
      </div>
    </>
  );
};

export default Watermark;
