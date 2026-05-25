import { useState } from 'react';
import axios from 'axios';
import { Scan } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const Deinterlace = () => {
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      await axios.post(`${API_URL}/api/tools/deinterlace`, formData, {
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
        title="Deinterlace Video Online Free - Remove Interlacing | MediaTools"
        description="Deinterlace video online for free. Remove interlacing artifacts and convert interlaced video to progressive scan. Supports MP4, MOV, AVI, MKV. No signup required."
        keywords="deinterlace video, remove interlacing, interlaced to progressive, video deinterlacer, fix interlaced video, combing artifacts"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center shadow-lg">
            <Scan className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Deinterlace Video</h1>
          <p className="text-zinc-500">Convert interlaced video to progressive scan</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          <div className="mb-6 p-4 rounded-lg bg-violet-50 border border-violet-200">
            <p className="text-sm text-violet-600">
              This tool removes interlacing artifacts (combing lines) from video captured with interlaced cameras or broadcast sources. The output will be clean progressive video.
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
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Deinterlace Video</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Upload your interlaced video file</li>
            <li>Wait for the deinterlacing process to complete</li>
            <li>Download your clean progressive video</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">What is Interlacing?</h2>
          <p className="text-zinc-500 mb-4">
            Interlaced video displays alternating even and odd lines in each frame, a technique originally designed for CRT televisions. On modern displays, interlaced footage can produce visible horizontal lines or combing artifacts during motion.
          </p>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Common Sources of Interlaced Video</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>DVD and Blu-ray content</li>
            <li>Broadcast television recordings (1080i)</li>
            <li>Older camcorders and DV cameras</li>
            <li>VHS and analog video captures</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default Deinterlace;
