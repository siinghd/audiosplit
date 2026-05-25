import { useState } from 'react';
import axios from 'axios';
import { Eraser } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const RemoveBackground = () => {
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [preview, setPreview] = useState(null);
  const [fileType, setFileType] = useState(null);

  const handleFileSelect = async (file) => {
    if (!file) return;

    // Show preview
    const url = URL.createObjectURL(file);
    setPreview(url);
    setFileType(file.type.startsWith('video/') ? 'video' : 'image');

    setProcessing(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      await axios.post(`${API_URL}/api/tools/remove-background`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      // Reset for new upload
      setPreview(null);
      setFileType(null);
    } catch (err) {
      setError(err.response?.data?.detail || 'Processing failed');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <>
      <SEO
        title="Remove Background Online Free - AI Background Remover | MediaTools"
        description="Remove background from images and videos online for free using AI. Create transparent PNGs and WebM videos. No signup required."
        keywords="remove background, background remover, transparent image, transparent video, AI background removal"
      />

      <div className="max-w-3xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center">
            <Eraser className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Remove Background</h1>
          <p className="text-zinc-500">AI-powered background removal for images & videos</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
              {error}
            </div>
          )}

          {preview && (
            <div className="mb-6">
              <p className="text-sm text-zinc-500 mb-2">Preview:</p>
              {fileType === 'video' ? (
                <video src={preview} className="w-full rounded-xl max-h-64 object-contain bg-black/20" controls />
              ) : (
                <img src={preview} alt="Preview" className="w-full rounded-xl max-h-64 object-contain bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAiIGhlaWdodD0iMjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImNoZWNrZXJzIiB3aWR0aD0iMjAiIGhlaWdodD0iMjAiIHBhdHRlcm5Vbml0cz0idXNlclNwYWNlT25Vc2UiPjxyZWN0IHdpZHRoPSIxMCIgaGVpZ2h0PSIxMCIgZmlsbD0iI2ZmZiIvPjxyZWN0IHg9IjEwIiB5PSIxMCIgd2lkdGg9IjEwIiBoZWlnaHQ9IjEwIiBmaWxsPSIjZmZmIi8+PHJlY3QgeD0iMTAiIHdpZHRoPSIxMCIgaGVpZ2h0PSIxMCIgZmlsbD0iI2UwZTBlMCIvPjxyZWN0IHk9IjEwIiB3aWR0aD0iMTAiIGhlaWdodD0iMTAiIGZpbGw9IiNlMGUwZTAiLz48L3BhdHRlcm4+PC9kZWZzPjxyZWN0IHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiIGZpbGw9InVybCgjY2hlY2tlcnMpIi8+PC9zdmc+')]" />
              )}
            </div>
          )}

          <FileUpload
            accept="image/*,video/*"
            onFileSelect={handleFileSelect}
            label={processing ? 'Processing...' : 'Drop image or video here'}
            sublabel="Supports PNG, JPG, WebP, MP4, MOV, WebM"
          />

          <div className="mt-6 p-4 rounded-lg bg-amber-50 border border-amber-200">
            <p className="text-amber-600 text-sm">
              <strong>Note:</strong> Video background removal processes each frame individually and may take longer. For best results, use short clips (under 10 seconds).
            </p>
          </div>
        </div>

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How It Works</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Upload your image or video</li>
            <li>AI analyzes and detects the subject</li>
            <li>Background is automatically removed</li>
            <li>Download your transparent file (PNG for images, WebM for videos)</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">AI-Powered Technology</h2>
          <p className="text-zinc-500">
            Our background remover uses advanced AI (U2-Net) to accurately detect subjects and remove backgrounds.
            It works great for portraits, products, animals, and objects with clear edges.
          </p>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Output Formats</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>Images:</strong> PNG with transparent background</li>
            <li><strong>Videos:</strong> WebM with alpha channel (transparency)</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default RemoveBackground;
