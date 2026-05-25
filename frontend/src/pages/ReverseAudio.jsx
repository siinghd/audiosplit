import { useState } from 'react';
import axios from 'axios';
import { Undo2 } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const ReverseAudio = () => {
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      await axios.post(`${API_URL}/api/tools/reverse-audio`, formData, {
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
        title="Reverse Audio Online Free | MediaTools"
        description="Reverse audio files online for free. Play your audio backwards instantly. Supports MP3, WAV, FLAC, AAC, OGG. No signup required."
        keywords="reverse audio, play audio backwards, audio reverser, reverse mp3, reverse wav, backwards audio, reverse sound"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 flex items-center justify-center shadow-lg">
            <Undo2 className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Reverse Audio</h1>
          <p className="text-zinc-500">Play your audio file backwards</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          <div className="mb-6 p-4 rounded-lg bg-violet-50 border border-violet-200">
            <p className="text-sm text-violet-600">
              Upload an audio file and it will be reversed so it plays backwards.
              Great for creative sound effects, music production, and hidden messages.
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
            sublabel="MP3, WAV, FLAC, AAC, OGG"
          />
        </div>

        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Reverse Audio</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Upload your audio file</li>
            <li>Our system reverses the entire audio track</li>
            <li>Download your reversed audio</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Common Uses</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>Creative sound design and effects</li>
            <li>Music production and DJ mixing</li>
            <li>Reversed speech and hidden message effects</li>
            <li>Ambient and experimental audio art</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default ReverseAudio;
