import { useState, useEffect, useRef } from 'react'
import {
  Scissors, Crop, FileArchive, Image, RatioIcon, Film, Music,
  RotateCw, Gauge, RefreshCw, AudioLines, FlipHorizontal, Rewind,
  Type, Scaling, FileAudio, Volume2, ImageIcon, Repeat, VolumeX,
  Palette, Camera, RefreshCcw, SunDim, Layers, Mic, Subtitles,
  PenTool, Grid3x3, Activity, Sliders, ImagePlus, Zap, Waves,
  PictureInPicture2, BarChart3, Info, Shield, Eraser,
  Sparkles, Lock, ArrowRight, Cpu, Play,
  SplitSquareHorizontal, Timer, ScanLine, Binary, Tv2, Aperture,
  Merge, Radio, Undo2, Disc3, MicOff, LineChart, Stamp, Contrast,
  FileText, Focus, FileSearch
} from 'lucide-react'
import TaskQueue from '../../src/components/TaskQueue'

const tools = [
  { id: 'trim', path: '/trim-video', name: 'Trim Video', desc: 'Cut video with visual timeline', icon: Scissors, color: 'from-violet-500 to-purple-600', category: 'video' },
  { id: 'crop', path: '/crop-video', name: 'Crop Video', desc: 'Crop with visual selection', icon: Crop, color: 'from-blue-500 to-blue-600', category: 'video' },
  { id: 'compress-video', path: '/compress-video', name: 'Compress Video', desc: 'Reduce video file size', icon: FileArchive, color: 'from-emerald-500 to-emerald-600', category: 'video' },
  { id: 'resize-video', path: '/resize-video', name: 'Resize Video', desc: 'Change video resolution', icon: Scaling, color: 'from-blue-500 to-indigo-600', category: 'video' },
  { id: 'rotate', path: '/rotate-video', name: 'Rotate Video', desc: 'Rotate 90, 180, 270 degrees', icon: RotateCw, color: 'from-cyan-500 to-blue-600', category: 'video' },
  { id: 'flip', path: '/flip-video', name: 'Flip Video', desc: 'Mirror horizontally/vertically', icon: FlipHorizontal, color: 'from-indigo-500 to-violet-600', category: 'video' },
  { id: 'speed', path: '/video-speed', name: 'Video Speed', desc: 'Speed up or slow down', icon: Gauge, color: 'from-amber-500 to-orange-600', category: 'video' },
  { id: 'reverse', path: '/reverse-video', name: 'Reverse Video', desc: 'Play video backwards', icon: Rewind, color: 'from-rose-500 to-red-600', category: 'video' },
  { id: 'loop', path: '/loop-video', name: 'Loop Video', desc: 'Repeat video multiple times', icon: Repeat, color: 'from-fuchsia-500 to-pink-600', category: 'video' },
  { id: 'boomerang', path: '/boomerang', name: 'Boomerang', desc: 'Forward & reverse effect', icon: RefreshCcw, color: 'from-purple-500 to-indigo-600', category: 'video' },
  { id: 'aspect', path: '/aspect-ratio', name: 'Aspect Ratio', desc: 'Change video dimensions', icon: RatioIcon, color: 'from-indigo-500 to-purple-600', category: 'video' },
  { id: 'convert', path: '/convert-format', name: 'Convert Format', desc: 'MP4, WebM, MOV, AVI', icon: RefreshCw, color: 'from-teal-500 to-emerald-600', category: 'video' },
  { id: 'video-to-gif', path: '/video-to-gif', name: 'Video to GIF', desc: 'Create animated GIFs', icon: Film, color: 'from-pink-500 to-rose-600', category: 'video' },
  { id: 'video-filter', path: '/video-filter', name: 'Video Filters', desc: 'Grayscale, sepia, blur', icon: Palette, color: 'from-pink-500 to-purple-600', category: 'video' },
  { id: 'watermark', path: '/watermark', name: 'Add Watermark', desc: 'Add text to video', icon: Type, color: 'from-emerald-500 to-teal-600', category: 'video' },
  { id: 'fade', path: '/fade-video', name: 'Fade Video', desc: 'Fade in/out effects', icon: SunDim, color: 'from-yellow-500 to-amber-600', category: 'video' },
  { id: 'extract-frame', path: '/extract-frame', name: 'Extract Frame', desc: 'Get image from video', icon: Camera, color: 'from-sky-500 to-blue-600', category: 'video' },
  { id: 'merge-videos', path: '/merge-videos', name: 'Merge Videos', desc: 'Concatenate multiple videos', icon: Layers, color: 'from-violet-500 to-purple-600', category: 'video', isNew: true },
  { id: 'stabilize', path: '/stabilize-video', name: 'Stabilize Video', desc: 'Remove camera shake', icon: Shield, color: 'from-emerald-500 to-green-600', category: 'video', isNew: true },
  { id: 'subtitles', path: '/extract-subtitles', name: 'Extract Subtitles', desc: 'Get subtitles from video', icon: Subtitles, color: 'from-sky-500 to-blue-600', category: 'video', isNew: true },
  { id: 'burn-subtitles', path: '/burn-subtitles', name: 'Burn Subtitles', desc: 'Hardcode subtitles', icon: PenTool, color: 'from-orange-500 to-red-600', category: 'video', isNew: true },
  { id: 'thumbnails', path: '/thumbnails', name: 'Thumbnails', desc: 'Generate video thumbnails', icon: Grid3x3, color: 'from-lime-500 to-green-600', category: 'video', isNew: true },
  { id: 'color-correct', path: '/color-correct', name: 'Color Correct', desc: 'Adjust brightness & color', icon: Sliders, color: 'from-amber-500 to-yellow-600', category: 'video', isNew: true },
  { id: 'contact-sheet', path: '/contact-sheet', name: 'Contact Sheet', desc: 'Video overview collage', icon: Grid3x3, color: 'from-teal-500 to-cyan-600', category: 'video', isNew: true },
  { id: 'pip', path: '/pip', name: 'Picture in Picture', desc: 'Overlay video on video', icon: PictureInPicture2, color: 'from-rose-500 to-pink-600', category: 'video', isNew: true },
  { id: 'split-video', path: '/split-video', name: 'Split Video', desc: 'Divide into equal segments', icon: SplitSquareHorizontal, color: 'from-indigo-500 to-blue-600', category: 'video', isNew: true },
  { id: 'change-fps', path: '/change-fps', name: 'Change FPS', desc: 'Adjust frame rate', icon: Timer, color: 'from-teal-500 to-cyan-600', category: 'video', isNew: true },
  { id: 'deinterlace', path: '/deinterlace', name: 'Deinterlace', desc: 'Remove interlacing artifacts', icon: ScanLine, color: 'from-sky-500 to-blue-600', category: 'video', isNew: true },
  { id: 'change-bitrate', path: '/change-bitrate', name: 'Change Bitrate', desc: 'Adjust video bitrate', icon: Binary, color: 'from-orange-500 to-amber-600', category: 'video', isNew: true },
  { id: 'green-screen', path: '/green-screen', name: 'Green Screen', desc: 'Remove green background', icon: Tv2, color: 'from-green-500 to-emerald-600', category: 'video', isNew: true },
  { id: 'text-overlay', path: '/text-overlay', name: 'Text Overlay', desc: 'Add text to video', icon: Type, color: 'from-violet-500 to-purple-600', category: 'video', isNew: true },
  { id: 'video-snapshot', path: '/video-snapshot', name: 'Video Snapshot', desc: 'Capture frame at timestamp', icon: Aperture, color: 'from-amber-500 to-yellow-600', category: 'video', isNew: true },
  { id: 'extract-audio', path: '/extract-audio', name: 'Extract Audio', desc: 'Get audio from video', icon: Music, color: 'from-violet-500 to-purple-600', category: 'audio' },
  { id: 'add-audio', path: '/add-audio', name: 'Add Audio', desc: 'Replace video soundtrack', icon: Volume2, color: 'from-violet-500 to-indigo-600', category: 'audio' },
  { id: 'adjust-volume', path: '/adjust-volume', name: 'Adjust Volume', desc: 'Increase/decrease audio', icon: Volume2, color: 'from-orange-500 to-red-600', category: 'audio' },
  { id: 'mute', path: '/mute-video', name: 'Mute Video', desc: 'Remove audio track', icon: VolumeX, color: 'from-slate-400 to-slate-600', category: 'audio' },
  { id: 'convert-audio', path: '/convert-audio', name: 'Convert Audio', desc: 'MP3, WAV, FLAC, AAC', icon: FileAudio, color: 'from-pink-500 to-rose-600', category: 'audio' },
  { id: 'trim-audio', path: '/trim-audio', name: 'Trim Audio', desc: 'Cut audio files', icon: Scissors, color: 'from-green-500 to-emerald-600', category: 'audio' },
  { id: 'stems', path: '/stems', name: 'Stem Separation', desc: 'AI-powered audio splitting', icon: AudioLines, color: 'from-purple-500 to-violet-600', category: 'audio' },
  { id: 'normalize-audio', path: '/normalize-audio', name: 'Normalize Audio', desc: 'Auto-level audio volume', icon: Activity, color: 'from-blue-500 to-cyan-600', category: 'audio', isNew: true },
  { id: 'audio-fade', path: '/audio-fade', name: 'Audio Fade', desc: 'Fade in/out audio', icon: Waves, color: 'from-indigo-500 to-blue-600', category: 'audio', isNew: true },
  { id: 'audio-speed', path: '/audio-speed', name: 'Audio Speed', desc: 'Change playback speed', icon: Zap, color: 'from-yellow-500 to-orange-600', category: 'audio', isNew: true },
  { id: 'waveform', path: '/waveform', name: 'Audio Waveform', desc: 'Generate waveform image', icon: BarChart3, color: 'from-purple-500 to-violet-600', category: 'audio', isNew: true },
  { id: 'noise-reduce', path: '/noise-reduce', name: 'Noise Reduction', desc: 'Remove background noise', icon: Mic, color: 'from-emerald-500 to-teal-600', category: 'audio', isNew: true },
  { id: 'audio-equalizer', path: '/audio-equalizer', name: 'Audio Equalizer', desc: 'Apply EQ presets', icon: Sliders, color: 'from-violet-500 to-indigo-600', category: 'audio', isNew: true },
  { id: 'merge-audio', path: '/merge-audio', name: 'Merge Audio', desc: 'Combine audio files', icon: Merge, color: 'from-blue-500 to-cyan-600', category: 'audio', isNew: true },
  { id: 'audio-reverb', path: '/audio-reverb', name: 'Audio Reverb', desc: 'Add reverb effect', icon: Radio, color: 'from-purple-500 to-pink-600', category: 'audio', isNew: true },
  { id: 'reverse-audio', path: '/reverse-audio', name: 'Reverse Audio', desc: 'Play audio backwards', icon: Undo2, color: 'from-rose-500 to-red-600', category: 'audio', isNew: true },
  { id: 'audio-bitrate', path: '/audio-bitrate', name: 'Audio Bitrate', desc: 'Change audio quality', icon: Disc3, color: 'from-amber-500 to-orange-600', category: 'audio', isNew: true },
  { id: 'vocal-remover', path: '/vocal-remover', name: 'Vocal Remover', desc: 'Remove vocals from audio', icon: MicOff, color: 'from-pink-500 to-fuchsia-600', category: 'audio', isNew: true },
  { id: 'audio-visualizer', path: '/audio-visualizer', name: 'Audio Visualizer', desc: 'Generate visual waveforms', icon: LineChart, color: 'from-cyan-500 to-blue-600', category: 'audio', isNew: true },
  { id: 'compress-image', path: '/compress-image', name: 'Compress Image', desc: 'Optimize image file size', icon: Image, color: 'from-orange-500 to-amber-600', category: 'image' },
  { id: 'resize-image', path: '/resize-image', name: 'Resize Image', desc: 'Change image dimensions', icon: ImageIcon, color: 'from-amber-500 to-orange-600', category: 'image' },
  { id: 'remove-background', path: '/remove-background', name: 'Remove Background', desc: 'AI background removal', icon: Eraser, color: 'from-emerald-500 to-teal-600', category: 'image' },
  { id: 'crop-image', path: '/crop-image', name: 'Crop Image', desc: 'Crop to custom size', icon: Crop, color: 'from-cyan-500 to-teal-600', category: 'image', isNew: true },
  { id: 'convert-image', path: '/convert-image', name: 'Convert Image', desc: 'PNG, JPG, WebP, GIF', icon: ImagePlus, color: 'from-green-500 to-emerald-600', category: 'image', isNew: true },
  { id: 'image-watermark', path: '/image-watermark', name: 'Image Watermark', desc: 'Add text watermark', icon: Stamp, color: 'from-blue-500 to-indigo-600', category: 'image', isNew: true },
  { id: 'image-rotate', path: '/image-rotate', name: 'Rotate Image', desc: 'Rotate images any angle', icon: RotateCw, color: 'from-cyan-500 to-blue-600', category: 'image', isNew: true },
  { id: 'image-filter', path: '/image-filter', name: 'Image Filters', desc: 'Apply visual filters', icon: Contrast, color: 'from-pink-500 to-rose-600', category: 'image', isNew: true },
  { id: 'image-to-pdf', path: '/image-to-pdf', name: 'Image to PDF', desc: 'Convert images to PDF', icon: FileText, color: 'from-red-500 to-orange-600', category: 'image', isNew: true },
  { id: 'blur-image', path: '/blur-image', name: 'Blur Image', desc: 'Apply blur effects', icon: Focus, color: 'from-purple-500 to-indigo-600', category: 'image', isNew: true },
  { id: 'image-metadata', path: '/image-metadata', name: 'Image Metadata', desc: 'View EXIF & image info', icon: FileSearch, color: 'from-slate-400 to-slate-600', category: 'image', isNew: true },
  { id: 'media-info', path: '/media-info', name: 'Media Info', desc: 'View file metadata', icon: Info, color: 'from-slate-400 to-slate-600', category: 'system', isNew: true },
]

