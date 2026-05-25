import { useState } from 'react';
import { Mic } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import FileUpload from '../components/FileUpload';
import { useApi } from '../hooks/useApi';

const NoiseReduce = () => {
  const [strength, setStrength] = useState(12);
  const { upload, uploading, error } = useApi();

  const handleFileSelect = async (file) => {
    if (!file) return;

    const formData = new FormData();
    formData.append('audio', file);

    await upload('/api/tools/noise-reduce', formData, {
      noise_floor: strength,
    });
  };

  return (
    <ToolPage
      title="Reduce Audio Noise"
      description="Remove background noise from audio recordings"
      seoTitle="Reduce Audio Noise Online Free - Remove Background Noise | MediaTools"
      seoDescription="Reduce background noise from audio online for free. Remove hum, hiss, and fan noise from recordings. Supports MP3, WAV, FLAC. No signup required."
      seoKeywords="reduce audio noise, remove background noise, noise reduction, audio cleanup, denoise audio, remove hiss, remove hum, clean audio online"
      icon={Mic}
      iconColor="from-emerald-500 to-teal-500"
      infoBanner="Works best with consistent background noise (fan, hum, hiss). May not remove irregular sounds."
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Reduce Audio Noise</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Adjust the noise floor strength</li>
            <li>Upload your audio file</li>
            <li>Wait for processing to complete</li>
            <li>Download your cleaned audio</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Tips for Best Results</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>Start with a lower value and increase if needed</li>
            <li>Higher values remove more noise but may affect audio quality</li>
            <li>Works best on consistent noise like fans, AC, or electrical hum</li>
            <li>Not ideal for removing voices, music, or irregular sounds</li>
          </ul>
        </>
      }
    >
      {/* Noise Floor Slider */}
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <label className="text-sm text-zinc-600">Noise Floor (dB)</label>
          <span className="text-sm text-violet-500 font-medium">{strength} dB</span>
        </div>
        <input
          type="range"
          min="1"
          max="50"
          step="1"
          value={strength}
          onChange={(e) => setStrength(parseInt(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-zinc-400 mt-1">
          <span>1 dB (Light)</span>
          <span>50 dB (Aggressive)</span>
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

export default NoiseReduce;
