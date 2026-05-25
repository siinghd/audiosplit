import { useState } from 'react';
import { Crop } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import FileUpload from '../components/FileUpload';
import { useApi } from '../hooks/useApi';

const CropImage = () => {
  const [x, setX] = useState(0);
  const [y, setY] = useState(0);
  const [width, setWidth] = useState(200);
  const [height, setHeight] = useState(200);
  const { upload, uploading, error } = useApi();

  const handleFileSelect = async (file) => {
    if (!file) return;

    const formData = new FormData();
    formData.append('image', file);

    await upload('/api/tools/crop-image', formData, {
      x,
      y,
      width,
      height,
    });
  };

  return (
    <ToolPage
      title="Crop Image"
      description="Crop your image to exact pixel dimensions"
      seoTitle="Crop Image Online Free | MediaTools"
      seoDescription="Crop images online for free. Specify exact pixel coordinates and dimensions to crop any image. Supports JPEG, PNG, WebP, and more. No signup required."
      seoKeywords="crop image, image cropper, crop photo online, trim image, cut image, resize crop, pixel crop, image editing"
      icon={Crop}
      iconColor="from-cyan-500 to-teal-500"
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Crop an Image</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Set the X and Y coordinates for the top-left corner of the crop area</li>
            <li>Set the width and height of the crop area in pixels</li>
            <li>Upload your image file</li>
            <li>Download your cropped image</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Crop Settings Explained</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>X:</strong> Horizontal offset from the left edge (in pixels)</li>
            <li><strong>Y:</strong> Vertical offset from the top edge (in pixels)</li>
            <li><strong>Width:</strong> Width of the cropped area (in pixels)</li>
            <li><strong>Height:</strong> Height of the cropped area (in pixels)</li>
          </ul>
        </>
      }
    >
      <div className="mb-6">
        <label className="block text-sm text-zinc-600 mb-3">Crop Position</label>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">X (left offset)</label>
            <input
              type="number"
              min="0"
              value={x}
              onChange={(e) => setX(parseInt(e.target.value) || 0)}
              className="w-full px-4 py-2 rounded-lg bg-white border border-zinc-200 text-zinc-900 focus:outline-none focus:border-purple-500"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Y (top offset)</label>
            <input
              type="number"
              min="0"
              value={y}
              onChange={(e) => setY(parseInt(e.target.value) || 0)}
              className="w-full px-4 py-2 rounded-lg bg-white border border-zinc-200 text-zinc-900 focus:outline-none focus:border-purple-500"
            />
          </div>
        </div>
      </div>

      <div className="mb-6">
        <label className="block text-sm text-zinc-600 mb-3">Crop Size</label>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Width (px)</label>
            <input
              type="number"
              min="1"
              value={width}
              onChange={(e) => setWidth(parseInt(e.target.value) || 1)}
              className="w-full px-4 py-2 rounded-lg bg-white border border-zinc-200 text-zinc-900 focus:outline-none focus:border-purple-500"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Height (px)</label>
            <input
              type="number"
              min="1"
              value={height}
              onChange={(e) => setHeight(parseInt(e.target.value) || 1)}
              className="w-full px-4 py-2 rounded-lg bg-white border border-zinc-200 text-zinc-900 focus:outline-none focus:border-purple-500"
            />
          </div>
        </div>
      </div>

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

export default CropImage;