const categories = [
  { id: 'all', label: 'All Tools', icon: Sparkles },
  { id: 'video', label: 'Video', icon: Film },
  { id: 'audio', label: 'Audio', icon: Music },
  { id: 'image', label: 'Image', icon: Image },
]

const features = [
  {
    icon: Sparkles,
    title: '75+ Professional Tools',
    desc: 'From basic trimming to AI-powered stem separation. Everything you need for video, audio, and image editing.',
    color: 'from-violet-500 to-purple-600',
  },
  {
    icon: Cpu,
    title: 'GPU Accelerated',
    desc: 'Hardware-accelerated encoding via FFmpeg and NVENC. Process even large files at blazing speed.',
    color: 'from-blue-500 to-indigo-600',
  },
  {
    icon: Lock,
    title: 'No Signup Required',
    desc: 'No accounts, no watermarks, no hidden fees. Upload, process, and download. That simple.',
    color: 'from-emerald-500 to-teal-600',
  },
]

function useScrollReveal() {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add('visible')
          observer.unobserve(el)
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return ref
}

function RevealSection({ className = '', children }) {
  const ref = useScrollReveal()
  return <div ref={ref} className={`reveal ${className}`}>{children}</div>
}

function StaggerGrid({ className = '', children }) {
  const ref = useScrollReveal()
  return <div ref={ref} className={`stagger-children ${className}`}>{children}</div>
}

