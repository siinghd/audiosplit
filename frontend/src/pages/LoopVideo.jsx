import { useState } from 'react';
import axios from 'axios';
import { Repeat } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const loopOptions = [
  { value: 2, label: '2x', desc: 'Double' },
  { value: 3, label: '3x', desc: 'Triple' },
  { value: 4, label: '4x', desc: 'Quadruple' },
  { value: 5, label: '5x', desc: '5 times' },
  { value: 10, label: '10x', desc: '10 times' },
];

const LoopVideo = () => {
  const [loops, setLoops] = useState(2);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/loop-video?loops=${loops}`, formData, {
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
        title="Loop Video Online Free - Repeat Video | MediaTools"
        description="Loop video online for free. Repeat your video multiple times. No signup required."
        keywords="loop video, repeat video, video looper, extend video, video repeat"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-fuchsia-500 to-pink-500 flex items-center justify-center">
            <Repeat className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Loop Video</h1>
          <p className="text-zinc-500">Repeat your video multiple times</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Number of Loops</label>
            <div className="grid grid-cols-5 gap-2">
              {loopOptions.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setLoops(opt.value)}
                  className={`p-3 rounded-lg text-center transition-all ${
                    loops === opt.value
                      ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                      : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  <div className="text-lg font-bold">{opt.label}</div>
                  <div className="text-xs opacity-70">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-zinc-600">Custom Loops</label>
              <span className="text-sm text-violet-500 font-medium">{loops}x</span>
            </div>
            <input
              type="range"
              min="2"
              max="10"
              value={loops}
              onChange={(e) => setLoops(parseInt(e.target.value))}
              className="w-full"
            />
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
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How It Works</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Select how many times to loop</li>
            <li>Upload your video file</li>
            <li>Download your looped video</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Common Uses</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>Create longer videos from short clips</li>
            <li>Music video backgrounds</li>
            <li>Social media content</li>
            <li>Presentation loops</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default LoopVideo;
