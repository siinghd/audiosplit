import { useState } from 'react';
import { Subtitles } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import FileUpload from '../components/FileUpload';
import { useApi } from '../hooks/useApi';

const ExtractSubtitles = () => {
  const [streamIndex, setStreamIndex] = useState(0);
  const { upload, uploading, error } = useApi();

  const handleFileSelect = async (file) => {
    if (!file) return;

    const formData = new FormData();
    formData.append('video', file);

    try {
      await upload('/api/tools/extract-subtitles', formData, { stream_index: streamIndex });
    } catch {
      // error is handled by useApi
    }
  };

  return (
    <ToolPage
      title="Extract Subtitles"
      description="Extract subtitle tracks from video files"
      seoTitle="Extract Subtitles from Video Online Free | MediaTools"
      seoDescription="Extract subtitles and captions from video files online for free. Pull out SRT subtitle tracks from MP4, MKV, and other video formats. No signup required."
      seoKeywords="extract subtitles, extract captions, get subtitles from video, subtitle extractor, srt extractor, video subtitles, caption extractor"
      icon={Subtitles}
      iconColor="from-sky-500 to-blue-500"
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Extract Subtitles</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Set the subtitle stream index (0 for the first subtitle track)</li>
            <li>Upload your video file</li>
            <li>Wait for extraction to complete</li>
            <li>Download the extracted subtitle file</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">About Stream Index</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>Stream 0:</strong> Usually the first (or only) subtitle track</li>
            <li><strong>Stream 1, 2...:</strong> Additional subtitle tracks (different languages)</li>
            <li>Most videos with subtitles have them at stream index 0</li>
            <li>MKV files often contain multiple subtitle tracks for different languages</li>
          </ul>
        </>
      }
    >
      {/* Stream index */}
      <div className="mb-6">
        <label className="block text-sm text-zinc-600 mb-2">Subtitle Stream Index</label>
        <input
          type="number"
          min="0"
          value={streamIndex}
          onChange={(e) => setStreamIndex(Math.max(0, parseInt(e.target.value) || 0))}
          className="w-full px-4 py-3 rounded-lg bg-white border border-zinc-200 text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-purple-500"
          placeholder="0"
        />
        <p className="text-xs text-zinc-400 mt-1">
          Use 0 for the first subtitle track. Increase if the video has multiple subtitle streams.
        </p>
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
        sublabel="Supports MP4, MKV, AVI and other formats with embedded subtitles"
      />
    </ToolPage>
  );
};

export default ExtractSubtitles;
