import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import FileUpload from '../components/FileUpload';
import { useApi } from '../hooks/useApi';

const presets = [
  { value: 'bass_boost', label: 'Bass Boost', desc: 'Enhance low frequencies' },
  { value: 'treble_boost', label: 'Treble Boost', desc: 'Enhance high frequencies' },
  { value: 'vocal_boost', label: 'Vocal Boost', desc: 'Enhance mid-range vocals' },
  { value: 'rock', label: 'Rock', desc: 'Scooped mids, boosted lows/highs' },
  { value: 'electronic', label: 'Electronic', desc: 'Deep bass, crisp highs' },
  { value: 'flat', label: 'Flat', desc: 'No EQ adjustment' },
];

const AudioEqualizer = () => {
  const [preset, setPreset] = useState('bass_boost');
  const { upload, uploading, error } = useApi();

  const handleFileSelect = async (file) => {
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    await upload('/api/tools/audio-equalizer', formData, {
      preset,
    });
  };

  return (
    <ToolPage
      title="Audio Equalizer"
      description="Apply EQ presets to enhance your audio"
      seoTitle="Audio Equalizer Online Free - Apply EQ Presets | MediaTools"
      seoDescription="Apply equalizer presets to audio online for free. Bass boost, treble boost, vocal enhancement, rock, and electronic presets. Supports MP3, WAV, FLAC, AAC. No signup required."
      seoKeywords="audio equalizer, eq preset, bass boost, treble boost, vocal boost, audio enhancement, sound equalizer, music equalizer, audio eq online"
      icon={SlidersHorizontal}
      iconColor="from-purple-500 to-violet-600"
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Use the Audio Equalizer</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Choose an EQ preset that fits your needs</li>
            <li>Upload your audio or video file</li>
            <li>Download the equalized audio</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">EQ Presets Explained</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>Bass Boost:</strong> Amplifies low frequencies (20-250Hz) for deeper, punchier sound</li>
            <li><strong>Treble Boost:</strong> Enhances high frequencies (4-16kHz) for brighter, crisper audio</li>
            <li><strong>Vocal Boost:</strong> Focuses on mid-range (250Hz-4kHz) to bring vocals forward</li>
            <li><strong>Rock:</strong> Classic V-shaped curve with boosted bass and treble, slightly scooped mids</li>
            <li><strong>Electronic:</strong> Deep sub-bass emphasis with sparkling highs for EDM and synth music</li>
            <li><strong>Flat:</strong> No equalization applied, original audio preserved</li>
          </ul>
        </>
      }
    >
      {/* Preset Selection */}
      <div className="mb-6">
        <label className="block text-sm text-zinc-600 mb-3">EQ Preset</label>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {presets.map((p) => (
            <button
              key={p.value}
              onClick={() => setPreset(p.value)}
              className={`p-3 rounded-lg text-center transition-all ${
                preset === p.value
                  ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                  : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
              }`}
            >
              <div className="text-sm font-bold">{p.label}</div>
              <div className="text-xs opacity-70 mt-0.5">{p.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Summary */}
      <div className="mb-6 p-3 rounded-lg bg-zinc-50 flex justify-center gap-8 text-sm">
        <div>
          <span className="text-zinc-500">Preset: </span>
          <span className="text-violet-500">{presets.find((p) => p.value === preset)?.label}</span>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-500/30 text-red-600 text-sm">
          {error}
        </div>
      )}

      <FileUpload
        accept="audio/*,video/*"
        onFileSelect={handleFileSelect}
        label={uploading ? 'Uploading...' : 'Drop audio or video here or click to browse'}
        sublabel="MP3, WAV, FLAC, AAC, MP4"
      />
    </ToolPage>
  );
};

export default AudioEqualizer;
