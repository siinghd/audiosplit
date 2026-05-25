import { useState } from 'react';
import axios from 'axios';
import { Signal } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const bitrateOptions = [
  { value: '64k', label: '64k', desc: 'Low' },
  { value: '128k', label: '128k', desc: 'Standard' },
  { value: '192k', label: '192k', desc: 'Good' },
  { value: '256k', label: '256k', desc: 'High' },
  { value: '320k', label: '320k', desc: 'Best' },
];

const AudioBitrate = () => {
  const [bitrate, setBitrate] = useState('128k');
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      await axios.post(`${API_URL}/api/tools/audio-bitrate?bitrate=${bitrate}`, formData, {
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
        title="Change Audio Bitrate Online Free | MediaTools"
        description="Change audio bitrate online for free. Convert audio files to 64k, 128k, 192k, 256k, or 320k bitrate. Supports MP3, WAV, FLAC, AAC, OGG. No signup required."
        keywords="change audio bitrate, audio bitrate converter, reduce audio bitrate, increase bitrate, mp3 bitrate, audio quality, compress audio bitrate"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg">
            <Signal className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Change Audio Bitrate</h1>
          <p className="text-zinc-500">Adjust the bitrate of your audio files</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {/* Bitrate Selection */}
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Target Bitrate</label>
            <div className="grid grid-cols-5 gap-2">
              {bitrateOptions.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setBitrate(opt.value)}
                  className={`p-3 rounded-lg text-center transition-all ${
                    bitrate === opt.value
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
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Change Audio Bitrate</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Select your desired target bitrate</li>
            <li>Upload your audio file</li>
            <li>Wait for processing to complete</li>
            <li>Download your converted audio</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Bitrate Guide</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>64k:</strong> Suitable for speech and podcasts with small file size</li>
            <li><strong>128k:</strong> Standard quality for general music listening</li>
            <li><strong>192k:</strong> Good quality, balanced file size and clarity</li>
            <li><strong>256k:</strong> High quality, near-transparent for most listeners</li>
            <li><strong>320k:</strong> Maximum MP3 quality, closest to lossless</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default AudioBitrate;
