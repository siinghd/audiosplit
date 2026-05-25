import { useState } from 'react';
import axios from 'axios';
import { Film } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const VideoToGif = () => {
  const [fps, setFps] = useState(10);
  const [width, setWidth] = useState(480);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/video-to-gif?fps=${fps}&width=${width}`, formData, {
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
        title="Convert Video to GIF Online Free | MediaTools"
        description="Convert video to animated GIF online for free. Create high-quality GIFs from MP4, MOV, AVI videos. Adjust FPS and size. No signup required."
        keywords="video to gif, convert video to gif, gif maker, mp4 to gif, animated gif creator, online gif converter"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-pink-500 to-rose-500 flex items-center justify-center">
            <Film className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Video to GIF</h1>
          <p className="text-zinc-500">Convert video clips to animated GIFs</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {/* Settings */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-sm text-zinc-600 mb-2">Frame Rate (FPS)</label>
              <select
                value={fps}
                onChange={(e) => setFps(parseInt(e.target.value))}
                className="w-full bg-white border border-zinc-200 rounded-lg px-4 py-2 text-zinc-900 glass-input"
              >
                <option value="5">5 FPS (Smaller)</option>
                <option value="10">10 FPS (Balanced)</option>
                <option value="15">15 FPS (Smooth)</option>
                <option value="20">20 FPS (Very Smooth)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-zinc-600 mb-2">Width (px)</label>
              <select
                value={width}
                onChange={(e) => setWidth(parseInt(e.target.value))}
                className="w-full bg-white border border-zinc-200 rounded-lg px-4 py-2 text-zinc-900 glass-input"
              >
                <option value="320">320px (Small)</option>
                <option value="480">480px (Medium)</option>
                <option value="640">640px (Large)</option>
                <option value="800">800px (HD)</option>
              </select>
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
            sublabel="Tip: Use short clips for best results"
          />
        </div>

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Convert Video to GIF</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Choose your preferred frame rate and size</li>
            <li>Upload your video file</li>
            <li>Wait for the conversion to complete</li>
            <li>Download your animated GIF</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Tips for Best Results</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>Use short clips (5-15 seconds) for smaller file sizes</li>
            <li>Lower FPS creates smaller files but less smooth animation</li>
            <li>Smaller width significantly reduces file size</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default VideoToGif;
