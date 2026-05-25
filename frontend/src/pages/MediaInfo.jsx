import { useState } from 'react';
import axios from 'axios';
import { Info } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';
import { API_URL } from '../config/api';

const MediaInfo = () => {
  const [info, setInfo] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);
    setInfo(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await axios.post(`${API_URL}/api/tools/media-info`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setInfo(response.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to retrieve media info');
    } finally {
      setUploading(false);
    }
  };

  const formatDuration = (seconds) => {
    if (!seconds) return 'N/A';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) return `${h}h ${m}m ${s}s`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  const formatSize = (bytes) => {
    if (!bytes) return 'N/A';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    let size = bytes;
    while (size >= 1024 && i < units.length - 1) {
      size /= 1024;
      i++;
    }
    return `${size.toFixed(2)} ${units[i]}`;
  };

  const handleReset = () => {
    setInfo(null);
    setError(null);
  };

  return (
    <>
      <SEO
        title="View Media File Info Online Free | MediaTools"
        description="View detailed media file information online for free. Inspect video, audio, and image metadata including codec, resolution, bitrate, and more. No signup required."
        keywords="media info, file info, video info, audio info, media metadata, codec info, video resolution, bitrate, media inspector, file properties"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-gray-500 to-slate-500 flex items-center justify-center">
            <Info className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Media Info</h1>
          <p className="text-zinc-500">View detailed metadata for any media file</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-500/30 text-red-600 text-sm">
              {error}
            </div>
          )}

          {!info ? (
            <FileUpload
              accept="video/*,audio/*,image/*"
              onFileSelect={handleFileSelect}
              label={uploading ? 'Analyzing file...' : 'Drop media file here or click to browse'}
              sublabel="Supports video, audio, and image files"
            />
          ) : (
            <div>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-lg font-semibold text-zinc-900">File Analysis</h2>
                <button
                  onClick={handleReset}
                  className="px-4 py-2 rounded-lg bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-all text-sm"
                >
                  Analyze Another File
                </button>
              </div>

              {/* General Info */}
              {info.general && (
                <div className="mb-6">
                  <h3 className="text-sm font-semibold text-violet-500 uppercase tracking-wider mb-3">General</h3>
                  <div className="grid grid-cols-2 gap-3">
                    {info.general.format && (
                      <div className="p-3 rounded-lg bg-zinc-50">
                        <div className="text-xs text-zinc-400">Format</div>
                        <div className="text-zinc-900 font-medium">{info.general.format}</div>
                      </div>
                    )}
                    {info.general.duration != null && (
                      <div className="p-3 rounded-lg bg-zinc-50">
                        <div className="text-xs text-zinc-400">Duration</div>
                        <div className="text-zinc-900 font-medium">{formatDuration(info.general.duration)}</div>
                      </div>
                    )}
                    {info.general.size != null && (
                      <div className="p-3 rounded-lg bg-zinc-50">
                        <div className="text-xs text-zinc-400">File Size</div>
                        <div className="text-zinc-900 font-medium">{formatSize(info.general.size)}</div>
                      </div>
                    )}
                    {info.general.bitrate != null && (
                      <div className="p-3 rounded-lg bg-zinc-50">
                        <div className="text-xs text-zinc-400">Overall Bitrate</div>
                        <div className="text-zinc-900 font-medium">{Math.round(info.general.bitrate / 1000)} kbps</div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Video Streams */}
              {info.video_streams && info.video_streams.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-semibold text-violet-500 uppercase tracking-wider mb-3">
                    Video Stream{info.video_streams.length > 1 ? 's' : ''}
                  </h3>
                  {info.video_streams.map((stream, idx) => (
                    <div key={idx} className="grid grid-cols-2 gap-3 mb-3">
                      {stream.codec && (
                        <div className="p-3 rounded-lg bg-zinc-50">
                          <div className="text-xs text-zinc-400">Codec</div>
                          <div className="text-zinc-900 font-medium">{stream.codec}</div>
                        </div>
                      )}
                      {(stream.width && stream.height) && (
                        <div className="p-3 rounded-lg bg-zinc-50">
                          <div className="text-xs text-zinc-400">Resolution</div>
                          <div className="text-zinc-900 font-medium">{stream.width}x{stream.height}</div>
                        </div>
                      )}
                      {stream.fps != null && (
                        <div className="p-3 rounded-lg bg-zinc-50">
                          <div className="text-xs text-zinc-400">Frame Rate</div>
                          <div className="text-zinc-900 font-medium">{stream.fps} fps</div>
                        </div>
                      )}
                      {stream.bitrate != null && (
                        <div className="p-3 rounded-lg bg-zinc-50">
                          <div className="text-xs text-zinc-400">Bitrate</div>
                          <div className="text-zinc-900 font-medium">{Math.round(stream.bitrate / 1000)} kbps</div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Audio Streams */}
              {info.audio_streams && info.audio_streams.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-semibold text-violet-500 uppercase tracking-wider mb-3">
                    Audio Stream{info.audio_streams.length > 1 ? 's' : ''}
                  </h3>
                  {info.audio_streams.map((stream, idx) => (
                    <div key={idx} className="grid grid-cols-2 gap-3 mb-3">
                      {stream.codec && (
                        <div className="p-3 rounded-lg bg-zinc-50">
                          <div className="text-xs text-zinc-400">Codec</div>
                          <div className="text-zinc-900 font-medium">{stream.codec}</div>
                        </div>
                      )}
                      {stream.sample_rate != null && (
                        <div className="p-3 rounded-lg bg-zinc-50">
                          <div className="text-xs text-zinc-400">Sample Rate</div>
                          <div className="text-zinc-900 font-medium">{stream.sample_rate} Hz</div>
                        </div>
                      )}
                      {stream.channels != null && (
                        <div className="p-3 rounded-lg bg-zinc-50">
                          <div className="text-xs text-zinc-400">Channels</div>
                          <div className="text-zinc-900 font-medium">{stream.channels === 1 ? 'Mono' : stream.channels === 2 ? 'Stereo' : `${stream.channels} channels`}</div>
                        </div>
                      )}
                      {stream.bitrate != null && (
                        <div className="p-3 rounded-lg bg-zinc-50">
                          <div className="text-xs text-zinc-400">Bitrate</div>
                          <div className="text-zinc-900 font-medium">{Math.round(stream.bitrate / 1000)} kbps</div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Raw JSON */}
              <details className="mt-6">
                <summary className="cursor-pointer text-sm text-zinc-500 hover:text-zinc-600 transition-colors">
                  View Raw JSON
                </summary>
                <pre className="mt-3 p-4 rounded-lg bg-zinc-50 border border-zinc-200 text-xs text-zinc-600 overflow-x-auto max-h-96 overflow-y-auto">
                  {JSON.stringify(info, null, 2)}
                </pre>
              </details>
            </div>
          )}
        </div>

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to View Media File Info</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Upload any video, audio, or image file</li>
            <li>View detailed metadata including format, codecs, and technical specs</li>
            <li>Expand the raw JSON section for complete file information</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">What Information Is Shown?</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>General:</strong> File format, duration, file size, and overall bitrate</li>
            <li><strong>Video:</strong> Codec, resolution, frame rate, and video bitrate</li>
            <li><strong>Audio:</strong> Codec, sample rate, channels, and audio bitrate</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default MediaInfo;
