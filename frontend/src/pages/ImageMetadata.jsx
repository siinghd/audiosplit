import { useState, useRef, useCallback } from 'react';
import axios from 'axios';
import { FileSearch } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const ImageMetadata = () => {
  const [metadata, setMetadata] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [polling, setPolling] = useState(false);
  const [error, setError] = useState(null);
  const pollingRef = useRef(null);

  const pollForResult = useCallback(async (taskId) => {
    setPolling(true);

    const poll = async () => {
      try {
        const response = await axios.get(`${API_URL}/api/tools/progress/${taskId}`);
        const task = response.data;

        if (task.status === 'completed') {
          setPolling(false);
          if (task.params?.metadata) {
            setMetadata(task.params.metadata);
          } else if (task.result?.metadata) {
            setMetadata(task.result.metadata);
          } else {
            setMetadata(task.result || task.params || task);
          }
          return;
        }

        if (task.status === 'failed' || task.status === 'error') {
          setPolling(false);
          setError(task.error || 'Processing failed');
          return;
        }

        pollingRef.current = setTimeout(poll, 1500);
      } catch (err) {
        setPolling(false);
        setError('Failed to check processing status');
      }
    };

    poll();
  }, []);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);
    setMetadata(null);

    if (pollingRef.current) {
      clearTimeout(pollingRef.current);
    }

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await axios.post(`${API_URL}/api/tools/image-metadata`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const data = response.data;

      if (data.task_id) {
        pollForResult(data.task_id);
      } else if (data.metadata) {
        setMetadata(data.metadata);
      } else {
        setMetadata(data);
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to retrieve metadata');
    } finally {
      setUploading(false);
    }
  };

  const handleReset = () => {
    setMetadata(null);
    setError(null);
    setPolling(false);
    if (pollingRef.current) {
      clearTimeout(pollingRef.current);
    }
  };

  const formatValue = (value) => {
    if (value === null || value === undefined) return 'N/A';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  };

  const formatSize = (bytes) => {
    if (!bytes) return 'N/A';
    const num = typeof bytes === 'string' ? parseInt(bytes) : bytes;
    if (isNaN(num)) return bytes;
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    let size = num;
    while (size >= 1024 && i < units.length - 1) {
      size /= 1024;
      i++;
    }
    return `${size.toFixed(2)} ${units[i]}`;
  };

  const formatDuration = (seconds) => {
    if (!seconds) return null;
    const num = typeof seconds === 'string' ? parseFloat(seconds) : seconds;
    if (isNaN(num)) return seconds;
    const h = Math.floor(num / 3600);
    const m = Math.floor((num % 3600) / 60);
    const s = Math.floor(num % 60);
    if (h > 0) return `${h}h ${m}m ${s}s`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  const renderMetadataTable = (data) => {
    if (!data || typeof data !== 'object') return null;

    const priorityKeys = [
      'format', 'mime_type', 'width', 'height', 'dimensions', 'resolution',
      'codec', 'color_space', 'color_mode', 'bit_depth', 'bitrate',
      'duration', 'frame_rate', 'fps', 'sample_rate', 'channels',
      'file_size', 'size',
    ];

    const entries = Object.entries(data);
    const sorted = entries.sort(([a], [b]) => {
      const aIdx = priorityKeys.indexOf(a);
      const bIdx = priorityKeys.indexOf(b);
      if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
      if (aIdx !== -1) return -1;
      if (bIdx !== -1) return 1;
      return a.localeCompare(b);
    });

    return sorted
      .filter(([, value]) => value !== null && value !== undefined && value !== '')
      .map(([key, value]) => {
        const label = key
          .replace(/_/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());

        let displayValue = formatValue(value);

        if (key === 'file_size' || key === 'size') {
          displayValue = formatSize(value);
        } else if (key === 'duration') {
          displayValue = formatDuration(value) || displayValue;
        } else if (key === 'bitrate' && typeof value === 'number') {
          displayValue = `${Math.round(value / 1000)} kbps`;
        } else if ((key === 'width' || key === 'height') && typeof value === 'number') {
          displayValue = `${value}px`;
        }

        return { label, displayValue, key };
      });
  };

  const metadataRows = metadata ? renderMetadataTable(metadata) : null;

  return (
    <>
      <SEO
        title="View Image Metadata Online Free - EXIF, File Info | MediaTools"
        description="View image and media file metadata online for free. Inspect EXIF data, dimensions, codec, bitrate, duration, and more. No signup required."
        keywords="image metadata, exif data, file info, image properties, media metadata, image dimensions, photo info, exif viewer"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-zinc-500 to-slate-600 flex items-center justify-center shadow-lg">
            <FileSearch className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Image Metadata</h1>
          <p className="text-zinc-500">View detailed metadata for any media file</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
              {error}
            </div>
          )}

          {!metadata && !polling ? (
            <FileUpload
              accept="image/*,video/*,audio/*"
              onFileSelect={handleFileSelect}
              label={uploading ? 'Analyzing file...' : 'Drop file here or click to browse'}
              sublabel="Any media file - images, videos, audio"
            />
          ) : polling ? (
            <div className="text-center py-12">
              <div className="w-12 h-12 mx-auto mb-4 rounded-full border-4 border-zinc-200 border-t-violet-500 animate-spin" />
              <p className="text-zinc-500">Analyzing file metadata...</p>
            </div>
          ) : (
            <div>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-lg font-semibold text-zinc-900">File Metadata</h2>
                <button
                  onClick={handleReset}
                  className="px-4 py-2 rounded-lg bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-all text-sm"
                >
                  Analyze Another File
                </button>
              </div>

              {/* Metadata Table */}
              {metadataRows && metadataRows.length > 0 ? (
                <div className="grid grid-cols-2 gap-3">
                  {metadataRows.map(({ label, displayValue, key }) => (
                    <div key={key} className="p-3 rounded-lg bg-zinc-50">
                      <div className="text-xs text-zinc-400">{label}</div>
                      <div className="text-zinc-900 font-medium break-words">{displayValue}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-zinc-500 text-center py-4">No metadata available</p>
              )}

              {/* Raw JSON */}
              <details className="mt-6">
                <summary className="cursor-pointer text-sm text-zinc-500 hover:text-zinc-600 transition-colors">
                  View Raw JSON
                </summary>
                <pre className="mt-3 p-4 rounded-lg bg-zinc-50 border border-zinc-200 text-xs text-zinc-600 overflow-x-auto max-h-96 overflow-y-auto">
                  {JSON.stringify(metadata, null, 2)}
                </pre>
              </details>
            </div>
          )}
        </div>

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to View File Metadata</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Upload any image, video, or audio file</li>
            <li>Wait for the analysis to complete</li>
            <li>View detailed metadata in a formatted table</li>
            <li>Expand raw JSON for complete information</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">What Information Is Shown?</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>Images:</strong> Format, dimensions, color space, bit depth, and file size</li>
            <li><strong>Video:</strong> Codec, resolution, frame rate, bitrate, and duration</li>
            <li><strong>Audio:</strong> Codec, sample rate, channels, bitrate, and duration</li>
            <li><strong>General:</strong> EXIF data, creation date, and other embedded metadata</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default ImageMetadata;
