import '../src/index.css'
import { useState, useEffect } from 'react'
import { usePageContext } from 'vike-react/usePageContext'
import {
  Scissors, Crop, FileArchive, Image, RatioIcon, Film, Music,
  RotateCw, Gauge, RefreshCw, AudioLines, FlipHorizontal, Rewind,
  Type, Scaling, FileAudio, Volume2, ImageIcon, Repeat, VolumeX,
  Palette, Camera, RefreshCcw, SunDim, Layers, Mic, Subtitles,
  PenTool, Grid3x3, Activity, Sliders, ImagePlus, Zap, Waves,
  PictureInPicture2, BarChart3, Info, Shield, Menu, X, Eraser,
  Heart
} from 'lucide-react'

const tools = [
  { path: '/trim-video', name: 'Trim Video', category: 'video' },
  { path: '/crop-video', name: 'Crop Video', category: 'video' },
  { path: '/compress-video', name: 'Compress Video', category: 'video' },
  { path: '/resize-video', name: 'Resize Video', category: 'video' },
  { path: '/rotate-video', name: 'Rotate Video', category: 'video' },
  { path: '/flip-video', name: 'Flip Video', category: 'video' },
  { path: '/video-speed', name: 'Video Speed', category: 'video' },
  { path: '/reverse-video', name: 'Reverse Video', category: 'video' },
  { path: '/loop-video', name: 'Loop Video', category: 'video' },
  { path: '/boomerang', name: 'Boomerang', category: 'video' },
  { path: '/aspect-ratio', name: 'Aspect Ratio', category: 'video' },
  { path: '/convert-format', name: 'Convert Format', category: 'video' },
  { path: '/video-to-gif', name: 'Video to GIF', category: 'video' },
  { path: '/video-filter', name: 'Video Filters', category: 'video' },
  { path: '/watermark', name: 'Add Watermark', category: 'video' },
  { path: '/fade-video', name: 'Fade Video', category: 'video' },
  { path: '/extract-frame', name: 'Extract Frame', category: 'video' },
  { path: '/merge-videos', name: 'Merge Videos', category: 'video' },
  { path: '/stabilize-video', name: 'Stabilize Video', category: 'video' },
  { path: '/extract-subtitles', name: 'Extract Subtitles', category: 'video' },
  { path: '/burn-subtitles', name: 'Burn Subtitles', category: 'video' },
  { path: '/thumbnails', name: 'Thumbnails', category: 'video' },
  { path: '/color-correct', name: 'Color Correct', category: 'video' },
  { path: '/contact-sheet', name: 'Contact Sheet', category: 'video' },
  { path: '/pip', name: 'Picture in Picture', category: 'video' },
  { path: '/split-video', name: 'Split Video', category: 'video' },
  { path: '/change-fps', name: 'Change FPS', category: 'video' },
  { path: '/deinterlace', name: 'Deinterlace', category: 'video' },
  { path: '/change-bitrate', name: 'Change Bitrate', category: 'video' },
  { path: '/green-screen', name: 'Green Screen', category: 'video' },
  { path: '/text-overlay', name: 'Text Overlay', category: 'video' },
  { path: '/video-snapshot', name: 'Video Snapshot', category: 'video' },
  { path: '/extract-audio', name: 'Extract Audio', category: 'audio' },
  { path: '/add-audio', name: 'Add Audio', category: 'audio' },
  { path: '/adjust-volume', name: 'Adjust Volume', category: 'audio' },
  { path: '/mute-video', name: 'Mute Video', category: 'audio' },
  { path: '/convert-audio', name: 'Convert Audio', category: 'audio' },
  { path: '/trim-audio', name: 'Trim Audio', category: 'audio' },
  { path: '/stems', name: 'Stem Separation', category: 'audio' },
  { path: '/normalize-audio', name: 'Normalize Audio', category: 'audio' },
  { path: '/audio-fade', name: 'Audio Fade', category: 'audio' },
  { path: '/audio-speed', name: 'Audio Speed', category: 'audio' },
  { path: '/waveform', name: 'Audio Waveform', category: 'audio' },
  { path: '/noise-reduce', name: 'Noise Reduction', category: 'audio' },
  { path: '/audio-equalizer', name: 'Audio Equalizer', category: 'audio' },
  { path: '/merge-audio', name: 'Merge Audio', category: 'audio' },
  { path: '/audio-reverb', name: 'Audio Reverb', category: 'audio' },
  { path: '/reverse-audio', name: 'Reverse Audio', category: 'audio' },
  { path: '/audio-bitrate', name: 'Audio Bitrate', category: 'audio' },
  { path: '/vocal-remover', name: 'Vocal Remover', category: 'audio' },
  { path: '/audio-visualizer', name: 'Audio Visualizer', category: 'audio' },
  { path: '/compress-image', name: 'Compress Image', category: 'image' },
  { path: '/resize-image', name: 'Resize Image', category: 'image' },
  { path: '/remove-background', name: 'Remove Background', category: 'image' },
  { path: '/crop-image', name: 'Crop Image', category: 'image' },
  { path: '/convert-image', name: 'Convert Image', category: 'image' },
  { path: '/image-watermark', name: 'Image Watermark', category: 'image' },
  { path: '/image-rotate', name: 'Rotate Image', category: 'image' },
  { path: '/image-filter', name: 'Image Filters', category: 'image' },
  { path: '/image-to-pdf', name: 'Image to PDF', category: 'image' },
  { path: '/blur-image', name: 'Blur Image', category: 'image' },
  { path: '/image-metadata', name: 'Image Metadata', category: 'image' },
  { path: '/media-info', name: 'Media Info', category: 'system' },
]

