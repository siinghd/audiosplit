import { useState, useCallback } from 'react';
import { Upload, Check } from 'lucide-react';

const FileUpload = ({ accept, onFileSelect, label, sublabel, icon }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState(null);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      setFileName(file.name);
      onFileSelect(file);
    }
  }, [onFileSelect]);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFileName(file.name);
      onFileSelect(file);
    }
  };

  const inputId = `file-upload-${Math.random().toString(36).substr(2, 9)}`;

  return (
    <div
      className={`upload-zone p-8 text-center cursor-pointer ${
        isDragging ? 'border-zinc-400 bg-zinc-50' : ''
      } ${fileName ? 'upload-zone-selected' : ''}`}
      onClick={() => document.getElementById(inputId).click()}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        type="file"
        accept={accept}
        onChange={handleFileChange}
        className="hidden"
        id={inputId}
      />

      {fileName ? (
        <div>
          <div className="w-10 h-10 mx-auto mb-2 rounded-lg bg-zinc-100 flex items-center justify-center">
            <Check className="w-5 h-5 text-zinc-600" />
          </div>
          <p className="text-sm font-medium text-zinc-900">{fileName}</p>
          <p className="text-xs text-zinc-400 mt-1">Click to change</p>
        </div>
      ) : (
        <>
          <div className="w-10 h-10 mx-auto mb-2 rounded-lg bg-zinc-100 flex items-center justify-center">
            {icon || <Upload className="w-5 h-5 text-zinc-400" />}
          </div>
          <p className="text-sm text-zinc-500">{label || 'Drop file here or click to browse'}</p>
          {sublabel && <p className="text-xs text-zinc-400 mt-1">{sublabel}</p>}
          {isDragging && <p className="text-sm text-zinc-700 mt-2">Drop to upload</p>}
        </>
      )}
    </div>
  );
};

export default FileUpload;
