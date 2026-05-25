import { Link, useLocation } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { AudioLines, Menu, X } from 'lucide-react';
import tools from '../config/tools';

const Layout = ({ children }) => {
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen gradient-bg flex flex-col">
      {/* Header */}
      <header className={`header-blur sticky top-0 z-50 ${scrolled ? 'scrolled' : ''}`}>
        <div className="max-w-5xl mx-auto px-6">
          <div className="flex items-center justify-between h-14">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-zinc-800 to-zinc-900 flex items-center justify-center shadow-sm">
                <span className="text-white font-bold text-xs">M</span>
              </div>
              <span className="text-sm font-bold text-zinc-900 tracking-tight">MediaTools</span>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
              <Link
                to="/"
                className={`px-3 py-1.5 rounded-lg text-sm transition-all ${
                  location.pathname === '/'
                    ? 'text-zinc-900 font-medium bg-zinc-100/60'
                    : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100/60'
                }`}
              >
                Tools
              </Link>
              <Link
                to="/stems"
                className={`px-3 py-1.5 rounded-lg text-sm transition-all flex items-center gap-1.5 ${
                  location.pathname === '/stems'
                    ? 'text-zinc-900 font-medium bg-zinc-100/60'
                    : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100/60'
                }`}
              >
                <AudioLines className="w-3.5 h-3.5" />
                Stems
              </Link>
            </nav>

            <button
              className="md:hidden text-zinc-500 hover:text-zinc-900 p-1.5 rounded-lg hover:bg-zinc-100"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <div className={`md:hidden mobile-menu ${mobileMenuOpen ? 'open' : ''}`}>
          <div className="max-w-5xl mx-auto px-6 py-3 space-y-1">
            <Link to="/" className="block px-3 py-2 text-sm text-zinc-700 hover:text-zinc-900 rounded-lg hover:bg-zinc-100">Tools</Link>
            <Link to="/stems" className="flex items-center gap-2 px-3 py-2 text-sm text-zinc-700 hover:text-zinc-900 rounded-lg hover:bg-zinc-100">
              <AudioLines className="w-3.5 h-3.5" />Stems
            </Link>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 relative z-10 max-w-5xl w-full mx-auto px-6 pb-16">
        {children}
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-zinc-200/80 bg-white/50 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-6 py-10">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-6 mb-8">
            <div className="col-span-2 md:col-span-1">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-zinc-800 to-zinc-900 flex items-center justify-center shadow-sm">
                  <span className="text-white font-bold text-[10px]">M</span>
                </div>
                <span className="text-sm font-bold text-zinc-900 tracking-tight">MediaTools</span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">Free online media processing tools.</p>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">Video</h4>
              <ul className="space-y-1.5">
                {tools.filter(t => t.category === 'video').slice(0, 6).map(t => (
                  <li key={t.path}><Link to={t.path} className="text-xs text-zinc-400 hover:text-amber-500 transition-colors">{t.name}</Link></li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">More Video</h4>
              <ul className="space-y-1.5">
                {tools.filter(t => t.category === 'video').slice(6, 12).map(t => (
                  <li key={t.path}><Link to={t.path} className="text-xs text-zinc-400 hover:text-amber-500 transition-colors">{t.name}</Link></li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">Audio</h4>
              <ul className="space-y-1.5">
                {tools.filter(t => t.category === 'audio').slice(0, 6).map(t => (
                  <li key={t.path}><Link to={t.path} className="text-xs text-zinc-400 hover:text-amber-500 transition-colors">{t.name}</Link></li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">Image</h4>
              <ul className="space-y-1.5">
                {tools.filter(t => t.category === 'image').map(t => (
                  <li key={t.path}><Link to={t.path} className="text-xs text-zinc-400 hover:text-amber-500 transition-colors">{t.name}</Link></li>
                ))}
              </ul>
            </div>
          </div>
          <div className="border-t border-zinc-100 pt-6">
            <p className="text-xs text-zinc-400">MediaTools — Free online video, audio, and image tools.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Layout;
