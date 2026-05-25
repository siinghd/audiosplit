import { useState } from 'react';
import { Camera } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import FileUpload from '../components/FileUpload';
import { useApi } from '../hooks/useApi';

const VideoSnapshot = () => {
  const [timestamp, setTimestamp] = useState(0);
  const { upload, uploading, error } = useApi();

  const handleFileSelect = async (file) => {
    if (!file) return;

    const formData = new FormData();
    formData.append('video', file);

    await upload('/api/tools/video-snapshot', formData, {
      timestamp,
    });
  };

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <ToolPage
      title="Video Snapshot"
      description="Extract a still image frame from any point in your video"
      seoTitle="Video Snapshot - Extract Frame from Video Online Free | MediaTools"
      seoDescription="Extract a still image from any timestamp in your video online for free. Capture screenshots from MP4, MOV, AVI, MKV, WebM videos. No signup required."
      seoKeywords="video snapshot, extract frame, video screenshot, capture video frame, video to image, video still, video frame grab, video thumbnail"
      icon={Camera}
      iconColor="from-sky-500 to-blue-600"
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Take a Video Snapshot</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Enter the timestamp (in seconds) for the frame you want</li>
            <li>Upload your video file</li>
            <li>Download the extracted image</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Use Cases</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>Thumbnails:</strong> Create custom video thumbnails</li>
            <li><strong>Documentation:</strong> Capture specific moments from recordings</li>
            <li><strong>Social Media:</strong> Extract the perfect still from your videos</li>
            <li><strong>Analysis:</strong> Grab individual frames for detailed inspection</li>
          </ul>
        </>
      }
    >
      {/* Timestamp Input */}
      <div className="mb-6">
        <label className="block text-sm text-zinc-600 mb-2">Timestamp (seconds)</label>
        <div className="flex items-center gap-4">
          <input
            type="number"
            min="0"
            step="0.1"
            value={timestamp}
            onChange={(e) => setTimestamp(Math.max(0, parseFloat(e.target.value) || 0))}
            className="flex-1 px-4 py-3 rounded-lg bg-zinc-50 border border-zinc-200 text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-colors"
            placeholder="0"
          />
          <span className="text-sm text-zinc-500 whitespace-nowrap">
            = {formatTime(Math.floor(timestamp))}
          </span>
        </div>
        <p className="text-xs text-zinc-400 mt-2">
          Enter the time in seconds where you want to capture the frame. Use decimals for sub-second precision.
        </p>
      </div>

      {/* Summary */}
      <div className="mb-6 p-3 rounded-lg bg-zinc-50 flex justify-center gap-8 text-sm">
        <div>
          <span className="text-zinc-500">Capture at: </span>
          <span className="text-violet-500">{timestamp}s ({formatTime(Math.floor(timestamp))})</span>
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
        sublabel="Supports MP4, MOV, AVI, MKV, WebM"
      />
    </ToolPage>
  );
};

export default VideoSnapshot;
