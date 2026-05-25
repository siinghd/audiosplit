import { useState } from 'react';
import { Grid3x3 } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import FileUpload from '../components/FileUpload';
import { useApi } from '../hooks/useApi';

const Thumbnails = () => {
  const [count, setCount] = useState(6);
  const { upload, uploading, error } = useApi();

  const handleFileSelect = async (file) => {
    if (!file) return;

    const formData = new FormData();
    formData.append('video', file);

    await upload('/api/tools/thumbnails', formData, { count });
  };

  return (
    <ToolPage
      title="Generate Video Thumbnails"
      description="Extract multiple thumbnail images from your video"
      seoTitle="Generate Video Thumbnails Online Free | MediaTools"
      seoDescription="Generate video thumbnails online for free. Extract multiple thumbnail images from any video automatically. No signup required."
      seoKeywords="video thumbnails, generate thumbnails, video preview, thumbnail generator, video screenshots"
      icon={Grid3x3}
      iconColor="from-lime-500 to-green-500"
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How It Works</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Choose how many thumbnails to generate</li>
            <li>Upload your video file</li>
            <li>Thumbnails are extracted at evenly spaced intervals</li>
            <li>Download your thumbnail images</li>
          </ol>
        </>
      }
    >
      <div className="mb-6">
        <label className="block text-sm text-zinc-600 mb-3">Number of Thumbnails</label>
        <div className="flex items-center gap-4">
          <input
            type="number"
            min="1"
            max="20"
            value={count}
            onChange={(e) => setCount(Math.min(20, Math.max(1, parseInt(e.target.value) || 1)))}
            className="flex-1 px-4 py-2 rounded-lg bg-white border border-zinc-200 text-zinc-900 focus:outline-none focus:border-purple-500"
          />
          <span className="text-zinc-500 text-sm min-w-[80px]">{count} image{count !== 1 ? 's' : ''}</span>
        </div>
        <p className="text-xs text-zinc-400 mt-2">Between 1 and 20 thumbnails</p>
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

export default Thumbnails;
