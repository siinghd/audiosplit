import { useState } from 'react';
import axios from 'axios';
import { Stamp } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const positionOptions = [
  { value: 'center', label: 'Center' },
  { value: 'top-left', label: 'Top Left' },
  { value: 'top-right', label: 'Top Right' },
  { value: 'bottom-left', label: 'Bottom Left' },
  { value: 'bottom-right', label: 'Bottom Right' },
];

const ImageWatermark = () => {
  const [text, setText] = useState('Sample');
  const [position, setPosition] = useState('center');
  const [opacity, setOpacity] = useState(0.5);
  const [fontsize, setFontsize] = useState(36);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileSelect = async (file) => {
    if (!file) return;

    if (!text.trim()) {
      setError('Please enter watermark text');
      return;
    }

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      await axios.post(
        `${API_URL}/api/tools/image-watermark?text=${encodeURIComponent(text)}&position=${position}&opacity=${opacity}&fontsize=${fontsize}`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );
    } catch (err) {
      setError(err.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <SEO
        title="Add Watermark to Image Online Free | MediaTools"
        description="Add text watermarks to images online for free. Customize text, position, opacity, and font size. Supports PNG, JPG, WebP, BMP, TIFF. No signup required."
        keywords="image watermark, add watermark to image, photo watermark, text watermark, watermark tool, protect images, brand images"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg">
            <Stamp className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Image Watermark</h1>
          <p className="text-zinc-500">Add a text watermark to your images</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          {/* Watermark Text */}
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-2">Watermark Text</label>
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Enter your watermark text..."
              className="w-full px-4 py-3 rounded-lg bg-white border border-zinc-200 text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-purple-500"
            />
          </div>

          {/* Position Selection */}
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Position</label>
            <div className="grid grid-cols-3 gap-2">
              {positionOptions.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setPosition(opt.value)}
                  className={`p-3 rounded-lg text-center transition-all text-sm ${
                    position === opt.value
                      ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                      : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Opacity Slider */}
          <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-zinc-600">Opacity</label>
              <span className="text-sm text-violet-500 font-medium">{opacity.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="1.0"
              step="0.1"
              value={opacity}
              onChange={(e) => setOpacity(parseFloat(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-zinc-400 mt-1">
              <span>0.1 (Subtle)</span>
              <span>1.0 (Solid)</span>
            </div>
          </div>

          {/* Font Size Slider */}
          <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-zinc-600">Font Size</label>
              <span className="text-sm text-violet-500 font-medium">{fontsize}px</span>
            </div>
            <input
              type="range"
              min="12"
              max="72"
              step="1"
              value={fontsize}
              onChange={(e) => setFontsize(parseInt(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-zinc-400 mt-1">
              <span>12px (Small)</span>
              <span>72px (Large)</span>
            </div>
          </div>

          {/* Preview Summary */}
          <div className="mb-6 p-3 rounded-lg bg-zinc-50 flex flex-wrap justify-center gap-6 text-sm">
            <div>
              <span className="text-zinc-500">Text: </span>
              <span className="text-violet-500">{text || '(empty)'}</span>
            </div>
            <div>
              <span className="text-zinc-500">Position: </span>
              <span className="text-violet-500">{position}</span>
            </div>
            <div>
              <span className="text-zinc-500">Opacity: </span>
              <span className="text-violet-500">{opacity.toFixed(1)}</span>
            </div>
            <div>
              <span className="text-zinc-500">Size: </span>
              <span className="text-violet-500">{fontsize}px</span>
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
            label={uploading ? 'Processing...' : 'Drop file here or click to browse'}
            sublabel="PNG, JPG, WebP, BMP, TIFF"
          />
        </div>

        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Add Image Watermark</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Enter your watermark text</li>
            <li>Choose position, opacity, and font size</li>
            <li>Upload your image file</li>
            <li>Download your watermarked image</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Common Uses</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>Protect photos from unauthorized use</li>
            <li>Brand images with your company name</li>
            <li>Add copyright notices to artwork</li>
            <li>Mark draft or proof images</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default ImageWatermark;
