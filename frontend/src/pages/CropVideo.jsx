import { useState, useRef, useCallback, useEffect } from 'react';
import axios from 'axios';
import { Crop } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const CropVideo = () => {
  const [tempVideoId, setTempVideoId] = useState(null);
  const [videoInfo, setVideoInfo] = useState(null);
  const [cropBox, setCropBox] = useState({ x: 10, y: 10, width: 80, height: 80 });
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const cropContainerRef = useRef(null);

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
      setCropBox({ x: 10, y: 10, width: 80, height: 80 });
    } catch (err) {
      setError(err.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleCropMouseDown = (e, action) => {
    e.preventDefault();
    if (action === 'move') setIsDragging(true);
    else if (action === 'resize') setIsResizing(true);
    setDragStart({ x: e.clientX, y: e.clientY });
  };

  const handleCropMouseMove = useCallback((e) => {
    if (!isDragging && !isResizing) return;
    const container = cropContainerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const deltaXPercent = ((e.clientX - dragStart.x) / rect.width) * 100;
    const deltaYPercent = ((e.clientY - dragStart.y) / rect.height) * 100;

    if (isDragging) {
      setCropBox(prev => ({
        ...prev,
        x: Math.max(0, Math.min(prev.x + deltaXPercent, 100 - prev.width)),
        y: Math.max(0, Math.min(prev.y + deltaYPercent, 100 - prev.height))
      }));
    } else if (isResizing) {
      setCropBox(prev => ({
        ...prev,
        width: Math.max(10, Math.min(prev.width + deltaXPercent, 100 - prev.x)),
        height: Math.max(10, Math.min(prev.height + deltaYPercent, 100 - prev.y))
      }));
    }
    setDragStart({ x: e.clientX, y: e.clientY });
  }, [isDragging, isResizing, dragStart]);

  const handleCropMouseUp = useCallback(() => {
    setIsDragging(false);
    setIsResizing(false);
  }, []);

  useEffect(() => {
    if (isDragging || isResizing) {
      window.addEventListener('mousemove', handleCropMouseMove);
      window.addEventListener('mouseup', handleCropMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleCropMouseMove);
        window.removeEventListener('mouseup', handleCropMouseUp);
      };
    }
  }, [isDragging, isResizing, handleCropMouseMove, handleCropMouseUp]);

  const processCrop = async () => {
    if (!tempVideoId || !videoInfo) return;

    const actualX = Math.round((cropBox.x / 100) * videoInfo.width);
    const actualY = Math.round((cropBox.y / 100) * videoInfo.height);
    const actualWidth = Math.round((cropBox.width / 100) * videoInfo.width);
    const actualHeight = Math.round((cropBox.height / 100) * videoInfo.height);

    try {
      await axios.post(
        `${API_URL}/api/tools/process-temp/${tempVideoId}?tool_type=crop&x=${actualX}&y=${actualY}&width=${actualWidth}&height=${actualHeight}`
      );
      setTempVideoId(null);
      setVideoInfo(null);
    } catch (err) {
      setError(err.response?.data?.detail || 'Processing failed');
    }
  };

  const resetEditor = () => {
    setTempVideoId(null);
    setVideoInfo(null);
  };

  return (
    <>
      <SEO
        title="Crop Video Online Free - Resize Video Dimensions | MediaTools"
        description="Crop video online for free. Cut and resize video dimensions with visual selection. Remove unwanted parts from your videos. No signup required."
        keywords="crop video, resize video, cut video dimensions, video cropper, remove video borders, trim video edges"
      />

      <div className="max-w-3xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
            <Crop className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Crop Video</h1>
          <p className="text-zinc-500">Resize video with visual selection</p>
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

              {/* Crop Preview Container */}
              <div
                ref={cropContainerRef}
                className="relative mb-6 rounded-xl overflow-hidden"
                style={{ cursor: isDragging ? 'grabbing' : 'default' }}
              >
                <video
                  src={`${API_URL}/api/tools/temp-video/${tempVideoId}`}
                  className="w-full"
                  autoPlay
                  loop
                  muted
                />

                {/* Dark overlay outside crop area */}
                <div className="absolute inset-0 pointer-events-none">
                  <div className="absolute inset-0 bg-black/60" />
                  <div
                    className="absolute bg-transparent"
                    style={{
                      left: `${cropBox.x}%`,
                      top: `${cropBox.y}%`,
                      width: `${cropBox.width}%`,
                      height: `${cropBox.height}%`,
                      boxShadow: '0 0 0 9999px rgba(0,0,0,0.6)'
                    }}
                  />
                </div>

                {/* Crop Box */}
                <div
                  className="absolute border-2 border-purple-500 cursor-grab"
                  style={{
                    left: `${cropBox.x}%`,
                    top: `${cropBox.y}%`,
                    width: `${cropBox.width}%`,
                    height: `${cropBox.height}%`,
                  }}
                  onMouseDown={(e) => handleCropMouseDown(e, 'move')}
                >
                  {/* Grid lines */}
                  <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
                    {[...Array(9)].map((_, i) => (
                      <div key={i} className="border border-zinc-200" />
                    ))}
                  </div>

                  {/* Resize handle */}
                  <div
                    className="absolute bottom-0 right-0 w-6 h-6 bg-purple-500 cursor-se-resize rounded-tl"
                    onMouseDown={(e) => { e.stopPropagation(); handleCropMouseDown(e, 'resize'); }}
                  />
                </div>
              </div>

              {/* Crop Info */}
              <div className="text-sm text-zinc-500 mb-4 text-center">
                Selection: {Math.round((cropBox.width / 100) * videoInfo.width)} x {Math.round((cropBox.height / 100) * videoInfo.height)} px
                (Original: {videoInfo.width} x {videoInfo.height})
              </div>

              <button onClick={processCrop} className="w-full gradient-btn py-3 px-6">
                Crop Video
              </button>
            </>
          )}
        </div>

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Crop Video Online</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Upload your video file</li>
            <li>Drag the crop box to select the area you want to keep</li>
            <li>Resize using the handle in the corner</li>
            <li>Click "Crop Video" to process</li>
            <li>Download your cropped video</li>
          </ol>
        </div>
      </div>
    </>
  );
};

export default CropVideo;
