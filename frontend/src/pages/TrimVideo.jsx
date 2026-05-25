import { useState, useRef } from 'react';
import axios from 'axios';
import { Scissors } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const TrimVideo = () => {
  const [tempVideoId, setTempVideoId] = useState(null);
  const [videoInfo, setVideoInfo] = useState(null);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(10);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const videoRef = useRef(null);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', file);

    try {
      const response = await axios.post(`${API_URL}/api/tools/upload-temp`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setTempVideoId(response.data.temp_id);
      setVideoInfo(response.data);
      setTrimEnd(response.data.duration);
    } catch (err) {
      setError(err.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const processTrim = async () => {
    if (!tempVideoId) return;

    try {
      await axios.post(
        `${API_URL}/api/tools/process-temp/${tempVideoId}?tool_type=trim&start_time=${trimStart}&end_time=${trimEnd}`
      );
      // Reset for new upload
      setTempVideoId(null);
      setVideoInfo(null);
    } catch (err) {
      setError(err.response?.data?.detail || 'Processing failed');
    }
  };

  const resetEditor = () => {
    setTempVideoId(null);
    setVideoInfo(null);
    setTrimStart(0);
    setTrimEnd(10);
  };

  return (
    <>
      <SEO
        title="Trim Video Online Free - Cut Video Clips | MediaTools"
        description="Trim video online for free. Cut and clip videos with visual timeline. Lossless trimming, no quality loss. No signup required."
        keywords="trim video, cut video, video trimmer, video cutter, clip video, shorten video, online video editor"
      />

      <div className="max-w-3xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
            <Scissors className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Trim Video</h1>
          <p className="text-zinc-500">Cut video clips with visual timeline</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {!tempVideoId ? (
            <>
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
            </>
          ) : (
            <>
              <div className="mb-4 flex justify-between items-center">
                <button onClick={resetEditor} className="glass-btn px-4 py-2 text-sm">
                  ← Back
                </button>
                <span className="text-zinc-500 text-sm">{videoInfo?.filename}</span>
              </div>

              {/* Video Preview */}
              <video
                ref={videoRef}
                src={`${API_URL}/api/tools/temp-video/${tempVideoId}`}
                className="w-full rounded-xl mb-6"
                controls
              />

              {/* Timeline */}
              <div className="mb-6">
                <div className="flex justify-between text-sm text-zinc-500 mb-4">
                  <span>Start: {formatTime(trimStart)}</span>
                  <span>Duration: {formatTime(trimEnd - trimStart)}</span>
                  <span>End: {formatTime(trimEnd)}</span>
                </div>

                {/* Visual Timeline Bar */}
                <div className="relative h-8 bg-zinc-50 rounded-lg mb-4">
                  <div
                    className="absolute h-full bg-gradient-to-r from-purple-500/40 to-cyan-500/40 rounded"
                    style={{
                      left: `${(trimStart / videoInfo.duration) * 100}%`,
                      width: `${((trimEnd - trimStart) / videoInfo.duration) * 100}%`
                    }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-1 bg-purple-500 rounded"
                    style={{ left: `${(trimStart / videoInfo.duration) * 100}%` }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-1 bg-cyan-500 rounded"
                    style={{ left: `${(trimEnd / videoInfo.duration) * 100}%` }}
                  />
                </div>

                {/* Start Time Slider */}
                <div className="mb-4">
                  <label className="block text-xs text-violet-500 mb-1">Start Time</label>
                  <input
                    type="range"
                    min="0"
                    max={videoInfo.duration}
                    step="0.1"
                    value={trimStart}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (val < trimEnd - 0.5) {
                        setTrimStart(val);
                        if (videoRef.current) videoRef.current.currentTime = val;
                      }
                    }}
                    className="w-full"
                  />
                </div>

                {/* End Time Slider */}
                <div className="mb-4">
                  <label className="block text-xs text-blue-600 mb-1">End Time</label>
                  <input
                    type="range"
                    min="0"
                    max={videoInfo.duration}
                    step="0.1"
                    value={trimEnd}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (val > trimStart + 0.5) {
                        setTrimEnd(val);
                        if (videoRef.current) videoRef.current.currentTime = val;
                      }
                    }}
                    className="w-full"
                  />
                </div>

                {/* Quick buttons */}
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => { if(videoRef.current) videoRef.current.currentTime = trimStart; }} className="glass-btn px-3 py-1.5 text-xs">Preview Start</button>
                  <button onClick={() => { if(videoRef.current) videoRef.current.currentTime = trimEnd - 1; }} className="glass-btn px-3 py-1.5 text-xs">Preview End</button>
                  <button onClick={() => { if(videoRef.current) setTrimStart(videoRef.current.currentTime); }} className="glass-btn px-3 py-1.5 text-xs flex items-center gap-1"><span className="w-2 h-2 bg-purple-500 rounded-full"></span>Set Start Here</button>
                  <button onClick={() => { if(videoRef.current) setTrimEnd(videoRef.current.currentTime); }} className="glass-btn px-3 py-1.5 text-xs flex items-center gap-1"><span className="w-2 h-2 bg-cyan-500 rounded-full"></span>Set End Here</button>
                </div>
              </div>

              <button onClick={processTrim} className="w-full gradient-btn py-3 px-6">
                Trim Video (Lossless)
              </button>
            </>
          )}
        </div>

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Trim Video Online</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Upload your video file</li>
            <li>Use the sliders to set start and end points</li>
            <li>Preview your selection using the video player</li>
            <li>Click "Trim Video" to process</li>
            <li>Download your trimmed video</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Lossless Trimming</h2>
          <p className="text-zinc-500">
            Our video trimmer uses lossless cutting technology (stream copy) which means your video
            quality is preserved exactly as the original. No re-encoding, no quality loss.
          </p>
        </div>
      </div>
    </>
  );
};

export default TrimVideo;
