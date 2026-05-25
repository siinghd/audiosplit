import { useState } from 'react';
import { Grid3x3 } from 'lucide-react';
import ToolPage from '../components/ToolPage';
import FileUpload from '../components/FileUpload';
import { useApi } from '../hooks/useApi';

const ContactSheet = () => {
  const [columns, setColumns] = useState(4);
  const [rows, setRows] = useState(4);
  const { upload, uploading, error } = useApi();

  const handleFileSelect = async (file) => {
    if (!file) return;

    const formData = new FormData();
    formData.append('video', file);

    await upload('/api/tools/contact-sheet', formData, { columns, rows });
  };

  return (
    <ToolPage
      title="Create Contact Sheet"
      description="Generate a visual overview collage from your video"
      seoTitle="Create Contact Sheet Online Free | MediaTools"
      seoDescription="Create a video contact sheet online for free. Generate a visual overview collage with customizable grid layout. No signup required."
      seoKeywords="contact sheet, video collage, video overview, thumbnail grid, video summary, scene overview"
      icon={Grid3x3}
      iconColor="from-teal-500 to-cyan-500"
      seoContent={
        <>
          <h2 className="text-xl font-bold text-zinc-900 mb-4">What is a Contact Sheet?</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>A contact sheet is a single image showing multiple frames from your video in a grid layout</li>
            <li>Great for quickly previewing video content at a glance</li>
            <li>Commonly used in film production, video editing, and archiving</li>
            <li>Frames are extracted at evenly spaced intervals throughout the video</li>
          </ul>
        </>
      }
    >
      <div className="mb-6">
        <label className="block text-sm text-zinc-600 mb-3">Columns</label>
        <div className="flex items-center gap-4">
          <input
            type="number"
            min="2"
            max="6"
            value={columns}
            onChange={(e) => setColumns(Math.min(6, Math.max(2, parseInt(e.target.value) || 2)))}
            className="flex-1 px-4 py-2 rounded-lg bg-white border border-zinc-200 text-zinc-900 focus:outline-none focus:border-purple-500"
          />
          <span className="text-zinc-500 text-sm min-w-[80px]">{columns} columns</span>
        </div>
      </div>

      <div className="mb-6">
        <label className="block text-sm text-zinc-600 mb-3">Rows</label>
        <div className="flex items-center gap-4">
          <input
            type="number"
            min="2"
            max="8"
            value={rows}
            onChange={(e) => setRows(Math.min(8, Math.max(2, parseInt(e.target.value) || 2)))}
            className="flex-1 px-4 py-2 rounded-lg bg-white border border-zinc-200 text-zinc-900 focus:outline-none focus:border-purple-500"
          />
          <span className="text-zinc-500 text-sm min-w-[80px]">{rows} rows</span>
        </div>
      </div>

      <div className="mb-6 p-3 rounded-lg bg-zinc-50 border border-zinc-200">
        <p className="text-sm text-zinc-500">
          Grid size: <span className="text-zinc-900 font-medium">{columns} x {rows}</span> = <span className="text-zinc-900 font-medium">{columns * rows} frames</span>
        </p>
      </div>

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
    </ToolPage>
  );
};

export default ContactSheet;