function AnimatedCounter({ value }) {
  const [count, setCount] = useState(0)
  const ref = useRef(null)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          let start = 0
          const duration = 1200
          const startTime = performance.now()
          const animate = (now) => {
            const elapsed = now - startTime
            const progress = Math.min(elapsed / duration, 1)
            const eased = 1 - Math.pow(1 - progress, 3)
            setCount(Math.round(eased * value))
            if (progress < 1) requestAnimationFrame(animate)
          }
          requestAnimationFrame(animate)
          observer.unobserve(entry.target)
        }
      },
      { threshold: 0.5 }
    )
    if (ref.current) observer.observe(ref.current)
    return () => observer.disconnect()
  }, [value])

  return <span ref={ref}>{count}</span>
}

export default function Page() {
  const [activeCategory, setActiveCategory] = useState('all')

  const filtered = activeCategory === 'all'
    ? tools
    : tools.filter(t => t.category === activeCategory)

  const videoCount = tools.filter(t => t.category === 'video').length
  const audioCount = tools.filter(t => t.category === 'audio').length
  const imageCount = tools.filter(t => t.category === 'image').length

  return (
    <>
      {/* ── HERO with decorative orbs ── */}
      <section className="pt-16 pb-20 md:pt-24 md:pb-28 relative">
        <div className="hero-orb hero-orb-1" />
        <div className="hero-orb hero-orb-2" />
        <div className="hero-orb hero-orb-3" />
        <div className="dot-grid" />

        <div className="text-center max-w-3xl mx-auto relative z-10">
          <div className="hero-badge inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/80 backdrop-blur border border-amber-200/60 text-sm text-amber-600 font-medium mb-8 shadow-sm">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
            </span>
            {tools.filter(t => t.isNew).length} new tools added
          </div>

          <h1 className="hero-title text-5xl md:text-6xl lg:text-7xl font-extrabold tracking-tight leading-[1.05] mb-6">
            Media tools{' '}
            <span className="gradient-text-animated">without limits</span>
          </h1>

          <p className="hero-subtitle text-lg md:text-xl text-zinc-500 max-w-xl mx-auto mb-10 leading-relaxed">
            {tools.length} free tools to edit video, audio, and images.
            No signup. No watermarks. No limits.
          </p>

          <div className="hero-cta flex items-center justify-center gap-4 mb-16">
            <a href="/trim-video" className="cta-btn">
              <Play className="w-4 h-4" />
              Get Started
              <ArrowRight className="w-4 h-4 arrow-icon" />
            </a>
            <a href="/stems" className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-zinc-200 text-zinc-700 font-medium hover:bg-zinc-50 hover:border-zinc-300 transition-all text-sm">
              <AudioLines className="w-4 h-4 text-amber-500" />
              AI Stems
            </a>
          </div>

          <div className="hero-stats flex items-center justify-center gap-10 md:gap-16">
            {[
              { value: videoCount, label: 'Video Tools', color: 'text-amber-600' },
              { value: audioCount, label: 'Audio Tools', color: 'text-orange-600' },
              { value: imageCount, label: 'Image Tools', color: 'text-yellow-600' },
            ].map((stat, i) => (
              <div key={stat.label} className="text-center">
                <div className={`text-3xl md:text-4xl font-extrabold ${stat.color} stat-number`}>
                  <AnimatedCounter value={stat.value} />
                </div>
                <div className="text-sm text-zinc-400 mt-1 font-medium">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <TaskQueue />

      {/* ── CATEGORY TABS ── */}
      <RevealSection>
        <div className="flex items-center justify-center gap-2 mb-10 flex-wrap">
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`category-tab flex items-center gap-1.5 ${activeCategory === cat.id ? 'active' : ''}`}
            >
              <cat.icon className="w-3.5 h-3.5" />
              {cat.label}
              {cat.id !== 'all' && (
                <span className="text-xs opacity-60">
                  {tools.filter(t => t.category === cat.id).length}
                </span>
              )}
            </button>
          ))}
        </div>
      </RevealSection>

      {/* ── TOOL GRID ── */}
      <StaggerGrid className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
        {filtered.map((tool) => (
          <a
            key={tool.id}
            href={tool.path}
            className="glass-card p-5 md:p-6 text-center tool-card group relative"
          >
            {tool.isNew && <span className="badge-new">New</span>}
            <div className={`w-12 h-12 md:w-14 md:h-14 mx-auto mb-3 md:mb-4 rounded-2xl bg-gradient-to-br ${tool.color} flex items-center justify-center transform group-hover:scale-110 group-hover:rotate-3 transition-all duration-500 shadow-lg`}>
              <tool.icon className="w-6 h-6 md:w-7 md:h-7 text-white" />
            </div>
            <h3 className="text-zinc-900 font-semibold text-sm md:text-base mb-1">{tool.name}</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">{tool.desc}</p>
          </a>
        ))}
      </StaggerGrid>

      {/* ── DIVIDER ── */}
      <div className="divider-glow my-20" />

      {/* ── FEATURES ── */}
      <RevealSection className="mb-12">
        <div className="text-center mb-12">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200/60 text-sm text-amber-600 font-medium mb-6">
            <Zap className="w-3.5 h-3.5" />
            Why MediaTools
          </span>
          <h2 className="text-3xl md:text-4xl font-extrabold text-zinc-900 mb-4 tracking-tight">
            Built for speed & simplicity
          </h2>
          <p className="text-zinc-500 max-w-lg mx-auto">
            Professional media processing powered by FFmpeg, right in your browser.
          </p>
        </div>
      </RevealSection>

      <StaggerGrid className="grid md:grid-cols-3 gap-4 md:gap-5 mb-20">
        {features.map((f) => (
          <div key={f.title} className="feature-card">
            <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${f.color} flex items-center justify-center mb-5 shadow-lg`}>
              <f.icon className="w-5.5 h-5.5 text-white" />
            </div>
            <h3 className="text-lg font-semibold text-zinc-900 mb-2">{f.title}</h3>
            <p className="text-zinc-500 text-sm leading-relaxed">{f.desc}</p>
          </div>
        ))}
      </StaggerGrid>

      {/* ── CTA ── */}
      <RevealSection>
        <div className="gradient-border rounded-2xl mb-8">
          <div className="rounded-[18px] bg-gradient-to-br from-amber-50 via-white to-yellow-50 p-8 md:p-14 text-center">
            <h2 className="text-2xl md:text-3xl font-extrabold text-zinc-900 mb-3 tracking-tight">
              Ready to get started?
            </h2>
            <p className="text-zinc-500 mb-8 max-w-md mx-auto">
              Pick any tool above and start editing in seconds. No account needed.
            </p>
            <div className="flex items-center justify-center gap-3">
              <a href="/trim-video" className="cta-btn">
                Try Trim Video
                <ArrowRight className="w-4 h-4 arrow-icon" />
              </a>
              <a href="/stems" className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-zinc-200 text-zinc-700 font-medium hover:bg-zinc-50 hover:border-zinc-300 transition-all text-sm">
                Try AI Stems
              </a>
            </div>
          </div>
        </div>
      </RevealSection>
    </>
  )
}
