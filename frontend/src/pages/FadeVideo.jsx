import { useState } from 'react';
import axios from 'axios';
import { SunDim } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const FadeVideo = () => {
  const [fadeIn, setFadeIn] = useState(1.0);
  const [fadeOut, setFadeOut] = useState(1.0);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/fade?fade_in=${fadeIn}&fade_out=${fadeOut}`, formData, {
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
        title="Add Fade to Video Online Free - Fade In/Out | MediaTools"
        description="Add fade in and fade out effects to video online for free. Professional transitions. No signup required."
        keywords="fade video, fade in, fade out, video transition, video effect"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-yellow-500 to-amber-500 flex items-center justify-center">
            <SunDim className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Fade Video</h1>
          <p className="text-zinc-500">Add fade in and fade out effects</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-zinc-600">Fade In Duration</label>
              <span className="text-sm text-violet-500 font-medium">{fadeIn}s</span>
            </div>
            <input
              type="range"
              min="0"
              max="5"
              step="0.5"
              value={fadeIn}
              onChange={(e) => setFadeIn(parseFloat(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-zinc-400 mt-1">
              <span>0s (None)</span>
              <span>5s</span>
            </div>
          </div>

          <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-zinc-600">Fade Out Duration</label>
              <span className="text-sm text-violet-500 font-medium">{fadeOut}s</span>
            </div>
            <input
              type="range"
              min="0"
              max="5"
              step="0.5"
              value={fadeOut}
              onChange={(e) => setFadeOut(parseFloat(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-zinc-400 mt-1">
              <span>0s (None)</span>
              <span>5s</span>
            </div>
          </div>

          <div className="mb-6 p-3 rounded-lg bg-zinc-50 flex justify-center gap-8 text-sm">
            <div>
              <span className="text-zinc-500">Fade In: </span>
              <span className="text-violet-500">{fadeIn > 0 ? `${fadeIn}s` : 'None'}</span>
            </div>
            <div>
              <span className="text-zinc-500">Fade Out: </span>
              <span className="text-violet-500">{fadeOut > 0 ? `${fadeOut}s` : 'None'}</span>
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

        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">About Fades</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>Fade In:</strong> Video gradually appears from black</li>
            <li><strong>Fade Out:</strong> Video gradually fades to black</li>
            <li>Audio fades are applied along with video</li>
            <li>Great for professional-looking intros/outros</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default FadeVideo;
