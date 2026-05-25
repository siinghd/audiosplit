import { useState, useRef } from 'react';
import axios from 'axios';
import { FileText, Upload, X, Plus } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';

const API_URL = import.meta.env.VITE_API_URL || '';

const ImageToPdf = () => {
  const [files, setFiles] = useState([]);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  const handleFilesSelected = (e) => {
    const selected = Array.from(e.target.files);
    if (selected.length > 0) {
      setFiles((prev) => [...prev, ...selected]);
    }
    e.target.value = '';
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleConvert = async () => {
    if (files.length === 0) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    files.forEach((file) => {
      formData.append('files', file);
    });

    try {
      await axios.post(`${API_URL}/api/tools/image-to-pdf`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setFiles([]);
    } catch (err) {
      setError(err.response?.data?.detail || 'Conversion failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <SEO
        title="Convert Images to PDF Online Free - Combine Multiple Images | MediaTools"
        description="Convert images to PDF online for free. Combine multiple images into a single PDF document. Supports PNG, JPG, WebP, BMP, TIFF. No signup required."
        keywords="image to pdf, convert image to pdf, jpg to pdf, png to pdf, combine images pdf, multiple images to pdf, photo to pdf"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center shadow-lg">
            <FileText className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Images to PDF</h1>
          <p className="text-zinc-500">Combine multiple images into a single PDF</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFilesSelected}
            className="hidden"
          />

          {/* File list */}
          {files.length > 0 && (
            <div className="mb-6 space-y-2">
              <label className="block text-sm text-zinc-600 mb-2">
                Images to convert ({files.length} {files.length === 1 ? 'file' : 'files'})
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
              Add Images
            </button>

            <button
              onClick={handleConvert}
              disabled={files.length === 0 || uploading}
              className="flex-1 glass-btn px-6 py-3 text-zinc-900 font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              <Upload className="w-5 h-5" />
              {uploading ? 'Converting...' : 'Convert to PDF'}
            </button>
          </div>

          {files.length === 0 && (
            <p className="text-xs text-zinc-400 mt-3 text-center">
              PNG, JPG, WebP, BMP, TIFF
            </p>
          )}
        </div>

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How to Convert Images to PDF</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Click &quot;Add Images&quot; to select one or more image files</li>
            <li>Add images in the order you want them to appear in the PDF</li>
            <li>Remove any unwanted images by clicking the X button</li>
            <li>Click &quot;Convert to PDF&quot; to generate your document</li>
            <li>Download the combined PDF file</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Tips for Best Results</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>Page order:</strong> Images are added to the PDF in the order listed</li>
            <li><strong>Supported formats:</strong> PNG, JPG, WebP, BMP, and TIFF images</li>
            <li><strong>Quality:</strong> Images are embedded at full resolution in the PDF</li>
            <li><strong>Multiple pages:</strong> Each image becomes one page in the PDF</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default ImageToPdf;
