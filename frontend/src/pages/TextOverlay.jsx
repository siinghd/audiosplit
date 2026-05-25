import { useState } from 'react';
import { Type } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import FileUpload from '../components/FileUpload';
import { useApi } from '../hooks/useApi';

const colorOptions = [
  { value: 'white', label: 'White' },
  { value: 'black', label: 'Black' },
  { value: 'red', label: 'Red' },
  { value: 'yellow', label: 'Yellow' },
  { value: 'blue', label: 'Blue' },
];

const TextOverlay = () => {
  const [text, setText] = useState('');
  const [fontsize, setFontsize] = useState(48);
  const [color, setColor] = useState('white');
  const { upload, uploading, error } = useApi();

  const handleFileSelect = async (file) => {
    if (!file) return;

    const formData = new FormData();
    formData.append('video', file);

    await upload('/api/tools/text-overlay', formData, {
      text,
      fontsize,
      color,
    });
  };

  return (
    <ToolPage
      title="Text Overlay"
      description="Add custom text overlay to your videos"
      seoTitle="Add Text Overlay to Video Online Free | MediaTools"
      seoDescription="Add custom text overlay to videos online for free. Choose font size, color, and position. Supports MP4, MOV, AVI, MKV, WebM. No signup required."
      seoKeywords="text overlay, add text to video, video text, video watermark, text on video, video caption, video title overlay, custom text video"
      icon={Type}
      iconColor="from-rose-500 to-pink-600"
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Add Text Overlay</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Enter the text you want to display</li>
            <li>Adjust the font size using the slider</li>
            <li>Choose a text color</li>
            <li>Upload your video file</li>
            <li>Download the video with text overlay</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Text Overlay Options</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>Font Size:</strong> Adjustable from 12px to 120px for any use case</li>
            <li><strong>Colors:</strong> White, black, red, yellow, and blue options</li>
            <li><strong>Use Cases:</strong> Watermarks, titles, captions, branding, and annotations</li>
          </ul>
        </>
      }
    >
      {/* Text Input */}
      <div className="mb-6">
        <label className="block text-sm text-zinc-600 mb-2">Overlay Text</label>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Enter text to overlay..."
          className="w-full px-4 py-3 rounded-lg bg-zinc-50 border border-zinc-200 text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-colors"
        />
      </div>

      {/* Font Size */}
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <label className="text-sm text-zinc-600">Font Size</label>
          <span className="text-sm text-violet-500 font-medium">{fontsize}px</span>
        </div>
        <input
          type="range"
          min="12"
          max="120"
          step="2"
          value={fontsize}
          onChange={(e) => setFontsize(Number(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-zinc-400 mt-1">
          <span>12px (Small)</span>
          <span>120px (Large)</span>
        </div>
      </div>

      {/* Color Selection */}
      <div className="mb-6">
        <label className="block text-sm text-zinc-600 mb-3">Text Color</label>
        <div className="grid grid-cols-5 gap-2">
          {colorOptions.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setColor(opt.value)}
              className={`p-3 rounded-lg text-center transition-all ${
                color === opt.value
                  ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                  : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
              }`}
            >
              <div
                className="w-6 h-6 rounded-full mx-auto mb-1 border border-zinc-300"
                style={{ backgroundColor: opt.value }}
              />
              <div className="text-xs">{opt.label}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Summary */}
      <div className="mb-6 p-3 rounded-lg bg-zinc-50 flex justify-center gap-6 text-sm flex-wrap">
        <div>
          <span className="text-zinc-500">Text: </span>
          <span className="text-violet-500">{text || '(none)'}</span>
        </div>
        <div>
          <span className="text-zinc-500">Size: </span>
          <span className="text-violet-500">{fontsize}px</span>
        </div>
        <div>
          <span className="text-zinc-500">Color: </span>
          <span className="text-violet-500 capitalize">{color}</span>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-500/30 text-red-600 text-sm">
          {error}
        </div>
      )}

      <FileUpload
        accept="video/*"
        onFileSelect={handleFileSelect}
        label={uploading ? 'Uploading...' : 'Drop video here or click to browse'}
        sublabel="MP4, MOV, AVI, MKV, WebM"
      />
    </ToolPage>
  );
};

export default TextOverlay;
