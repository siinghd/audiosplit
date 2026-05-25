import { useState } from 'react';
import { Waves } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import FileUpload from '../components/FileUpload';
import { useApi } from '../hooks/useApi';

const AudioReverb = () => {
  const [delay, setDelay] = useState(500);
  const [decay, setDecay] = useState(0.5);
  const { upload, uploading, error } = useApi();

  const handleFileSelect = async (file) => {
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    await upload('/api/tools/audio-reverb', formData, {
      delay,
      decay,
    });
  };

  const getReverbDescription = () => {
    if (delay < 300 && decay < 0.3) return 'Subtle room ambiance';
    if (delay < 300) return 'Small room reverb';
    if (delay < 800 && decay < 0.5) return 'Medium hall reverb';
    if (delay < 800) return 'Large hall reverb';
    if (decay > 0.7) return 'Cathedral-like reverb';
    return 'Spacious reverb';
  };

  return (
    <ToolPage
      title="Audio Reverb"
      description="Add reverb and echo effects to your audio"
      seoTitle="Add Reverb to Audio Online Free - Echo Effect | MediaTools"
      seoDescription="Add reverb and echo effects to audio online for free. Customize delay and decay for room, hall, or cathedral reverb. Supports MP3, WAV, FLAC, MP4. No signup required."
      seoKeywords="audio reverb, add reverb, echo effect, audio echo, reverb effect, room reverb, hall reverb, audio ambiance, sound reverb, reverb online"
      icon={Waves}
      iconColor="from-cyan-500 to-blue-600"
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Add Reverb</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Set the delay time (echo spacing in milliseconds)</li>
            <li>Set the decay factor (how quickly echoes fade)</li>
            <li>Upload your audio or video file</li>
            <li>Download the audio with reverb applied</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Reverb Settings Guide</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>Short Delay (100-300ms):</strong> Small room or subtle ambiance effect</li>
            <li><strong>Medium Delay (300-800ms):</strong> Concert hall or large room feel</li>
            <li><strong>Long Delay (800-2000ms):</strong> Cathedral or canyon-like echo</li>
            <li><strong>Low Decay (0.1-0.3):</strong> Echoes fade quickly, cleaner sound</li>
            <li><strong>High Decay (0.7-0.9):</strong> Echoes persist longer, more atmospheric</li>
          </ul>
        </>
      }
    >
      {/* Delay Slider */}
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <label className="text-sm text-zinc-600">Delay</label>
          <span className="text-sm text-violet-500 font-medium">{delay}ms</span>
        </div>
        <input
          type="range"
          min="100"
          max="2000"
          step="50"
          value={delay}
          onChange={(e) => setDelay(Number(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-zinc-400 mt-1">
          <span>100ms (Short)</span>
          <span>2000ms (Long)</span>
        </div>
      </div>

      {/* Decay Slider */}
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <label className="text-sm text-zinc-600">Decay</label>
          <span className="text-sm text-violet-500 font-medium">{decay.toFixed(1)}</span>
        </div>
        <input
          type="range"
          min="0.1"
          max="0.9"
          step="0.1"
          value={decay}
          onChange={(e) => setDecay(parseFloat(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-zinc-400 mt-1">
          <span>0.1 (Subtle)</span>
          <span>0.9 (Heavy)</span>
        </div>
      </div>

      {/* Summary */}
      <div className="mb-6 p-3 rounded-lg bg-zinc-50 flex flex-col items-center gap-1 text-sm">
        <div className="flex justify-center gap-8">
          <div>
            <span className="text-zinc-500">Delay: </span>
            <span className="text-violet-500">{delay}ms</span>
          </div>
          <div>
            <span className="text-zinc-500">Decay: </span>
            <span className="text-violet-500">{decay.toFixed(1)}</span>
          </div>
        </div>
        <div className="text-xs text-zinc-400">{getReverbDescription()}</div>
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
        sublabel="MP3, WAV, FLAC, MP4"
      />
    </ToolPage>
  );
};

export default AudioReverb;
