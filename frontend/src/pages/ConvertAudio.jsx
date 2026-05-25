import { useState } from 'react';
import axios from 'axios';
import { FileAudio } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const formats = [
  { value: 'mp3', label: 'MP3', desc: 'Most compatible' },
  { value: 'wav', label: 'WAV', desc: 'Uncompressed' },
  { value: 'flac', label: 'FLAC', desc: 'Lossless' },
  { value: 'aac', label: 'AAC', desc: 'Apple format' },
  { value: 'ogg', label: 'OGG', desc: 'Open source' },
];

const bitrates = [
  { value: '128k', label: '128 kbps', desc: 'Small size' },
  { value: '192k', label: '192 kbps', desc: 'Good quality' },
  { value: '256k', label: '256 kbps', desc: 'High quality' },
  { value: '320k', label: '320 kbps', desc: 'Best quality' },
];

const ConvertAudio = () => {
  const [format, setFormat] = useState('mp3');
  const [bitrate, setBitrate] = useState('192k');
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('audio', file);

    try {
      await axios.post(`${API_URL}/api/tools/convert-audio?format=${format}&bitrate=${bitrate}`, formData, {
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
        title="Convert Audio Format Online Free - MP3, WAV, FLAC, AAC | MediaTools"
        description="Convert audio format online for free. Convert between MP3, WAV, FLAC, AAC, OGG. No signup required."
        keywords="audio converter, convert audio, mp3 converter, wav converter, flac converter, audio format"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-pink-500 to-rose-500 flex items-center justify-center">
            <FileAudio className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Convert Audio</h1>
          <p className="text-zinc-500">Convert between audio formats</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Output Format</label>
            <div className="grid grid-cols-5 gap-2">
              {formats.map((f) => (
                <button
                  key={f.value}
                  onClick={() => setFormat(f.value)}
                  className={`p-3 rounded-lg text-center transition-all ${
                    format === f.value
                      ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                      : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  <div className="text-lg font-bold uppercase">{f.value}</div>
                  <div className="text-xs opacity-70">{f.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {format !== 'wav' && format !== 'flac' && (
            <div className="mb-6">
              <label className="block text-sm text-zinc-600 mb-3">Bitrate</label>
              <div className="grid grid-cols-4 gap-2">
                {bitrates.map((b) => (
                  <button
                    key={b.value}
                    onClick={() => setBitrate(b.value)}
                    className={`p-3 rounded-lg text-center transition-all ${
                      bitrate === b.value
                        ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                        : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                    }`}
                  >
                    <div className="text-sm font-bold">{b.label}</div>
                    <div className="text-xs opacity-70">{b.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
              {error}
            </div>
          )}

          <FileUpload
            accept="audio/*"
            onFileSelect={handleFileSelect}
            label={uploading ? 'Uploading...' : 'Drop audio here or click to browse'}
            sublabel="Supports MP3, WAV, FLAC, AAC, OGG, and more"
          />
        </div>

        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">Format Guide</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>MP3:</strong> Most compatible, good compression</li>
            <li><strong>WAV:</strong> Uncompressed, large file size, studio quality</li>
            <li><strong>FLAC:</strong> Lossless compression, audiophile quality</li>
            <li><strong>AAC:</strong> Better quality than MP3 at same bitrate</li>
            <li><strong>OGG:</strong> Open source, good quality</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default ConvertAudio;
