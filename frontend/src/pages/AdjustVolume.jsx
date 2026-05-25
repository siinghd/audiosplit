import { useState } from 'react';
import axios from 'axios';
import { Volume2 } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const presets = [
  { value: 0.25, label: '25%', desc: 'Very quiet' },
  { value: 0.5, label: '50%', desc: 'Quiet' },
  { value: 1.0, label: '100%', desc: 'Original' },
  { value: 1.5, label: '150%', desc: 'Louder' },
  { value: 2.0, label: '200%', desc: 'Double' },
  { value: 3.0, label: '300%', desc: 'Very loud' },
];

const AdjustVolume = () => {
  const [volume, setVolume] = useState(1.5);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/adjust-volume?volume=${volume}`, formData, {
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
        title="Adjust Video Volume Online Free - Increase/Decrease | MediaTools"
        description="Adjust video volume online for free. Increase or decrease audio levels. No signup required."
        keywords="adjust volume, increase volume, decrease volume, video audio, louder video"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center">
            <Volume2 className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Adjust Volume</h1>
          <p className="text-zinc-500">Increase or decrease video audio levels</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Volume Presets</label>
            <div className="grid grid-cols-3 gap-2">
              {presets.map((p) => (
                <button
                  key={p.value}
                  onClick={() => setVolume(p.value)}
                  className={`p-3 rounded-lg text-center transition-all ${
                    volume === p.value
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
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-zinc-600">Custom Volume</label>
              <span className="text-sm text-violet-500 font-medium">{Math.round(volume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="5"
              step="0.1"
              value={volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-zinc-400 mt-1">
              <span>0% (Mute)</span>
              <span>500% (Max)</span>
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
          <h2 className="text-xl font-bold text-zinc-900 mb-4">Tips</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>Values above 100% increase volume</li>
            <li>Values below 100% decrease volume</li>
            <li>Very high values may cause distortion</li>
            <li>Use 0% to completely mute the video</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default AdjustVolume;
