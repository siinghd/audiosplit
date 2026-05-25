import { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import FileUpload from '../components/FileUpload';
import { useApi } from '../hooks/useApi';

const Waveform = () => {
  const [width, setWidth] = useState(1920);
  const [height, setHeight] = useState(480);
  const [color, setColor] = useState('#7c3aed');
  const { upload, uploading, error } = useApi();

  const handleFileSelect = async (file) => {
    if (!file) return;

    const formData = new FormData();
    formData.append('audio', file);

    await upload('/api/tools/waveform', formData, {
      width,
      height,
      color,
    });
  };

  return (
    <ToolPage
      title="Generate Waveform"
      description="Create a visual waveform image from your audio file"
      seoTitle="Generate Audio Waveform Image Online Free | MediaTools"
      seoDescription="Generate audio waveform images online for free. Create custom-sized waveform visualizations with custom colors. Supports MP3, WAV, FLAC. No signup required."
      seoKeywords="audio waveform, waveform image, waveform generator, audio visualization, soundwave image, waveform png, audio waveform online"
      icon={BarChart3}
      iconColor="from-purple-500 to-violet-500"
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Generate a Waveform</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Set your desired image dimensions</li>
            <li>Choose a waveform color</li>
            <li>Upload your audio file</li>
            <li>Download your waveform image</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Use Cases</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>Social media posts showcasing audio content</li>
            <li>Podcast episode thumbnails</li>
            <li>Music production visualizations</li>
            <li>Video overlays and backgrounds</li>
          </ul>
        </>
      }
    >
      {/* Width */}
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <label className="text-sm text-zinc-600">Width</label>
          <span className="text-sm text-violet-500 font-medium">{width}px</span>
        </div>
        <input
          type="range"
          min="800"
          max="3840"
          step="10"
          value={width}
          onChange={(e) => setWidth(parseInt(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-zinc-400 mt-1">
          <span>800px</span>
          <span>3840px</span>
        </div>
      </div>

      {/* Height */}
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <label className="text-sm text-zinc-600">Height</label>
          <span className="text-sm text-violet-500 font-medium">{height}px</span>
        </div>
        <input
          type="range"
          min="200"
          max="1080"
          step="10"
          value={height}
          onChange={(e) => setHeight(parseInt(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-zinc-400 mt-1">
          <span>200px</span>
          <span>1080px</span>
        </div>
      </div>

      {/* Color */}
      <div className="mb-6">
        <label className="block text-sm text-zinc-600 mb-2">Waveform Color</label>
        <div className="flex items-center gap-4">
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="w-12 h-10 rounded-lg border border-zinc-200 bg-transparent cursor-pointer"
          />
          <input
            type="text"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            placeholder="#7c3aed"
            className="flex-1 px-4 py-2 rounded-lg bg-white border border-zinc-200 text-zinc-900 focus:outline-none focus:border-purple-500 font-mono"
          />
        </div>
      </div>

      {/* Preview summary */}
      <div className="mb-6 p-3 rounded-lg bg-zinc-50 flex justify-center gap-8 text-sm">
        <div>
          <span className="text-zinc-500">Size: </span>
          <span className="text-violet-500">{width} x {height}px</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-zinc-500">Color: </span>
          <span
            className="inline-block w-4 h-4 rounded"
            style={{ backgroundColor: color }}
          />
          <span className="text-violet-500 font-mono">{color}</span>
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

export default Waveform;
