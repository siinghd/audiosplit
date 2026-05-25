import { useState } from 'react';
import { Activity } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import FileUpload from '../components/FileUpload';
import { useApi } from '../hooks/useApi';

const NormalizeAudio = () => {
  const { upload, uploading, error } = useApi();

  const handleFileSelect = async (file) => {
    if (!file) return;

    const formData = new FormData();
    formData.append('audio', file);

    await upload('/api/tools/normalize-audio', formData);
  };

  return (
    <ToolPage
      title="Normalize Audio"
      description="Automatically level audio volume for consistent loudness"
      seoTitle="Normalize Audio Online Free - EBU R128 Loudness Leveling | MediaTools"
      seoDescription="Normalize audio loudness online for free. Uses EBU R128 two-pass loudness normalization for professional results. Supports MP3, WAV, FLAC, AAC, OGG. No signup required."
      seoKeywords="normalize audio, audio leveling, loudness normalization, EBU R128, audio loudness, level audio volume, consistent volume, audio normalizer online"
      icon={Activity}
      iconColor="from-blue-500 to-cyan-500"
      infoBanner="Uses EBU R128 loudness normalization (two-pass) for professional results."
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Normalize Audio</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Upload your audio file</li>
            <li>Two-pass EBU R128 normalization is applied automatically</li>
            <li>Download your normalized audio</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">What is Audio Normalization?</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>Adjusts audio to a standard loudness level</li>
            <li>EBU R128 is the broadcast industry standard</li>
            <li>Two-pass analysis ensures accurate results</li>
            <li>Great for podcasts, music, and video soundtracks</li>
          </ul>
        </>
      }
    >
      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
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

export default NormalizeAudio;
