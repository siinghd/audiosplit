import { useState } from 'react';
import { ImagePlus } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import FileUpload from '../components/FileUpload';
import { useApi } from '../hooks/useApi';

const formats = [
  { value: 'png', label: 'PNG', desc: 'Lossless, transparent' },
  { value: 'jpg', label: 'JPG', desc: 'Smallest size' },
  { value: 'webp', label: 'WebP', desc: 'Modern web format' },
  { value: 'gif', label: 'GIF', desc: 'Animation support' },
  { value: 'bmp', label: 'BMP', desc: 'Uncompressed' },
  { value: 'tiff', label: 'TIFF', desc: 'Print quality' },
];

const ConvertImage = () => {
  const [format, setFormat] = useState('png');
  const [quality, setQuality] = useState(90);
  const { upload, uploading, error } = useApi();

  const showQuality = format === 'jpg' || format === 'webp';

  const handleFileSelect = async (file) => {
    if (!file) return;

    const formData = new FormData();
    formData.append('image', file);

    await upload('/api/tools/convert-image', formData, {
      format,
      quality,
    });
  };

  return (
    <ToolPage
      title="Convert Image Format"
      description="Convert images between PNG, JPG, WebP, GIF, BMP, and TIFF"
      seoTitle="Convert Image Format Online Free - PNG, JPG, WebP | MediaTools"
      seoDescription="Convert image format online for free. Convert between PNG, JPG, WebP, GIF, BMP, and TIFF with adjustable quality. No signup required."
      seoKeywords="convert image, image converter, png to jpg, jpg to png, webp converter, image format converter, convert photo format, bmp to png, tiff converter"
      icon={ImagePlus}
      iconColor="from-green-500 to-lime-500"
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Convert Image Format</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Select your desired output format</li>
            <li>Adjust quality if converting to JPG or WebP</li>
            <li>Upload your image file</li>
            <li>Download your converted image</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Format Guide</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>PNG:</strong> Lossless compression with transparency support, ideal for graphics and screenshots</li>
            <li><strong>JPG:</strong> Lossy compression for photographs, smallest file size</li>
            <li><strong>WebP:</strong> Modern format with excellent compression and transparency, best for web</li>
            <li><strong>GIF:</strong> Supports animation, limited to 256 colors</li>
            <li><strong>BMP:</strong> Uncompressed bitmap, large file size, universal compatibility</li>
            <li><strong>TIFF:</strong> High quality format preferred for print and archiving</li>
          </ul>
        </>
      }
    >
      {/* Format Selection */}
      <div className="mb-6">
        <label className="block text-sm text-zinc-600 mb-3">Output Format</label>
        <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
          {formats.map((f) => (
            <button
              key={f.value}
              onClick={() => setFormat(f.value)}
              className={`p-3 rounded-lg text-center transition-all ${
                format === f.value
                  ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                  : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
              }`}
            >
              <div className="text-sm font-bold uppercase">{f.value}</div>
              <div className="text-xs opacity-70">{f.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Quality Slider - only for JPG and WebP */}
      {showQuality && (
        <div className="mb-6">
          <div className="flex justify-between items-center mb-2">
            <label className="text-sm text-zinc-600">Quality</label>
            <span className="text-sm text-violet-500 font-medium">{quality}%</span>
          </div>
          <input
            type="range"
            min="1"
            max="100"
            value={quality}
            onChange={(e) => setQuality(parseInt(e.target.value))}
            className="w-full"
          />
          <div className="flex justify-between text-xs text-zinc-400 mt-1">
            <span>Smallest (1%)</span>
            <span>Best (100%)</span>
          </div>
        </div>
      )}

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-500/30 text-red-600 text-sm">
          {error}
        </div>
      )}

      <FileUpload
        accept="image/*"
        onFileSelect={handleFileSelect}
        label={uploading ? 'Uploading...' : 'Drop image here or click to browse'}
        sublabel="Supports JPEG, PNG, WebP, GIF, BMP, TIFF"
      />
    </ToolPage>
  );
};

export default ConvertImage;
