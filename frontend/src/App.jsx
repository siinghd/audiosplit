import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import TrimVideo from './pages/TrimVideo';
import CropVideo from './pages/CropVideo';
import CompressVideo from './pages/CompressVideo';
import CompressImage from './pages/CompressImage';
import AspectRatio from './pages/AspectRatio';
import VideoToGif from './pages/VideoToGif';
import ExtractAudio from './pages/ExtractAudio';
import RotateVideo from './pages/RotateVideo';
import VideoSpeed from './pages/VideoSpeed';
import ConvertFormat from './pages/ConvertFormat';
import Stems from './pages/Stems';
import FlipVideo from './pages/FlipVideo';
import ReverseVideo from './pages/ReverseVideo';
import Watermark from './pages/Watermark';
import ResizeVideo from './pages/ResizeVideo';
import ConvertAudio from './pages/ConvertAudio';
import AddAudio from './pages/AddAudio';
import ResizeImage from './pages/ResizeImage';
import LoopVideo from './pages/LoopVideo';
import MuteVideo from './pages/MuteVideo';
import VideoFilter from './pages/VideoFilter';
import TrimAudio from './pages/TrimAudio';
import ExtractFrame from './pages/ExtractFrame';
import AdjustVolume from './pages/AdjustVolume';
import Boomerang from './pages/Boomerang';
import FadeVideo from './pages/FadeVideo';
// New tool pages
import MergeVideos from './pages/MergeVideos';
import StabilizeVideo from './pages/StabilizeVideo';
import ExtractSubtitles from './pages/ExtractSubtitles';
import BurnSubtitles from './pages/BurnSubtitles';
import Thumbnails from './pages/Thumbnails';
import ColorCorrect from './pages/ColorCorrect';
import ContactSheet from './pages/ContactSheet';
import PiP from './pages/PiP';
import NormalizeAudio from './pages/NormalizeAudio';
import AudioFade from './pages/AudioFade';
import AudioSpeed from './pages/AudioSpeed';
import Waveform from './pages/Waveform';
import NoiseReduce from './pages/NoiseReduce';
import CropImage from './pages/CropImage';
import ConvertImage from './pages/ConvertImage';
import MediaInfo from './pages/MediaInfo';
import './App.css';

function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/trim-video" element={<TrimVideo />} />
        <Route path="/crop-video" element={<CropVideo />} />
        <Route path="/compress-video" element={<CompressVideo />} />
        <Route path="/compress-image" element={<CompressImage />} />
        <Route path="/aspect-ratio" element={<AspectRatio />} />
        <Route path="/video-to-gif" element={<VideoToGif />} />
        <Route path="/extract-audio" element={<ExtractAudio />} />
        <Route path="/rotate-video" element={<RotateVideo />} />
        <Route path="/video-speed" element={<VideoSpeed />} />
        <Route path="/convert-format" element={<ConvertFormat />} />
        <Route path="/stems" element={<Stems />} />
        <Route path="/flip-video" element={<FlipVideo />} />
        <Route path="/reverse-video" element={<ReverseVideo />} />
        <Route path="/watermark" element={<Watermark />} />
        <Route path="/resize-video" element={<ResizeVideo />} />
        <Route path="/convert-audio" element={<ConvertAudio />} />
        <Route path="/add-audio" element={<AddAudio />} />
        <Route path="/resize-image" element={<ResizeImage />} />
        <Route path="/loop-video" element={<LoopVideo />} />
        <Route path="/mute-video" element={<MuteVideo />} />
        <Route path="/video-filter" element={<VideoFilter />} />
        <Route path="/trim-audio" element={<TrimAudio />} />
        <Route path="/extract-frame" element={<ExtractFrame />} />
        <Route path="/adjust-volume" element={<AdjustVolume />} />
        <Route path="/boomerang" element={<Boomerang />} />
        <Route path="/fade-video" element={<FadeVideo />} />
        {/* New tools */}
        <Route path="/merge-videos" element={<MergeVideos />} />
        <Route path="/stabilize-video" element={<StabilizeVideo />} />
        <Route path="/extract-subtitles" element={<ExtractSubtitles />} />
        <Route path="/burn-subtitles" element={<BurnSubtitles />} />
        <Route path="/thumbnails" element={<Thumbnails />} />
        <Route path="/color-correct" element={<ColorCorrect />} />
        <Route path="/contact-sheet" element={<ContactSheet />} />
        <Route path="/pip" element={<PiP />} />
        <Route path="/normalize-audio" element={<NormalizeAudio />} />
        <Route path="/audio-fade" element={<AudioFade />} />
        <Route path="/audio-speed" element={<AudioSpeed />} />
        <Route path="/waveform" element={<Waveform />} />
        <Route path="/noise-reduce" element={<NoiseReduce />} />
        <Route path="/crop-image" element={<CropImage />} />
        <Route path="/convert-image" element={<ConvertImage />} />
        <Route path="/media-info" element={<MediaInfo />} />
      </Routes>
    </Layout>
  );
}

export default App;
