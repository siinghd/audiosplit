import { useState } from 'react';
import axios from 'axios';
import { RotateCcw } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const presetAngles = [
  { value: 90, label: '90°', icon: '↻', desc: 'Clockwise' },
  { value: 180, label: '180°', icon: '↕', desc: 'Flip' },
  { value: 270, label: '270°', icon: '↺', desc: 'Counter-clockwise' },
];

const ImageRotate = () => {
  const [angle, setAngle] = useState(90);
  const [customAngle, setCustomAngle] = useState('');
  const [useCustom, setUseCustom] = useState(false);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const effectiveAngle = useCustom ? (parseInt(customAngle) || 0) : angle;

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      await axios.post(`${API_URL}/api/tools/image-rotate?angle=${effectiveAngle}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    } catch (err) {
      setError(err.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <SEO
        title="Rotate Image Online Free - 90, 180, 270 or Custom Degrees | MediaTools"
        description="Rotate images online for free. Turn images 90, 180, 270 degrees or any custom angle. Fix orientation issues instantly. No signup required."
        keywords="rotate image, turn image, rotate photo, rotate image 90 degrees, rotate image online, fix image orientation, image rotation tool"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg">
            <RotateCcw className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Rotate Image</h1>
          <p className="text-zinc-500">Rotate your image by any angle</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {/* Preset Angles */}
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Rotation Angle</label>
            <div className="grid grid-cols-3 gap-3">
              {presetAngles.map((preset) => (
                <button
                  key={preset.value}
                  onClick={() => {
                    setAngle(preset.value);
                    setUseCustom(false);
                  }}
                  className={`p-4 rounded-lg text-center transition-all ${
                    !useCustom && angle === preset.value
                      ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                      : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  <div className="text-3xl mb-2">{preset.icon}</div>
                  <div className="text-sm font-medium">{preset.label}</div>
                  <div className="text-xs opacity-70">{preset.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Angle */}
          <div className="mb-6">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setUseCustom(true)}
                className={`px-4 py-2 rounded-lg text-sm transition-all ${
                  useCustom
                    ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                    : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                }`}
              >
                Custom Angle
              </button>
              {useCustom && (
                <div className="flex items-center gap-2 flex-1">
                  <input
                    type="number"
                    min="-360"
                    max="360"
                    value={customAngle}
                    onChange={(e) => setCustomAngle(e.target.value)}
                    placeholder="Enter degrees"
                    className="flex-1 px-4 py-2 rounded-lg bg-zinc-50 border border-zinc-200 text-zinc-900 text-sm focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500"
                  />
                  <span className="text-sm text-zinc-400">degrees</span>
                </div>
              )}
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
              {error}
            </div>
          )}

          <FileUpload
            accept="image/*"
            onFileSelect={handleFileSelect}
            label={uploading ? 'Processing...' : 'Drop image here or click to browse'}
            sublabel="PNG, JPG, WebP, BMP, TIFF"
          />
        </div>

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Rotate an Image Online</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Select a preset angle (90, 180, 270) or enter a custom angle</li>
            <li>Upload your image file</li>
            <li>Wait for processing to complete</li>
            <li>Download your rotated image</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Common Uses</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>Fix photos taken in the wrong orientation</li>
            <li>Rotate scanned documents to the correct angle</li>
            <li>Adjust images for specific layout requirements</li>
            <li>Straighten slightly tilted photos with a custom angle</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default ImageRotate;
