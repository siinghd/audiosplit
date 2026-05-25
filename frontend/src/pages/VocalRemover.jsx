import { useState } from 'react';
import axios from 'axios';
import { MicOff } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const VocalRemover = () => {
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      await axios.post(`${API_URL}/api/tools/vocal-remover`, formData, {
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
        title="Remove Vocals from Audio Online Free | MediaTools"
        description="Remove vocals from audio tracks online for free. Extract instrumentals from songs. Supports MP3, WAV, FLAC, AAC. No signup required."
        keywords="remove vocals, vocal remover, extract instrumentals, karaoke maker, remove singing, isolate vocals, instrumental extractor"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-fuchsia-500 to-pink-600 flex items-center justify-center shadow-lg">
            <MicOff className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Vocal Remover</h1>
          <p className="text-zinc-500">Remove vocals from audio to extract instrumentals</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          <div className="mb-6 p-4 rounded-lg bg-violet-50 border border-violet-200">
            <p className="text-sm text-violet-600">
              Upload a song and our AI-powered tool will separate the vocals from the instrumental track.
              Processing may take a moment depending on file length.
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
              {error}
            </div>
          )}

          <FileUpload
            accept="audio/*"
            onFileSelect={handleFileSelect}
            label={uploading ? 'Processing...' : 'Drop file here or click to browse'}
            sublabel="MP3, WAV, FLAC, AAC"
          />
        </div>

        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How Vocal Removal Works</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Upload your audio file</li>
            <li>Our AI model separates vocals from instruments</li>
            <li>Download the instrumental track</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Common Uses</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>Create karaoke tracks from songs</li>
            <li>Extract instrumentals for remixes</li>
            <li>Isolate vocals for acapella versions</li>
            <li>Background music extraction for video projects</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default VocalRemover;
