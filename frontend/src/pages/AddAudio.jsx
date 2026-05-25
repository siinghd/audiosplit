import { useState, useRef } from 'react';
import axios from 'axios';
import { Volume2, Upload } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';

const API_URL = import.meta.env.VITE_API_URL || '';

const AddAudio = () => {
  const [videoFile, setVideoFile] = useState(null);
  const [audioFile, setAudioFile] = useState(null);
  const [replace, setReplace] = useState(true);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  const videoInputRef = useRef(null);
  const audioInputRef = useRef(null);

  const handleSubmit = async () => {
    if (!videoFile || !audioFile) {
      setError('Please select both video and audio files');
      return;
    }

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('video', videoFile);
    formData.append('audio', audioFile);

    try {
      await axios.post(`${API_URL}/api/tools/add-audio?replace=${replace}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setVideoFile(null);
      setAudioFile(null);
    } catch (err) {
      setError(err.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <SEO
        title="Add Audio to Video Online Free - Replace Soundtrack | MediaTools"
        description="Add audio to video online for free. Replace or mix audio tracks. No signup required."
        keywords="add audio to video, replace audio, change soundtrack, video audio, mix audio"
      />

      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-500 flex items-center justify-center">
            <Volume2 className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Add Audio to Video</h1>
          <p className="text-zinc-500">Replace or mix audio in your videos</p>
        </div>

        <TaskQueue />

        <div className="glass-card p-8">
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Video File</label>
            <input
              ref={videoInputRef}
              type="file"
              accept="video/*"
              onChange={(e) => setVideoFile(e.target.files[0])}
              className="hidden"
            />
            <button
              onClick={() => videoInputRef.current?.click()}
              className={`w-full p-4 rounded-lg border-2 border-dashed transition-all ${
                videoFile
                  ? 'border-green-500 bg-green-50'
                  : 'border-zinc-200 bg-zinc-50 hover:border-purple-500'
              }`}
            >
              <Upload className="w-6 h-6 mx-auto mb-2 text-zinc-500" />
              <p className="text-sm text-zinc-600">
                {videoFile ? videoFile.name : 'Click to select video'}
              </p>
            </button>
          </div>

          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Audio File</label>
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              onChange={(e) => setAudioFile(e.target.files[0])}
              className="hidden"
            />
            <button
              onClick={() => audioInputRef.current?.click()}
              className={`w-full p-4 rounded-lg border-2 border-dashed transition-all ${
                audioFile
                  ? 'border-green-500 bg-green-50'
                  : 'border-zinc-200 bg-zinc-50 hover:border-purple-500'
              }`}
            >
              <Upload className="w-6 h-6 mx-auto mb-2 text-zinc-500" />
              <p className="text-sm text-zinc-600">
                {audioFile ? audioFile.name : 'Click to select audio'}
              </p>
            </button>
          </div>

          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Audio Mode</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setReplace(true)}
                className={`p-4 rounded-lg text-center transition-all ${
                  replace
                    ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                    : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                }`}
              >
                <div className="text-lg font-bold">Replace</div>
                <div className="text-xs opacity-70">Remove original audio</div>
              </button>
              <button
                onClick={() => setReplace(false)}
                className={`p-4 rounded-lg text-center transition-all ${
                  !replace
                    ? 'bg-violet-50 border border-purple-500 text-zinc-900'
                    : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                }`}
              >
                <div className="text-lg font-bold">Mix</div>
                <div className="text-xs opacity-70">Combine both audio tracks</div>
              </button>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
              {error}
            </div>
          )}

          <button
            onClick={handleSubmit}
            disabled={!videoFile || !audioFile || uploading}
            className="w-full glass-btn px-6 py-3 text-zinc-900 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {uploading ? 'Processing...' : 'Add Audio to Video'}
          </button>
        </div>

        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How It Works</h2>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Select your video file</li>
            <li>Select the audio file to add</li>
            <li>Choose to replace or mix audio</li>
            <li>Download your video with new audio</li>
          </ol>
        </div>
      </div>
    </>
  );
};

export default AddAudio;
