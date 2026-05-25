import { useState } from 'react';
import axios from 'axios';
import { Paintbrush } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const GreenScreen = () => {
  const [similarity, setSimilarity] = useState(0.3);
  const [blend, setBlend] = useState(0.1);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/green-screen?similarity=${similarity}&blend=${blend}`, formData, {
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
        title="Remove Green Screen Online Free - Chroma Key Tool | MediaTools"
        description="Remove green screen background from video online for free. Chroma key tool with adjustable similarity and blend settings. Supports MP4, MOV, AVI, MKV. No signup required."
        keywords="green screen removal, chroma key, remove green background, green screen tool, video background removal, chroma key online"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shadow-lg">
            <Paintbrush className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Green Screen Removal</h1>
          <p className="text-zinc-500">Remove green screen background with chroma key</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {/* Similarity Slider */}
          <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-zinc-600">Similarity</label>
              <span className="text-sm text-violet-500 font-medium">{similarity.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="0.5"
              step="0.01"
              value={similarity}
              onChange={(e) => setSimilarity(parseFloat(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-zinc-400 mt-1">
              <span>Strict (0.1)</span>
              <span>Loose (0.5)</span>
            </div>
            <p className="text-xs text-zinc-400 mt-2">
              Controls how close a color must be to green to be removed. Higher values remove more shades of green.
            </p>
          </div>

          {/* Blend Slider */}
          <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-zinc-600">Blend</label>
              <span className="text-sm text-violet-500 font-medium">{blend.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.0"
              max="0.3"
              step="0.01"
              value={blend}
              onChange={(e) => setBlend(parseFloat(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-zinc-400 mt-1">
              <span>Sharp (0.0)</span>
              <span>Smooth (0.3)</span>
            </div>
            <p className="text-xs text-zinc-400 mt-2">
              Controls edge smoothness between the subject and the removed background. Higher values produce softer edges.
            </p>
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
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Remove Green Screen</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Adjust the similarity and blend sliders for your footage</li>
            <li>Upload your green screen video</li>
            <li>Wait for chroma key processing to complete</li>
            <li>Download your video with transparent background</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Tips for Best Results</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>Similarity:</strong> Start at 0.3 and increase if green remains, decrease if subject edges are being removed</li>
            <li><strong>Blend:</strong> Use higher values if you see jagged edges around the subject</li>
            <li>Evenly lit green screens produce the cleanest results</li>
            <li>Avoid wearing green clothing or accessories in the footage</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default GreenScreen;
