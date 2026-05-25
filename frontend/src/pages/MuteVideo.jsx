import { useState } from 'react';
import axios from 'axios';
import { VolumeX } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const MuteVideo = () => {
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/mute-video`, formData, {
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
        title="Mute Video Online Free - Remove Audio | MediaTools"
        description="Remove audio from video online for free. Mute any video instantly. No signup required."
        keywords="mute video, remove audio, silent video, strip audio, video without sound"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-slate-500 to-gray-600 flex items-center justify-center">
            <VolumeX className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Mute Video</h1>
          <p className="text-zinc-500">Remove audio track from your video</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          <div className="mb-6 p-4 rounded-lg bg-violet-50 border border-violet-200">
            <p className="text-sm text-violet-600">
              This tool completely removes the audio track from your video, creating a silent video file.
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
          <h2 className="text-xl font-bold text-zinc-900 mb-4">Common Uses</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>Remove unwanted background noise</li>
            <li>Create silent B-roll footage</li>
            <li>Prepare video for new audio track</li>
            <li>Make videos suitable for quiet environments</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default MuteVideo;
