import { useState, useRef } from 'react';
import { PenTool, Upload } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import { useApi } from '../hooks/useApi';

const BurnSubtitles = () => {
  const [videoFile, setVideoFile] = useState(null);
  const [subtitleFile, setSubtitleFile] = useState(null);
  const [fontSize, setFontSize] = useState(24);
  const { upload, uploading, error } = useApi();

  const videoInputRef = useRef(null);
  const subtitleInputRef = useRef(null);

  const handleSubmit = async () => {
    if (!videoFile || !subtitleFile) return;

    const formData = new FormData();
    formData.append('video', videoFile);
    formData.append('subtitles', subtitleFile);

    try {
      await upload('/api/tools/burn-subtitles', formData, { font_size: fontSize });
      setVideoFile(null);
      setSubtitleFile(null);
    } catch {
      // error is handled by useApi
    }
  };

  return (
    <ToolPage
      title="Burn Subtitles"
      description="Hardcode subtitles permanently into your video"
      seoTitle="Burn Subtitles into Video Online Free - Hardcode Captions | MediaTools"
      seoDescription="Burn subtitles into video online for free. Hardcode SRT, ASS, or SSA subtitle files permanently into your video. Customize font size. No signup required."
      seoKeywords="burn subtitles, hardcode subtitles, embed subtitles, srt to video, permanent subtitles, hardsub, subtitle overlay, burn captions into video"
      icon={PenTool}
      iconColor="from-orange-500 to-red-500"
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Burn Subtitles</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Select your video file</li>
            <li>Select your subtitle file (SRT, ASS, or SSA)</li>
            <li>Adjust the font size if needed</li>
            <li>Click "Burn Subtitles" to process</li>
            <li>Download your video with hardcoded subtitles</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Supported Subtitle Formats</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>SRT:</strong> The most common subtitle format, simple text with timestamps</li>
            <li><strong>ASS/SSA:</strong> Advanced formats with styling, positioning, and effects</li>
          </ul>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Soft vs Hard Subtitles</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>Soft subtitles:</strong> Can be toggled on/off by the viewer (separate track)</li>
            <li><strong>Hard subtitles (burn-in):</strong> Permanently embedded in the video frames, always visible</li>
            <li>Use this tool when you need subtitles that work on any player or platform</li>
          </ul>
        </>
      }
    >
      {/* Video file input */}
      <div className="mb-6">
        <label className="block text-sm text-zinc-600 mb-3">Video File</label>
        <input
          ref={videoInputRef}
          type="file"
          accept="video/*"
          onChange={(e) => setVideoFile(e.target.files[0])}
          className="hidden"
        />
        <button
          onClick={() => videoInputRef.current?.click()}
          className={`w-full p-4 rounded-lg border-2 border-dashed transition-all ${
            videoFile
              ? 'border-green-500 bg-green-50'
              : 'border-zinc-200 bg-zinc-50 hover:border-purple-500'
          }`}
        >
          <Upload className="w-6 h-6 mx-auto mb-2 text-zinc-500" />
          <p className="text-sm text-zinc-600">
            {videoFile ? videoFile.name : 'Click to select video'}
          </p>
        </button>
      </div>

      {/* Subtitle file input */}
      <div className="mb-6">
        <label className="block text-sm text-zinc-600 mb-3">Subtitle File</label>
        <input
          ref={subtitleInputRef}
          type="file"
          accept=".srt,.ass,.ssa"
          onChange={(e) => setSubtitleFile(e.target.files[0])}
          className="hidden"
        />
        <button
          onClick={() => subtitleInputRef.current?.click()}
          className={`w-full p-4 rounded-lg border-2 border-dashed transition-all ${
            subtitleFile
              ? 'border-green-500 bg-green-50'
              : 'border-zinc-200 bg-zinc-50 hover:border-purple-500'
          }`}
        >
          <Upload className="w-6 h-6 mx-auto mb-2 text-zinc-500" />
          <p className="text-sm text-zinc-600">
            {subtitleFile ? subtitleFile.name : 'Click to select subtitle file (.srt, .ass, .ssa)'}
          </p>
        </button>
      </div>

      {/* Font size */}
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <label className="text-sm text-zinc-600">Font Size</label>
          <span className="text-sm text-violet-500 font-medium">{fontSize}px</span>
        </div>
        <input
          type="range"
          min="12"
          max="48"
          step="2"
          value={fontSize}
          onChange={(e) => setFontSize(Number(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-zinc-400 mt-1">
          <span>12px (Small)</span>
          <span>48px (Large)</span>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-500/30 text-red-600 text-sm">
          {error}
        </div>
      )}

      <button
        onClick={handleSubmit}
        disabled={!videoFile || !subtitleFile || uploading}
        className="w-full glass-btn px-6 py-3 text-zinc-900 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {uploading ? 'Processing...' : 'Burn Subtitles'}
      </button>
    </ToolPage>
  );
};

export default BurnSubtitles;
