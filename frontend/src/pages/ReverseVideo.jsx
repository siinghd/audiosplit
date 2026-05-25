import { useState } from 'react';
import axios from 'axios';
import { Rewind } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const ReverseVideo = () => {
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/reverse-video`, formData, {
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
        title="Reverse Video Online Free - Play Backwards | MediaTools"
        description="Reverse video online for free. Play your videos backwards with audio. No signup required."
        keywords="reverse video, play video backwards, rewind video, video reverser"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-rose-500 to-orange-500 flex items-center justify-center">
            <Rewind className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Reverse Video</h1>
          <p className="text-zinc-500">Play your video backwards with reversed audio</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          <div className="mb-6 p-4 rounded-lg bg-violet-50 border border-violet-200">
            <p className="text-sm text-violet-600">
              This tool will reverse both video and audio, creating a backwards playback effect.
              Great for creative effects and fun videos!
            </p>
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
            <li>Upload your video file</li>
            <li>Our system reverses video frames and audio</li>
            <li>Download your reversed video</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Common Uses</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>Creative video effects</li>
            <li>Boomerang-style content</li>
            <li>Music video effects</li>
            <li>Time reversal illusions</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default ReverseVideo;
