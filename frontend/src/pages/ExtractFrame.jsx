import { useState } from 'react';
import axios from 'axios';
import { Camera } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const ExtractFrame = () => {
  const [timestamp, setTimestamp] = useState(0);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/extract-frame?timestamp=${timestamp}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    } catch (err) {
      setError(err.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <>
      <SEO
        title="Extract Frame from Video Online Free - Screenshot | MediaTools"
        description="Extract frame from video online for free. Get thumbnail or screenshot from any video. No signup required."
        keywords="extract frame, video screenshot, video thumbnail, capture frame, video to image"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-500 flex items-center justify-center">
            <Camera className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Extract Frame</h1>
          <p className="text-zinc-500">Get a still image from any point in your video</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Timestamp (seconds)</label>
            <div className="flex items-center gap-4">
              <input
                type="number"
                min="0"
                step="0.1"
                value={timestamp}
                onChange={(e) => setTimestamp(parseFloat(e.target.value) || 0)}
                className="flex-1 px-4 py-2 rounded-lg bg-white border border-zinc-200 text-zinc-900 focus:outline-none focus:border-purple-500"
              />
              <span className="text-zinc-500 min-w-[60px]">{formatTime(timestamp)}</span>
            </div>
            <p className="text-xs text-zinc-400 mt-2">Enter 0 to capture the first frame</p>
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
          <h2 className="text-xl font-bold text-zinc-900 mb-4">Common Uses</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>Create video thumbnails</li>
            <li>Capture perfect moments</li>
            <li>Create cover images</li>
            <li>Extract stills for presentations</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default ExtractFrame;
