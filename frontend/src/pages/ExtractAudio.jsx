import { useState } from 'react';
import axios from 'axios';
import { Music } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const ExtractAudio = () => {
  const [format, setFormat] = useState('mp3');
  const [bitrate, setBitrate] = useState('192');
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/extract-audio?format=${format}&bitrate=${bitrate}`, formData, {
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
        title="Extract Audio from Video Online Free - MP3, WAV | MediaTools"
        description="Extract audio from video online for free. Convert video to MP3, WAV, AAC. Extract music and audio tracks from any video file. No signup required."
        keywords="extract audio from video, video to mp3, video to audio, extract music from video, convert video to mp3, audio extractor"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-500 flex items-center justify-center">
            <Music className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Extract Audio</h1>
          <p className="text-zinc-500">Get audio track from any video file</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {/* Settings */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-sm text-zinc-600 mb-2">Output Format</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="w-full bg-white border border-zinc-200 rounded-lg px-4 py-2 text-zinc-900 glass-input"
              >
                <option value="mp3">MP3</option>
                <option value="wav">WAV (Lossless)</option>
                <option value="aac">AAC</option>
                <option value="flac">FLAC (Lossless)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-zinc-600 mb-2">Quality (Bitrate)</label>
              <select
                value={bitrate}
                onChange={(e) => setBitrate(e.target.value)}
                className="w-full bg-white border border-zinc-200 rounded-lg px-4 py-2 text-zinc-900 glass-input"
              >
                <option value="128">128 kbps (Smaller)</option>
                <option value="192">192 kbps (Balanced)</option>
                <option value="256">256 kbps (High)</option>
                <option value="320">320 kbps (Best)</option>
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
            sublabel="Supports MP4, MOV, AVI, MKV, WebM"
          />
        </div>

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Extract Audio from Video</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Choose your preferred audio format and quality</li>
            <li>Upload your video file</li>
            <li>Wait for the extraction to complete</li>
            <li>Download your audio file</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Output Formats Explained</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>MP3:</strong> Most compatible, good for music</li>
            <li><strong>WAV:</strong> Lossless, larger file size</li>
            <li><strong>AAC:</strong> Better quality than MP3 at same size</li>
            <li><strong>FLAC:</strong> Lossless compression</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default ExtractAudio;