export default function Layout({ children }) {
  const pageContext = usePageContext()
  const pathname = pageContext.urlPathname
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Cursor follow glow
  useEffect(() => {
    const glow = document.createElement('div')
    glow.className = 'cursor-glow'
    glow.style.opacity = '0'
    document.body.appendChild(glow)

    let animId
    let targetX = 0, targetY = 0, currentX = 0, currentY = 0

    const onMove = (e) => {
      targetX = e.clientX
      targetY = e.clientY
      glow.style.opacity = '1'
    }

    const onLeave = () => {
      glow.style.opacity = '0'
    }

    const animate = () => {
      currentX += (targetX - currentX) * 0.08
      currentY += (targetY - currentY) * 0.08
      glow.style.left = currentX + 'px'
      glow.style.top = currentY + 'px'
      animId = requestAnimationFrame(animate)
    }

    document.addEventListener('mousemove', onMove, { passive: true })
    document.addEventListener('mouseleave', onLeave)
    animId = requestAnimationFrame(animate)

    return () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseleave', onLeave)
      cancelAnimationFrame(animId)
      glow.remove()
    }
  }, [])

  const videoTools = tools.filter(t => t.category === 'video')
  const audioTools = tools.filter(t => t.category === 'audio')
  const imageTools = tools.filter(t => t.category === 'image')

  return (
    <div className="min-h-screen gradient-bg">
      {/* Header */}
      <header className={`header-blur ${scrolled ? 'scrolled' : ''} fixed top-0 left-0 right-0 z-50`}>
        <div className="max-w-6xl mx-auto px-6 py-3.5">
          <div className="flex items-center justify-between">
            <a href="/" className="flex items-center gap-2.5 group">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-yellow-400 to-amber-500 flex items-center justify-center shadow-md shadow-amber-500/20 group-hover:shadow-amber-500/30 transition-shadow">
                <span className="text-white font-bold text-sm">M</span>
              </div>
              <span className="text-base font-bold gradient-text">MediaTools</span>
            </a>
            <nav className="hidden md:flex items-center gap-1">
              <a
                href="/"
                className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  pathname === '/'
                    ? 'bg-amber-50 text-amber-700 border border-amber-200/60'
                    : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50'
                }`}
              >
                All Tools
              </a>
              <a
                href="/stems"
                className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${
                  pathname === '/stems'
                    ? 'bg-amber-50 text-amber-700 border border-amber-200/60'
                    : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50'
                }`}
              >
                <AudioLines className="w-3.5 h-3.5" />
                Stems
              </a>
            </nav>
            <button
              className="md:hidden text-zinc-500 hover:text-zinc-900 p-2 rounded-lg hover:bg-zinc-50 transition-all"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
          {mobileMenuOpen && (
            <nav className="md:hidden mt-2 pb-2 flex flex-col gap-0.5 border-t border-zinc-100 pt-2">
              <a href="/" onClick={() => setMobileMenuOpen(false)} className="px-3.5 py-2.5 text-zinc-700 hover:bg-zinc-50 rounded-lg text-sm font-medium">All Tools</a>
              <a href="/stems" onClick={() => setMobileMenuOpen(false)} className="px-3.5 py-2.5 text-zinc-700 hover:bg-zinc-50 rounded-lg text-sm font-medium flex items-center gap-2">
                <AudioLines className="w-3.5 h-3.5" />Stem Separation
              </a>
            </nav>
          )}
        </div>
      </header>

      <div className="h-14" />

      <main className="relative max-w-6xl mx-auto px-6 pb-12">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-100 mt-16 bg-zinc-50/50">
        <div className="max-w-6xl mx-auto px-6 py-14">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-8 mb-12">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-4">Video</h3>
              <ul className="space-y-2.5">
                {videoTools.slice(0, 11).map(t => (
                  <li key={t.path}><a href={t.path} className="text-sm text-zinc-500 hover:text-amber-600 transition-colors">{t.name}</a></li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-4">More Video</h3>
              <ul className="space-y-2.5">
                {videoTools.slice(11, 22).map(t => (
                  <li key={t.path}><a href={t.path} className="text-sm text-zinc-500 hover:text-amber-600 transition-colors">{t.name}</a></li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-4">Video Pro</h3>
              <ul className="space-y-2.5">
                {videoTools.slice(22).map(t => (
                  <li key={t.path}><a href={t.path} className="text-sm text-zinc-500 hover:text-amber-600 transition-colors">{t.name}</a></li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-4">Audio</h3>
              <ul className="space-y-2.5">
                {audioTools.slice(0, 10).map(t => (
                  <li key={t.path}><a href={t.path} className="text-sm text-zinc-500 hover:text-amber-600 transition-colors">{t.name}</a></li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-4">More Audio</h3>
              <ul className="space-y-2.5">
                {audioTools.slice(10).map(t => (
                  <li key={t.path}><a href={t.path} className="text-sm text-zinc-500 hover:text-amber-600 transition-colors">{t.name}</a></li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-4">Image</h3>
              <ul className="space-y-2.5">
                {imageTools.map(t => (
                  <li key={t.path}><a href={t.path} className="text-sm text-zinc-500 hover:text-amber-600 transition-colors">{t.name}</a></li>
                ))}
                <li><a href="/media-info" className="text-sm text-zinc-500 hover:text-amber-600 transition-colors">Media Info</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-zinc-200/60 pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <div className="w-6 h-6 rounded-md bg-gradient-to-br from-yellow-400 to-amber-500 flex items-center justify-center">
                <span className="text-white font-bold text-[10px]">M</span>
              </div>
              <span className="text-sm font-medium text-zinc-400">MediaTools</span>
            </div>
            <p className="text-zinc-400 text-xs flex items-center gap-1">
              Free online media tools. No signup required.
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}
