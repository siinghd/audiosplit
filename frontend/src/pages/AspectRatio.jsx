import { useState } from 'react';
import axios from 'axios';
import { RatioIcon } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const ratios = [
  { value: '16:9', label: '16:9', desc: 'Widescreen' },
  { value: '9:16', label: '9:16', desc: 'Vertical/TikTok' },
  { value: '4:3', label: '4:3', desc: 'Classic TV' },
  { value: '1:1', label: '1:1', desc: 'Square/Instagram' },
  { value: '21:9', label: '21:9', desc: 'Ultrawide' },
  { value: '4:5', label: '4:5', desc: 'Instagram Portrait' },
];

const AspectRatio = () => {
  const [ratio, setRatio] = useState('16:9');
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/aspect-ratio?ratio=${ratio}`, formData, {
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
        title="Change Video Aspect Ratio Online Free - 16:9, 9:16, 1:1 | MediaTools"
        description="Change video aspect ratio online for free. Convert between 16:9, 9:16, 4:3, 1:1 and more. Perfect for social media. No signup required."
        keywords="aspect ratio, video aspect ratio, 16:9, 9:16, 1:1, square video, vertical video, tiktok video, instagram video"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center">
            <RatioIcon className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Aspect Ratio</h1>
          <p className="text-zinc-500">Change video dimensions for any platform</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {/* Ratio Selection */}
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Select Aspect Ratio</label>
            <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
              {ratios.map((r) => (
                <button
                  key={r.value}
                  onClick={() => setRatio(r.value)}
                  className={`p-3 rounded-lg text-center transition-all ${
                    ratio === r.value
                      ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                      : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  <div className="text-lg font-bold">{r.label}</div>
                  <div className="text-xs opacity-70">{r.desc}</div>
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

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Change Aspect Ratio</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Select your target aspect ratio</li>
            <li>Upload your video file</li>
            <li>Wait for processing to complete</li>
            <li>Download your resized video</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Aspect Ratio Guide</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>16:9:</strong> YouTube, standard widescreen</li>
            <li><strong>9:16:</strong> TikTok, Instagram Reels, YouTube Shorts</li>
            <li><strong>1:1:</strong> Instagram feed, Facebook</li>
            <li><strong>4:3:</strong> Classic TV format</li>
            <li><strong>4:5:</strong> Instagram portrait posts</li>
            <li><strong>21:9:</strong> Cinematic ultrawide</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default AspectRatio;
