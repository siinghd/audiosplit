import { useState, useRef } from 'react';
import { Combine, Upload, X, Music } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import { useApi } from '../hooks/useApi';

const MergeAudio = () => {
  const [files, setFiles] = useState([]);
  const fileInputRef = useRef(null);
  const { upload, uploading, error } = useApi();

  const handleFilesSelected = (e) => {
    const selectedFiles = Array.from(e.target.files);
    if (selectedFiles.length > 0) {
      setFiles((prev) => [...prev, ...selectedFiles]);
    }
    // Reset input so the same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const moveFile = (index, direction) => {
    const newFiles = [...files];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= newFiles.length) return;
    [newFiles[index], newFiles[targetIndex]] = [newFiles[targetIndex], newFiles[index]];
    setFiles(newFiles);
  };

  const handleMerge = async () => {
    if (files.length < 2) return;

    const formData = new FormData();
    files.forEach((file) => {
      formData.append('files', file);
    });

    try {
      await upload('/api/tools/merge-audio', formData);
      setFiles([]);
    } catch {
      // error is handled by useApi
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <ToolPage
      title="Merge Audio"
      description="Combine multiple audio files into a single track"
      seoTitle="Merge Audio Files Online Free - Combine Multiple Audio | MediaTools"
      seoDescription="Merge multiple audio files into one track online for free. Combine MP3, WAV, FLAC, AAC files in any order. Drag to reorder. No signup required."
      seoKeywords="merge audio, combine audio, join audio, concatenate audio, audio merger, combine mp3, join mp3 files, merge music files, audio joiner"
      icon={Combine}
      iconColor="from-amber-500 to-orange-600"
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Merge Audio Files</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Click the upload area or drag files to add audio files</li>
            <li>Reorder files using the arrow buttons if needed</li>
            <li>Remove any unwanted files with the X button</li>
            <li>Click "Merge Audio" to combine all files</li>
            <li>Download your merged audio file</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">About Audio Merging</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>Order Matters:</strong> Files are merged in the order shown in the list</li>
            <li><strong>Format Support:</strong> Supports MP3, WAV, FLAC, AAC, and OGG</li>
            <li><strong>Mixed Formats:</strong> You can combine files of different audio formats</li>
            <li><strong>No Limit:</strong> Merge as many files as you need</li>
          </ul>
        </>
      }
    >
      {/* File Input (hidden) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        multiple
        onChange={handleFilesSelected}
        className="hidden"
      />

      {/* Upload Area */}
      <div className="mb-6">
        <button
          onClick={() => fileInputRef.current?.click()}
          className="w-full p-8 rounded-lg border-2 border-dashed border-zinc-200 bg-zinc-50 hover:border-purple-500 hover:bg-purple-50/30 transition-all cursor-pointer"
        >
          <Upload className="w-8 h-8 mx-auto mb-3 text-zinc-400" />
          <p className="text-sm text-zinc-600 font-medium">Click to add audio files</p>
          <p className="text-xs text-zinc-400 mt-1">MP3, WAV, FLAC, AAC, OGG</p>
        </button>
      </div>

      {/* File List */}
      {files.length > 0 && (
        <div className="mb-6">
          <div className="flex justify-between items-center mb-3">
            <label className="text-sm text-zinc-600 font-medium">
              Files to merge ({files.length})
            </label>
            <button
              onClick={() => setFiles([])}
              className="text-xs text-zinc-400 hover:text-red-500 transition-colors"
            >
              Clear all
            </button>
          </div>
          <div className="space-y-2">
            {files.map((file, index) => (
              <div
                key={`${file.name}-${index}`}
                className="flex items-center gap-3 p-3 rounded-lg bg-zinc-50 border border-zinc-200"
              >
                <div className="flex flex-col gap-0.5">
                  <button
                    onClick={() => moveFile(index, -1)}
                    disabled={index === 0}
                    className="text-xs text-zinc-400 hover:text-violet-500 disabled:opacity-30 disabled:cursor-not-allowed leading-none"
                    title="Move up"
                  >
                    ▲
                  </button>
                  <button
                    onClick={() => moveFile(index, 1)}
                    disabled={index === files.length - 1}
                    className="text-xs text-zinc-400 hover:text-violet-500 disabled:opacity-30 disabled:cursor-not-allowed leading-none"
                    title="Move down"
                  >
                    ▼
                  </button>
                </div>
                <span className="text-xs text-zinc-400 font-mono w-6 text-center">{index + 1}</span>
                <Music className="w-4 h-4 text-zinc-400 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-zinc-700 truncate">{file.name}</p>
                  <p className="text-xs text-zinc-400">{formatFileSize(file.size)}</p>
                </div>
                <button
                  onClick={() => removeFile(index)}
                  className="p-1 rounded-md text-zinc-400 hover:text-red-500 hover:bg-red-50 transition-all flex-shrink-0"
                  title="Remove file"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-500/30 text-red-600 text-sm">
          {error}
        </div>
      )}

      {/* Merge Button */}
      <button
        onClick={handleMerge}
        disabled={files.length < 2 || uploading}
        className="w-full glass-btn px-6 py-3 text-zinc-900 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {uploading
          ? 'Merging...'
          : files.length < 2
            ? 'Add at least 2 files to merge'
            : `Merge ${files.length} Files`}
      </button>
    </ToolPage>
  );
};

export default MergeAudio;
