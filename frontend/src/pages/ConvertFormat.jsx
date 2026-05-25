import { useState } from 'react';
import axios from 'axios';
import { RefreshCw } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const formats = [
  { value: 'mp4', label: 'MP4', desc: 'Most compatible' },
  { value: 'webm', label: 'WebM', desc: 'Web optimized' },
  { value: 'mov', label: 'MOV', desc: 'Apple format' },
  { value: 'avi', label: 'AVI', desc: 'Classic format' },
  { value: 'mkv', label: 'MKV', desc: 'High quality' },
];

const ConvertFormat = () => {
  const [format, setFormat] = useState('mp4');
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/convert-format?format=${format}`, formData, {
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
        title="Convert Video Format Online Free - MP4, WebM, MOV, AVI | MediaTools"
        description="Convert video format online for free. Convert between MP4, WebM, MOV, AVI, MKV. Fast, easy video conversion. No signup required."
        keywords="convert video format, video converter, mp4 converter, webm converter, mov to mp4, avi to mp4, mkv to mp4"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-teal-500 to-green-500 flex items-center justify-center">
            <RefreshCw className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Convert Format</h1>
          <p className="text-zinc-500">Convert videos between different formats</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {/* Format Selection */}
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

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
              {error}
            </div>
          )}

          <FileUpload
            accept="video/*"
            onFileSelect={handleFileSelect}
            label={uploading ? 'Uploading...' : 'Drop video here or click to browse'}
            sublabel="Supports all major video formats"
          />
        </div>

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Convert Video Format</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Select your desired output format</li>
            <li>Upload your video file</li>
            <li>Wait for the conversion to complete</li>
            <li>Download your converted video</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Format Guide</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>MP4:</strong> Best for sharing, works everywhere</li>
            <li><strong>WebM:</strong> Optimized for web browsers</li>
            <li><strong>MOV:</strong> Best for Apple devices</li>
            <li><strong>AVI:</strong> Older, widely supported format</li>
            <li><strong>MKV:</strong> Best for high quality archiving</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default ConvertFormat;
