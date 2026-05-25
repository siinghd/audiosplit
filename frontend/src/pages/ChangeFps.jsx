import { useState } from 'react';
import axios from 'axios';
import { Timer } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const fpsOptions = [
  { value: 15, label: '15 fps', desc: 'Low / Animated' },
  { value: 24, label: '24 fps', desc: 'Cinematic' },
  { value: 25, label: '25 fps', desc: 'PAL Standard' },
  { value: 30, label: '30 fps', desc: 'NTSC Standard' },
  { value: 50, label: '50 fps', desc: 'PAL Smooth' },
  { value: 60, label: '60 fps', desc: 'Ultra Smooth' },
];

const ChangeFps = () => {
  const [fps, setFps] = useState(30);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/change-fps?fps=${fps}`, formData, {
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
        title="Change Video Frame Rate Online Free - FPS Converter | MediaTools"
        description="Change video frame rate online for free. Convert between 15, 24, 25, 30, 50, and 60 fps. Supports MP4, MOV, AVI, MKV, WebM. No signup required."
        keywords="change fps, frame rate converter, video fps, change frame rate, 24fps, 30fps, 60fps, convert fps online"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center shadow-lg">
            <Timer className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Change Frame Rate</h1>
          <p className="text-zinc-500">Convert your video to a different frame rate</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {/* FPS Selection */}
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Target Frame Rate</label>
            <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
              {fpsOptions.map((option) => (
                <button
                  key={option.value}
                  onClick={() => setFps(option.value)}
                  className={`p-3 rounded-lg text-center transition-all ${
                    fps === option.value
                      ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                      : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  <div className="text-lg font-bold">{option.value}</div>
                  <div className="text-xs opacity-70">{option.desc}</div>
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
            label={uploading ? 'Processing...' : 'Drop video here or click to browse'}
            sublabel="MP4, MOV, AVI, MKV, WebM"
          />
        </div>

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Change Video FPS</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Select your desired target frame rate</li>
            <li>Upload your video file</li>
            <li>Wait for processing to complete</li>
            <li>Download your converted video</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Frame Rate Guide</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>15 fps:</strong> Suitable for animated content or screen recordings</li>
            <li><strong>24 fps:</strong> Film standard, gives a cinematic look</li>
            <li><strong>25 fps:</strong> European broadcast standard (PAL)</li>
            <li><strong>30 fps:</strong> North American broadcast standard (NTSC)</li>
            <li><strong>50 fps:</strong> High frame rate PAL for smooth motion</li>
            <li><strong>60 fps:</strong> Ultra-smooth playback, ideal for gaming and sports</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default ChangeFps;
