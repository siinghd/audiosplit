import { useState, useRef } from 'react';
import { Layers, Upload, X, Plus } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import { useApi } from '../hooks/useApi';

const MergeVideos = () => {
  const [files, setFiles] = useState([]);
  const fileInputRef = useRef(null);
  const { upload, uploading, error } = useApi();

  const handleFilesSelected = (e) => {
    const selected = Array.from(e.target.files);
    if (selected.length > 0) {
      setFiles((prev) => [...prev, ...selected]);
    }
    // Reset input so the same file can be added again if needed
    e.target.value = '';
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleMerge = async () => {
    if (files.length < 2) return;

    const formData = new FormData();
    files.forEach((file) => {
      formData.append('videos', file);
    });

    try {
      await upload('/api/tools/merge-videos', formData);
      setFiles([]);
    } catch {
      // error is handled by useApi
    }
  };

  return (
    <ToolPage
      title="Merge Videos"
      description="Concatenate multiple videos into one file"
      seoTitle="Merge Videos Online Free - Concatenate & Join Videos | MediaTools"
      seoDescription="Merge and join multiple videos into one file online for free. Concatenate video clips together seamlessly. No signup required."
      seoKeywords="merge videos, join videos, concatenate videos, combine videos, video joiner, video merger, join video clips, merge video files"
      icon={Layers}
      iconColor="from-violet-500 to-purple-500"
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Merge Videos</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Click "Add Videos" to select video files</li>
            <li>Add as many clips as you want to join</li>
            <li>Reorder by removing and re-adding if needed</li>
            <li>Click "Merge Videos" to combine them</li>
            <li>Download your merged video</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Tips for Best Results</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>Same format:</strong> For best results, use videos with the same resolution and codec</li>
            <li><strong>Order matters:</strong> Videos are merged in the order they appear in the list</li>
            <li><strong>Supported formats:</strong> MP4, MOV, AVI, MKV, WebM and more</li>
          </ul>
        </>
      }
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        multiple
        onChange={handleFilesSelected}
        className="hidden"
      />

      {/* File list */}
      {files.length > 0 && (
        <div className="mb-6 space-y-2">
          <label className="block text-sm text-zinc-600 mb-2">
            Videos to merge ({files.length} files)
          </label>
          {files.map((file, index) => (
            <div
              key={`${file.name}-${index}`}
              className="flex items-center justify-between p-3 rounded-lg bg-zinc-50 border border-zinc-200"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-xs text-zinc-400 font-mono w-6 text-center shrink-0">
                  {index + 1}
                </span>
                <span className="text-sm text-zinc-600 truncate">{file.name}</span>
                <span className="text-xs text-zinc-400 shrink-0">
                  ({(file.size / (1024 * 1024)).toFixed(1)} MB)
                </span>
              </div>
              <button
                onClick={() => removeFile(index)}
                className="p-1 rounded hover:bg-zinc-100 text-zinc-500 hover:text-red-600 transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
          {error}
        </div>
      )}

      {/* Action buttons */}
      <div className="flex gap-3">
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="flex-1 flex items-center justify-center gap-2 p-4 rounded-lg border-2 border-dashed border-zinc-200 bg-zinc-50 hover:border-purple-500 hover:bg-purple-500/5 transition-all text-zinc-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Plus className="w-5 h-5" />
          Add Videos
        </button>

        <button
          onClick={handleMerge}
          disabled={files.length < 2 || uploading}
          className="flex-1 glass-btn px-6 py-3 text-zinc-900 font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          <Upload className="w-5 h-5" />
          {uploading ? 'Merging...' : 'Merge Videos'}
        </button>
      </div>

      {files.length > 0 && files.length < 2 && (
        <p className="text-xs text-zinc-400 mt-3 text-center">
          Add at least 2 videos to merge
        </p>
      )}
    </ToolPage>
  );
};

export default MergeVideos;
