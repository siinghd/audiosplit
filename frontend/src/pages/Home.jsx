import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ArrowRight, Zap, Shield, Clock } from 'lucide-react';
import SEO from '../components/SEO';
import TaskQueue from '../components/TaskQueue';
import tools from '../config/tools';

const categories = [
  { id: 'all', label: 'All Tools' },
  { id: 'video', label: 'Video' },
  { id: 'audio', label: 'Audio' },
  { id: 'image', label: 'Image' },
];

const features = [
  { icon: Zap, title: 'Fast Processing', desc: 'Powered by FFmpeg for professional-grade results in seconds.' },
  { icon: Shield, title: 'Privacy First', desc: 'Files auto-deleted after processing. No data stored.' },
  { icon: Clock, title: 'No Account Needed', desc: 'Upload, process, download. No signup or payment.' },
];

const Home = () => {
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTools = tools.filter((tool) => {
    const matchesCategory = activeCategory === 'all' || tool.category === activeCategory;
    const matchesSearch =
      !searchQuery ||
      tool.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tool.desc.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <>
      <SEO
        title="MediaTools - Free Online Video & Audio Tools"
        description="Free online tools to trim, crop, compress, convert videos and images. Extract audio, create GIFs, separate stems. No signup required."
        keywords="video editor, video compressor, trim video, crop video, compress image, video to gif, extract audio, stem separation, free online tools"
      />

      {/* Hero */}
      <div className="pt-20 pb-16 text-center">
        <div className="tool-badge mb-5">
          <Zap className="w-3 h-3" />
          {tools.length} free tools available
        </div>
        <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-zinc-900 mb-4 leading-[1.1]">
          Media editing<br />
          <span className="gradient-text">made simple</span>
        </h1>
        <p className="text-lg text-zinc-500 max-w-lg mx-auto mb-8">
          Professional video, audio, and image tools. Free, fast, and private.
        </p>

        {/* Search */}
        <div className="relative max-w-md mx-auto">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-zinc-400" />
          <input
            type="text"
            placeholder="Search tools..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-3 rounded-xl bg-white border border-zinc-200 text-sm text-zinc-900 placeholder-zinc-400 glass-input shadow-sm"
          />
        </div>
      </div>

      <TaskQueue />

      {/* Category Tabs */}
      <div className="flex items-center justify-center gap-1 p-1 rounded-xl bg-zinc-100/80 w-fit mx-auto mb-8">
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            className={`category-tab ${activeCategory === cat.id ? 'active' : ''}`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Tool Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {filteredTools.map((tool) => (
          <Link
            key={tool.id}
            to={tool.path}
            className="glass-card tool-card p-5 group"
          >
            <div className={`w-10 h-10 mb-3 rounded-xl bg-gradient-to-br ${tool.color} flex items-center justify-center shadow-sm`}>
              <tool.icon className="w-5 h-5 text-white" />
            </div>
            <h3 className="text-sm font-semibold text-zinc-900 mb-0.5 group-hover:text-zinc-700">{tool.name}</h3>
            <p className="text-xs text-zinc-400 line-clamp-2">{tool.desc}</p>
            <div className="mt-3 flex items-center text-xs text-zinc-400 group-hover:text-violet-500 transition-colors">
              <span>Use tool</span>
              <ArrowRight className="w-3 h-3 ml-1 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </Link>
        ))}
      </div>

      {filteredTools.length === 0 && (
        <div className="text-center py-16">
          <p className="text-zinc-400 text-sm">No tools match "{searchQuery}"</p>
          <button
            onClick={() => { setSearchQuery(''); setActiveCategory('all'); }}
            className="mt-2 text-sm text-zinc-600 hover:text-zinc-900"
          >
            Clear filters
          </button>
        </div>
      )}

      {/* Features */}
      <div className="mt-20 mb-8">
        <div className="grid md:grid-cols-3 gap-4">
          {features.map((f) => (
            <div key={f.title} className="glass-card feature-glow p-6">
              <div className="w-10 h-10 rounded-xl bg-zinc-100 flex items-center justify-center mb-4">
                <f.icon className="w-5 h-5 text-zinc-600" />
              </div>
              <h3 className="text-sm font-semibold text-zinc-900 mb-1">{f.title}</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
};

export default Home;
