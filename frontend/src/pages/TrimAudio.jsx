import { useState } from 'react';
import axios from 'axios';
import { Scissors } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const TrimAudio = () => {
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(30);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('audio', file);

    try {
      await axios.post(`${API_URL}/api/tools/trim-audio?start=${start}&end=${end}`, formData, {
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
        title="Trim Audio Online Free - Cut MP3, WAV | MediaTools"
        description="Trim audio online for free. Cut MP3, WAV, and other audio files. No signup required."
        keywords="trim audio, cut audio, audio cutter, mp3 cutter, audio trimmer"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center">
            <Scissors className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Trim Audio</h1>
          <p className="text-zinc-500">Cut audio files to the length you need</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Start Time (seconds)</label>
            <div className="flex items-center gap-4">
              <input
                type="number"
                min="0"
                step="0.1"
                value={start}
                onChange={(e) => setStart(parseFloat(e.target.value) || 0)}
                className="flex-1 px-4 py-2 rounded-lg bg-white border border-zinc-200 text-zinc-900 focus:outline-none focus:border-purple-500"
              />
              <span className="text-zinc-500">{formatTime(start)}</span>
            </div>
          </div>

          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">End Time (seconds)</label>
            <div className="flex items-center gap-4">
              <input
                type="number"
                min="0"
                step="0.1"
                value={end}
                onChange={(e) => setEnd(parseFloat(e.target.value) || 0)}
                className="flex-1 px-4 py-2 rounded-lg bg-white border border-zinc-200 text-zinc-900 focus:outline-none focus:border-purple-500"
              />
              <span className="text-zinc-500">{formatTime(end)}</span>
            </div>
          </div>

          <div className="mb-6 p-3 rounded-lg bg-zinc-50 text-center">
            <span className="text-zinc-500">Duration: </span>
            <span className="text-violet-500 font-medium">{formatTime(Math.max(0, end - start))}</span>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
              {error}
            </div>
          )}

          <FileUpload
            accept="audio/*"
            onFileSelect={handleFileSelect}
            label={uploading ? 'Uploading...' : 'Drop audio here or click to browse'}
            sublabel="Supports MP3, WAV, FLAC, AAC, OGG"
          />
        </div>

        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Trim Audio</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Enter the start time in seconds</li>
            <li>Enter the end time in seconds</li>
            <li>Upload your audio file</li>
            <li>Download your trimmed audio</li>
          </ol>
        </div>
      </div>
    </>
  );
};

export default TrimAudio;
