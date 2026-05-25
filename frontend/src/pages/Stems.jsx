import { useState, useEffect } from 'react';
import axios from 'axios';
import { AudioLines, Download, Music, Drum, Guitar, Piano, Mic } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import FileUpload from '../components/FileUpload';

const API_URL = import.meta.env.VITE_API_URL || '';

const stemOptions = [
  { value: '2', label: '2 Stems', desc: 'Vocals + Instrumental' },
  { value: '4', label: '4 Stems', desc: 'Vocals, Drums, Bass, Other' },
  { value: '5', label: '5 Stems', desc: '+ Piano separation' },
];

const Stems = () => {
  const [stems, setStems] = useState('2');
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [stemTasks, setStemTasks] = useState({});

  // Poll for stem tasks
  useEffect(() => {
    const fetchStemTasks = async () => {
      try {
        const response = await axios.get(`${API_URL}/api/stem-tasks`);
        setStemTasks(response.data);
      } catch (err) {
        console.error('Failed to fetch stem tasks:', err);
      }
    };

    fetchStemTasks();
    const interval = setInterval(fetchStemTasks, 2000);
    return () => clearInterval(interval);
  }, []);

  const handleFileSelect = async (file) => {
    if (!file) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('audio', file);

    try {
      await axios.post(`${API_URL}/api/split?stems=${stems}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    } catch (err) {
      setError(err.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const formatBytes = (bytes) => {
    if (!bytes || bytes === 0) return '';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const stemIcons = {
    vocals: Mic,
    drums: Drum,
    bass: Guitar,
    other: Music,
    piano: Piano,
    instrumental: AudioLines,
    no_vocals: AudioLines,
  };

  const taskList = Object.entries(stemTasks);

  return (
    <>
      <SEO
        title="Split Audio into Stems Online Free - Vocals, Drums, Bass | MediaTools"
        description="Split audio into stems online for free. Separate vocals, drums, bass, and instruments using AI. Perfect for remixing and karaoke. No signup required."
        keywords="stem separation, split audio, remove vocals, isolate vocals, separate drums, separate bass, demucs, audio splitter, karaoke maker"
      />

      <div className="max-w-3xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
            <AudioLines className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-zinc-900 mb-2">Split Audio Stems</h1>
          <p className="text-zinc-500">Separate vocals, drums, bass, and more using AI</p>
        </div>

        <TaskQueue />

        {/* Stem Tasks Queue */}
        {taskList.length > 0 && (
          <div className="mb-8">
            <h3 className="text-lg font-semibold text-zinc-900 mb-4">Stem Separation Tasks</h3>
            <div className="space-y-4">
              {taskList.map(([taskId, task]) => (
                <div key={taskId} className="glass-card p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-medium text-zinc-900">Audio Stem Separation</span>
                    <span className={`text-xs px-2 py-1 rounded ${
                      task.status === 'completed' ? 'bg-green-50 text-green-600' :
                      task.status === 'failed' ? 'bg-red-50 text-red-600' :
                      'bg-amber-50 text-amber-600'
                    }`}>
                      {task.status}
                    </span>
                  </div>

                  {task.status === 'processing' && (
                    <div className="mb-3">
                      <div className="progress-track h-2">
                        <div className="progress-fill" style={{ width: `${task.progress}%` }} />
                      </div>
                      <p className="text-xs text-zinc-500 mt-1">{task.progress}% complete</p>
                    </div>
                  )}

                  {task.status === 'completed' && task.files && (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {Object.entries(task.files).map(([fileType, filePath]) => {
                        const IconComponent = stemIcons[fileType] || Music;
                        const displayName = fileType.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
                        return (
                          <a
                            key={fileType}
                            href={`${API_URL}/api/download/${taskId}/${fileType}`}
                            className="glass-btn px-3 py-2 text-xs flex items-center gap-2 justify-center hover:bg-violet-50"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <IconComponent className="w-4 h-4" />
                            <span className="truncate">{displayName}</span>
                            <Download className="w-3 h-3 flex-shrink-0" />
                          </a>
                        );
                      })}
                    </div>
                  )}

                  {task.status === 'failed' && (
                    <p className="text-xs text-red-500">{task.error}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="glass-card p-8">
          {/* Stem Selection */}
          <div className="mb-6">
            <label className="block text-sm text-zinc-600 mb-3">Number of Stems</label>
            <div className="grid grid-cols-3 gap-3">
              {stemOptions.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setStems(opt.value)}
                  className={`p-4 rounded-lg text-center transition-all ${
                    stems === opt.value
                      ? 'bg-violet-50 border border-violet-400 text-zinc-900'
                      : 'bg-zinc-50 border border-zinc-200 text-zinc-500 hover:bg-zinc-100'
                  }`}
                >
                  <div className="text-xl font-bold mb-1">{opt.label}</div>
                  <div className="text-xs opacity-70">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
              {error}
            </div>
          )}

          <FileUpload
            accept="audio/*,video/*"
            onFileSelect={handleFileSelect}
            label={uploading ? 'Uploading...' : 'Drop audio/video here or click to browse'}
            sublabel="Supports MP3, WAV, FLAC, MP4, and more"
          />
        </div>

        {/* SEO Content */}
        <div className="mt-12 glass-card p-8">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">How Audio Stem Separation Works</h2>
          <p className="text-zinc-500 mb-4">
            Our AI-powered stem separation uses Demucs, a state-of-the-art neural network model
            developed by Facebook Research. It analyzes your audio and separates it into individual
            components with high accuracy.
          </p>
          <ol className="list-decimal list-inside space-y-2 text-zinc-500">
            <li>Choose the number of stems you want</li>
            <li>Upload your audio or video file</li>
            <li>Our AI processes and separates the tracks</li>
            <li>Download each stem individually</li>
          </ol>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Stem Options Explained</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li><strong>2 Stems:</strong> Separates vocals from instrumental - perfect for karaoke</li>
            <li><strong>4 Stems:</strong> Vocals, Drums, Bass, Other instruments</li>
            <li><strong>5 Stems:</strong> Adds piano separation for more control</li>
          </ul>

          <h2 className="text-xl font-bold text-zinc-900 mb-4 mt-8">Common Uses</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-500">
            <li>Create karaoke versions of songs</li>
            <li>Remix and mashup creation</li>
            <li>Sample extraction for music production</li>
            <li>Vocal isolation for covers</li>
            <li>Drum extraction for practice</li>
          </ul>
        </div>
      </div>
    </>
  );
};

export default Stems;
