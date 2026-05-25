import { useState } from 'react';
import axios from 'axios';
import { Binary } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const bitrateOptions = [
  { value: '500k', label: '500 Kbps', desc: 'Low Quality' },
  { value: '1M', label: '1 Mbps', desc: 'SD Quality' },
  { value: '2M', label: '2 Mbps', desc: 'DVD Quality' },
  { value: '5M', label: '5 Mbps', desc: 'HD Quality' },
  { value: '10M', label: '10 Mbps', desc: 'Full HD' },
  { value: '20M', label: '20 Mbps', desc: 'Ultra HD' },
];

const ChangeBitrate = () => {
  const [bitrate, setBitrate] = useState('5M');
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/change-bitrate?bitrate=${bitrate}`, formData, {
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
        title="Change Video Bitrate Online Free - Bitrate Converter | MediaTools"
        description="Change video bitrate online for free. Adjust video quality and file size by setting a custom bitrate. Supports MP4, MOV, AVI, MKV, WebM. No signup required."
        keywords="change bitrate, video bitrate, bitrate converter, adjust video quality, video file size, reduce bitrate, increase bitrate"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg">
            <Binary className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Change Bitrate</h1>
          <p className="text-zinc-500">Adjust video bitrate for quality and file size control</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {/* Bitrate Selection */}
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Target Bitrate</label>
            <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
              {bitrateOptions.map((option) => (
                <button
                  key={option.value}
                  onClick={() => setBitrate(option.value)}
                  className={`p-3 rounded-lg text-center transition-all ${
                    bitrate === option.value
                      ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                      : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  <div className="text-sm font-bold">{option.label}</div>
                  <div className="text-xs opacity-70">{option.desc}</div>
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
            label={uploading ? 'Processing...' : 'Drop video here or click to browse'}
            sublabel="MP4, MOV, AVI, MKV, WebM"
          />
        </div>

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Change Video Bitrate</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Select your desired target bitrate</li>
            <li>Upload your video file</li>
            <li>Wait for processing to complete</li>
            <li>Download your re-encoded video</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Bitrate Guide</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>500 Kbps:</strong> Very small files, suitable for low-resolution or mobile streaming</li>
            <li><strong>1 Mbps:</strong> Standard definition quality, good for web videos</li>
            <li><strong>2 Mbps:</strong> DVD-level quality, balanced size and clarity</li>
            <li><strong>5 Mbps:</strong> HD quality, recommended for 720p-1080p content</li>
            <li><strong>10 Mbps:</strong> Full HD quality, excellent for 1080p video</li>
            <li><strong>20 Mbps:</strong> Ultra HD quality, ideal for 4K or high-fidelity content</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default ChangeBitrate;
