import { useState } from 'react';
import { Sliders } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import FileUpload from '../components/FileUpload';
import { useApi } from '../hooks/useApi';

const ColorCorrect = () => {
  const [brightness, setBrightness] = useState(1);
  const [contrast, setContrast] = useState(1);
  const [saturation, setSaturation] = useState(1);
  const { upload, uploading, error } = useApi();

  const handleFileSelect = async (file) => {
    if (!file) return;

    const formData = new FormData();
    formData.append('video', file);

    await upload('/api/tools/color-correct', formData, {
      brightness,
      contrast,
      saturation,
    });
  };

  const handleReset = () => {
    setBrightness(1);
    setContrast(1);
    setSaturation(1);
  };

  return (
    <ToolPage
      title="Color Correct Video"
      description="Adjust brightness, contrast, and saturation of your video"
      seoTitle="Color Correct Video Online Free | MediaTools"
      seoDescription="Color correct video online for free. Adjust brightness, contrast, and saturation with precision controls. No signup required."
      seoKeywords="color correct video, brightness, contrast, saturation, video color grading, color adjustment"
      icon={Sliders}
      iconColor="from-amber-500 to-yellow-500"
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">Color Correction Tips</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>Brightness:</strong> Increase to lighten dark footage, decrease to darken overexposed clips</li>
            <li><strong>Contrast:</strong> Higher values make darks darker and lights lighter for a punchier look</li>
            <li><strong>Saturation:</strong> Boost for vivid colors, reduce for a muted or desaturated look</li>
            <li>A value of 1.0 keeps the original setting unchanged</li>
          </ul>
        </>
      }
    >
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <label className="text-sm text-zinc-600">Brightness</label>
          <span className="text-sm text-violet-500 font-medium">{brightness.toFixed(1)}</span>
        </div>
        <input
          type="range"
          min="0"
          max="2"
          step="0.1"
          value={brightness}
          onChange={(e) => setBrightness(parseFloat(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-zinc-400 mt-1">
          <span>0 (Dark)</span>
          <span>1 (Normal)</span>
          <span>2 (Bright)</span>
        </div>
      </div>

      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <label className="text-sm text-zinc-600">Contrast</label>
          <span className="text-sm text-violet-500 font-medium">{contrast.toFixed(1)}</span>
        </div>
        <input
          type="range"
          min="0"
          max="2"
          step="0.1"
          value={contrast}
          onChange={(e) => setContrast(parseFloat(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-zinc-400 mt-1">
          <span>0 (Flat)</span>
          <span>1 (Normal)</span>
          <span>2 (High)</span>
        </div>
      </div>

      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <label className="text-sm text-zinc-600">Saturation</label>
          <span className="text-sm text-violet-500 font-medium">{saturation.toFixed(1)}</span>
        </div>
        <input
          type="range"
          min="0"
          max="3"
          step="0.1"
          value={saturation}
          onChange={(e) => setSaturation(parseFloat(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-zinc-400 mt-1">
          <span>0 (Gray)</span>
          <span>1 (Normal)</span>
          <span>3 (Vivid)</span>
        </div>
      </div>

      <div className="mb-6">
        <button
          onClick={handleReset}
          className="px-4 py-2 rounded-lg bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-all text-sm"
        >
          Reset All to Default
        </button>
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

export default ColorCorrect;
