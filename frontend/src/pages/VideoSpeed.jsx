import { useState } from 'react';
import axios from 'axios';
import { Gauge } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const speeds = [
  { value: '0.25', label: '0.25x', desc: 'Super Slow' },
  { value: '0.5', label: '0.5x', desc: 'Slow Motion' },
  { value: '0.75', label: '0.75x', desc: 'Slightly Slow' },
  { value: '1.5', label: '1.5x', desc: 'Faster' },
  { value: '2', label: '2x', desc: 'Double Speed' },
  { value: '4', label: '4x', desc: 'Timelapse' },
];

const VideoSpeed = () => {
  const [speed, setSpeed] = useState('2');
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/video-speed?speed=${speed}`, formData, {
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
        title="Change Video Speed Online Free - Slow Motion & Speed Up | MediaTools"
        description="Change video speed online for free. Create slow motion or speed up videos. 0.25x to 4x speed. No signup required."
        keywords="change video speed, slow motion video, speed up video, video speed changer, timelapse, slow mo, fast forward video"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-yellow-500 to-orange-500 flex items-center justify-center">
            <Gauge className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Video Speed</h1>
          <p className="text-zinc-500">Speed up or slow down your videos</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {/* Speed Selection */}
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Select Speed</label>
            <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
              {speeds.map((s) => (
                <button
                  key={s.value}
                  onClick={() => setSpeed(s.value)}
                  className={`p-3 rounded-lg text-center transition-all ${
                    speed === s.value
                      ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                      : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  <div className="text-lg font-bold">{s.label}</div>
                  <div className="text-xs opacity-70">{s.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Speed Slider */}
          <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-zinc-600">Custom Speed</label>
              <span className="text-sm text-violet-500 font-medium">{speed}x</span>
            </div>
            <input
              type="range"
              min="0.25"
              max="4"
              step="0.25"
              value={speed}
              onChange={(e) => setSpeed(e.target.value)}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-zinc-400 mt-1">
              <span>0.25x (Slow)</span>
              <span>4x (Fast)</span>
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
            sublabel="Audio will be adjusted accordingly"
          />
        </div>

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Change Video Speed</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Select a preset speed or use the slider</li>
            <li>Upload your video file</li>
            <li>Wait for processing to complete</li>
            <li>Download your modified video</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Speed Guide</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>0.25x - 0.5x:</strong> Dramatic slow motion effect</li>
            <li><strong>0.75x:</strong> Subtle slow motion</li>
            <li><strong>1.5x - 2x:</strong> Quick overview of content</li>
            <li><strong>4x:</strong> Timelapse effect</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default VideoSpeed;
