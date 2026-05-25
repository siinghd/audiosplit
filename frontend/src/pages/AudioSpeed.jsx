import { useState } from 'react';
import { Zap } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import FileUpload from '../components/FileUpload';
import { useApi } from '../hooks/useApi';

const presets = [
  { value: 0.5, label: '0.5x', desc: 'Half Speed' },
  { value: 0.75, label: '0.75x', desc: 'Slower' },
  { value: 1.0, label: '1x', desc: 'Normal' },
  { value: 1.25, label: '1.25x', desc: 'Faster' },
  { value: 1.5, label: '1.5x', desc: 'Fast' },
  { value: 2.0, label: '2x', desc: 'Double' },
];

const AudioSpeed = () => {
  const [speed, setSpeed] = useState(1.0);
  const { upload, uploading, error } = useApi();

  const handleFileSelect = async (file) => {
    if (!file) return;

    const formData = new FormData();
    formData.append('audio', file);

    await upload('/api/tools/audio-speed', formData, { speed });
  };

  return (
    <ToolPage
      title="Change Audio Speed"
      description="Speed up or slow down audio without changing pitch"
      seoTitle="Change Audio Speed Online Free - Speed Up or Slow Down | MediaTools"
      seoDescription="Change audio speed online for free. Speed up or slow down MP3, WAV, and other audio files from 0.25x to 4x. Maintains pitch. No signup required."
      seoKeywords="change audio speed, speed up audio, slow down audio, audio speed changer, audio tempo, audio playback speed, faster audio, slower audio"
      icon={Zap}
      iconColor="from-yellow-500 to-orange-500"
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Change Audio Speed</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Select a preset speed or use the slider</li>
            <li>Upload your audio file</li>
            <li>Wait for processing to complete</li>
            <li>Download your modified audio</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Speed Guide</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>0.25x - 0.5x:</strong> Dramatic slow motion for transcription or analysis</li>
            <li><strong>0.75x:</strong> Slightly slower for easier listening</li>
            <li><strong>1.25x - 1.5x:</strong> Great for podcasts and lectures</li>
            <li><strong>2x - 4x:</strong> Quick review of long recordings</li>
          </ul>
        </>
      }
    >
      {/* Speed Presets */}
      <div className="mb-6">
        <label className="block text-sm text-zinc-600 mb-3">Speed Presets</label>
        <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
          {presets.map((p) => (
            <button
              key={p.value}
              onClick={() => setSpeed(p.value)}
              className={`p-3 rounded-lg text-center transition-all ${
                speed === p.value
                  ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                  : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
              }`}
            >
              <div className="text-lg font-bold">{p.label}</div>
              <div className="text-xs opacity-70">{p.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Custom Speed Slider */}
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <label className="text-sm text-zinc-600">Custom Speed</label>
          <span className="text-sm text-violet-500 font-medium">{speed}x</span>
        </div>
        <input
          type="range"
          min="0.25"
          max="4"
          step="0.25"
          value={speed}
          onChange={(e) => setSpeed(parseFloat(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-zinc-400 mt-1">
          <span>0.25x (Slow)</span>
          <span>4x (Fast)</span>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-500/30 text-red-600 text-sm">
          {error}
        </div>
      )}

      <FileUpload
        accept="audio/*"
        onFileSelect={handleFileSelect}
        label={uploading ? 'Uploading...' : 'Drop audio here or click to browse'}
        sublabel="Supports MP3, WAV, FLAC, AAC, OGG"
      />
    </ToolPage>
  );
};

export default AudioSpeed;
