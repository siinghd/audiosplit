import { useState } from 'react';
import axios from 'axios';
import { RotateCw, RotateCcw, FlipVertical } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const rotations = [
  { value: '90', label: '90° Clockwise', icon: '↻' },
  { value: '180', label: '180°', icon: '↕' },
  { value: '270', label: '90° Counter-clockwise', icon: '↺' },
];

const RotateVideo = () => {
  const [rotation, setRotation] = useState('90');
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/rotate-video?rotation=${rotation}`, formData, {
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
        title="Rotate Video Online Free - 90, 180, 270 Degrees | MediaTools"
        description="Rotate video online for free. Turn videos 90, 180, or 270 degrees. Fix sideways or upside-down videos. No signup required."
        keywords="rotate video, turn video, flip video, rotate video 90 degrees, fix sideways video, video rotation tool"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-500 flex items-center justify-center">
            <RotateCw className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Rotate Video</h1>
          <p className="text-zinc-500">Turn your video 90°, 180°, or 270°</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {/* Rotation Selection */}
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Select Rotation</label>
            <div className="grid grid-cols-3 gap-3">
              {rotations.map((rot) => (
                <button
                  key={rot.value}
                  onClick={() => setRotation(rot.value)}
                  className={`p-4 rounded-lg text-center transition-all ${
                    rotation === rot.value
                      ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                      : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  <div className="text-3xl mb-2">{rot.icon}</div>
                  <div className="text-sm font-medium">{rot.label}</div>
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
            sublabel="Supports MP4, MOV, AVI, MKV, WebM"
          />
        </div>

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Rotate Video Online</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Select the rotation angle you need</li>
            <li>Upload your video file</li>
            <li>Wait for processing to complete</li>
            <li>Download your rotated video</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Common Uses</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>Fix videos recorded in the wrong orientation</li>
            <li>Convert portrait videos to landscape</li>
            <li>Correct upside-down recordings</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default RotateVideo;
