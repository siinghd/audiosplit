import { useState } from 'react';
import axios from 'axios';
import { SplitSquareHorizontal } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const presetSegments = [2, 3, 4, 5];

const SplitVideo = () => {
  const [segments, setSegments] = useState(2);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/split-video?segments=${segments}`, formData, {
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
        title="Split Video Online Free - Divide Video Into Parts | MediaTools"
        description="Split video into equal segments online for free. Divide any video into 2-10 parts instantly. Supports MP4, MOV, AVI, MKV, WebM. No signup required."
        keywords="split video, divide video, cut video into parts, video splitter, split mp4, segment video, divide video into equal parts"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center shadow-lg">
            <SplitSquareHorizontal className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Split Video</h1>
          <p className="text-zinc-500">Divide your video into equal segments</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {/* Segment Presets */}
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Number of Segments</label>
            <div className="grid grid-cols-4 gap-2 mb-4">
              {presetSegments.map((n) => (
                <button
                  key={n}
                  onClick={() => setSegments(n)}
                  className={`p-3 rounded-lg text-center transition-all ${
                    segments === n
                      ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                      : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  <div className="text-lg font-bold">{n}</div>
                  <div className="text-xs opacity-70">parts</div>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Segment Slider */}
          <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-zinc-600">Custom Segments</label>
              <span className="text-sm text-violet-500 font-medium">{segments} segments</span>
            </div>
            <input
              type="range"
              min="2"
              max="10"
              step="1"
              value={segments}
              onChange={(e) => setSegments(parseInt(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-zinc-400 mt-1">
              <span>2 parts</span>
              <span>10 parts</span>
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
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Split a Video</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Choose how many segments you want (2-10)</li>
            <li>Upload your video file</li>
            <li>Wait for processing to complete</li>
            <li>Download each segment individually</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Common Uses</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>Break long videos into smaller clips for social media</li>
            <li>Divide recordings into manageable chapters</li>
            <li>Split large files for easier sharing and uploading</li>
            <li>Create multi-part series from a single video</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default SplitVideo;
