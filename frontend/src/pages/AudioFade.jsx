import { useState } from 'react';
import { Waves } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import FileUpload from '../components/FileUpload';
import { useApi } from '../hooks/useApi';

const AudioFade = () => {
  const [fadeIn, setFadeIn] = useState(2);
  const [fadeOut, setFadeOut] = useState(2);
  const { upload, uploading, error } = useApi();

  const handleFileSelect = async (file) => {
    if (!file) return;

    const formData = new FormData();
    formData.append('audio', file);

    await upload('/api/tools/audio-fade', formData, {
      fade_in: fadeIn,
      fade_out: fadeOut,
    });
  };

  return (
    <ToolPage
      title="Audio Fade In/Out"
      description="Add smooth fade in and fade out effects to your audio"
      seoTitle="Audio Fade In/Out Online Free - Add Fade Effects | MediaTools"
      seoDescription="Add fade in and fade out effects to audio online for free. Smooth audio transitions with customizable duration. Supports MP3, WAV, FLAC. No signup required."
      seoKeywords="audio fade, fade in audio, fade out audio, audio transition, smooth audio fade, audio effect, fade music, fade sound"
      icon={Waves}
      iconColor="from-indigo-500 to-blue-500"
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Add Audio Fades</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Set your desired fade in duration</li>
            <li>Set your desired fade out duration</li>
            <li>Upload your audio file</li>
            <li>Download your audio with fades applied</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">About Audio Fades</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>Fade In:</strong> Audio gradually increases from silence</li>
            <li><strong>Fade Out:</strong> Audio gradually decreases to silence</li>
            <li>Set either to 0 to skip that fade</li>
            <li>Great for intros, outros, and smooth transitions</li>
          </ul>
        </>
      }
    >
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <label className="text-sm text-zinc-600">Fade In Duration</label>
          <span className="text-sm text-violet-500 font-medium">{fadeIn}s</span>
        </div>
        <input
          type="range"
          min="0"
          max="30"
          step="0.5"
          value={fadeIn}
          onChange={(e) => setFadeIn(parseFloat(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-zinc-400 mt-1">
          <span>0s (None)</span>
          <span>30s</span>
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
          max="30"
          step="0.5"
          value={fadeOut}
          onChange={(e) => setFadeOut(parseFloat(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-zinc-400 mt-1">
          <span>0s (None)</span>
          <span>30s</span>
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

export default AudioFade;
