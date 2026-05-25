import { useState } from 'react';
import axios from 'axios';
import { Radio } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const colorOptions = [
  { value: 'amber', label: 'Amber', className: 'bg-amber-500' },
  { value: 'blue', label: 'Blue', className: 'bg-blue-500' },
  { value: 'green', label: 'Green', className: 'bg-green-500' },
  { value: 'red', label: 'Red', className: 'bg-red-500' },
  { value: 'purple', label: 'Purple', className: 'bg-purple-500' },
  { value: 'white', label: 'White', className: 'bg-white border border-zinc-300' },
];

const styleOptions = [
  { value: 'wave', label: 'Wave' },
  { value: 'bar', label: 'Bar' },
  { value: 'line', label: 'Line' },
];

const AudioVisualizer = () => {
  const [color, setColor] = useState('amber');
  const [style, setStyle] = useState('wave');
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      await axios.post(`${API_URL}/api/tools/audio-visualizer?color=${color}&style=${style}`, formData, {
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
        title="Audio Visualizer Online Free | MediaTools"
        description="Create audio visualizations online for free. Generate wave, bar, and line visualizer videos from audio files. Supports MP3, WAV, FLAC, AAC, OGG. No signup required."
        keywords="audio visualizer, music visualizer, sound visualization, audio visualization video, waveform video, audio to video, music video generator"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-amber-500 to-yellow-600 flex items-center justify-center shadow-lg">
            <Radio className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Audio Visualizer</h1>
          <p className="text-zinc-500">Generate a visualization video from your audio</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {/* Color Selection */}
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Visualization Color</label>
            <div className="grid grid-cols-6 gap-2">
              {colorOptions.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setColor(opt.value)}
                  className={`p-3 rounded-lg text-center transition-all ${
                    color === opt.value
                      ? 'ring-2 ring-purple-500 ring-offset-2'
                      : 'hover:ring-2 hover:ring-zinc-300 hover:ring-offset-1'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-full mx-auto mb-1 ${opt.className}`} />
                  <div className="text-xs text-zinc-600">{opt.label}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Style Selection */}
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Visualization Style</label>
            <div className="grid grid-cols-3 gap-2">
              {styleOptions.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setStyle(opt.value)}
                  className={`p-3 rounded-lg text-center transition-all text-sm ${
                    style === opt.value
                      ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                      : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  {opt.label}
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
            accept="audio/*"
            onFileSelect={handleFileSelect}
            label={uploading ? 'Processing...' : 'Drop file here or click to browse'}
            sublabel="MP3, WAV, FLAC, AAC, OGG"
          />
        </div>

        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Create an Audio Visualization</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Choose a color for the visualization</li>
            <li>Select a visualization style (wave, bar, or line)</li>
            <li>Upload your audio file</li>
            <li>Download your visualizer video</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Style Guide</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>Wave:</strong> Smooth waveform that reacts to audio amplitude</li>
            <li><strong>Bar:</strong> Frequency bars that pulse with the beat</li>
            <li><strong>Line:</strong> Clean line graph visualization of audio data</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default AudioVisualizer;
