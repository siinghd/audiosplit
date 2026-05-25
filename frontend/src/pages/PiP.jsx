import { useState, useRef } from 'react';
import { PictureInPicture2, Upload } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import { useApi } from '../hooks/useApi';

const positions = [
  { value: 'top-left', label: 'Top Left' },
  { value: 'top-right', label: 'Top Right' },
  { value: 'bottom-left', label: 'Bottom Left' },
  { value: 'bottom-right', label: 'Bottom Right' },
];

const PiP = () => {
  const [mainVideo, setMainVideo] = useState(null);
  const [overlayVideo, setOverlayVideo] = useState(null);
  const [position, setPosition] = useState('bottom-right');
  const [scale, setScale] = useState(0.25);
  const { upload, uploading, error } = useApi();

  const mainInputRef = useRef(null);
  const overlayInputRef = useRef(null);

  const handleSubmit = async () => {
    if (!mainVideo || !overlayVideo) return;

    const formData = new FormData();
    formData.append('main_video', mainVideo);
    formData.append('overlay_video', overlayVideo);

    await upload('/api/tools/pip', formData, { position, scale });
  };

  return (
    <ToolPage
      title="Picture in Picture"
      description="Overlay a smaller video on top of your main video"
      seoTitle="Picture in Picture Video Online Free | MediaTools"
      seoDescription="Create picture-in-picture video online for free. Overlay a smaller video on top of your main video with customizable position and scale. No signup required."
      seoKeywords="picture in picture, pip video, video overlay, video inset, picture in picture editor"
      icon={PictureInPicture2}
      iconColor="from-rose-500 to-pink-500"
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How It Works</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Upload your main (background) video</li>
            <li>Upload the overlay (smaller) video</li>
            <li>Choose the corner position for the overlay</li>
            <li>Adjust the scale of the overlay video</li>
            <li>Download your picture-in-picture video</li>
          </ol>
        </>
      }
    >
      <div className="mb-6">
        <label className="block text-sm text-zinc-600 mb-3">Main Video</label>
        <input
          ref={mainInputRef}
          type="file"
          accept="video/*"
          onChange={(e) => setMainVideo(e.target.files[0])}
          className="hidden"
        />
        <button
          onClick={() => mainInputRef.current?.click()}
          className={`w-full p-4 rounded-lg border-2 border-dashed transition-all ${
            mainVideo
              ? 'border-green-500 bg-green-50'
              : 'border-zinc-200 bg-zinc-50 hover:border-purple-500'
          }`}
        >
          <Upload className="w-6 h-6 mx-auto mb-2 text-zinc-500" />
          <p className="text-sm text-zinc-600">
            {mainVideo ? mainVideo.name : 'Click to select main video'}
          </p>
        </button>
      </div>

      <div className="mb-6">
        <label className="block text-sm text-zinc-600 mb-3">Overlay Video</label>
        <input
          ref={overlayInputRef}
          type="file"
          accept="video/*"
          onChange={(e) => setOverlayVideo(e.target.files[0])}
          className="hidden"
        />
        <button
          onClick={() => overlayInputRef.current?.click()}
          className={`w-full p-4 rounded-lg border-2 border-dashed transition-all ${
            overlayVideo
              ? 'border-green-500 bg-green-50'
              : 'border-zinc-200 bg-zinc-50 hover:border-purple-500'
          }`}
        >
          <Upload className="w-6 h-6 mx-auto mb-2 text-zinc-500" />
          <p className="text-sm text-zinc-600">
            {overlayVideo ? overlayVideo.name : 'Click to select overlay video'}
          </p>
        </button>
      </div>

      <div className="mb-6">
        <label className="block text-sm text-zinc-600 mb-3">Overlay Position</label>
        <div className="grid grid-cols-2 gap-2">
          {positions.map((p) => (
            <button
              key={p.value}
              onClick={() => setPosition(p.value)}
              className={`p-3 rounded-lg text-center transition-all text-sm ${
                position === p.value
                  ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                  : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <label className="text-sm text-zinc-600">Overlay Scale</label>
          <span className="text-sm text-violet-500 font-medium">{Math.round(scale * 100)}%</span>
        </div>
        <input
          type="range"
          min="0.1"
          max="0.5"
          step="0.05"
          value={scale}
          onChange={(e) => setScale(parseFloat(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-zinc-400 mt-1">
          <span>10%</span>
          <span>50%</span>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-500/30 text-red-600 text-sm">
          {error}
        </div>
      )}

      <button
        onClick={handleSubmit}
        disabled={!mainVideo || !overlayVideo || uploading}
        className="w-full glass-btn px-6 py-3 text-zinc-900 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {uploading ? 'Processing...' : 'Create Picture in Picture'}
      </button>
    </ToolPage>
  );
};

export default PiP;
