import { useState } from 'react';
import { Shield } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import FileUpload from '../components/FileUpload';
import { useApi } from '../hooks/useApi';

const StabilizeVideo = () => {
  const [shakiness, setShakiness] = useState(5);
  const { upload, uploading, error } = useApi();

  const handleFileSelect = async (file) => {
    if (!file) return;

    const formData = new FormData();
    formData.append('video', file);

    try {
      await upload('/api/tools/stabilize-video', formData, { shakiness });
    } catch {
      // error is handled by useApi
    }
  };

  return (
    <ToolPage
      title="Stabilize Video"
      description="Remove camera shake and smooth out shaky footage"
      seoTitle="Stabilize Video Online Free - Remove Camera Shake | MediaTools"
      seoDescription="Stabilize shaky video online for free. Remove camera shake and smooth out handheld footage. Adjust stabilization strength. No signup required."
      seoKeywords="stabilize video, remove camera shake, video stabilization, smooth video, fix shaky video, deshake video, steady video"
      icon={Shield}
      iconColor="from-emerald-500 to-green-500"
      infoBanner="Video stabilization is a two-pass process and may take longer than other tools."
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Stabilize Video</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Adjust the shakiness level to match your footage</li>
            <li>Upload your shaky video file</li>
            <li>Wait for the two-pass stabilization to complete</li>
            <li>Download your stabilized video</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Shakiness Guide</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>1-3:</strong> Light stabilization for slightly shaky footage</li>
            <li><strong>4-6:</strong> Moderate stabilization for handheld camera recordings</li>
            <li><strong>7-10:</strong> Heavy stabilization for very shaky or action footage</li>
          </ul>
        </>
      }
    >
      {/* Shakiness slider */}
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <label className="text-sm text-zinc-600">Shakiness Level</label>
          <span className="text-sm text-violet-500 font-medium">{shakiness}</span>
        </div>
        <input
          type="range"
          min="1"
          max="10"
          step="1"
          value={shakiness}
          onChange={(e) => setShakiness(Number(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-zinc-400 mt-1">
          <span>1 (Light)</span>
          <span>10 (Heavy)</span>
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
    </ToolPage>
  );
};

export default StabilizeVideo;
