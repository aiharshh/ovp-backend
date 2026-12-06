import { Routes, Route } from 'react-router-dom';
import Shell, { RequireAuth } from './components/Shell';
import Home from './pages/Home';
import Explore from './pages/Explore';
import Following from './pages/Following';
import Watch from './pages/Watch';
import Channel from './pages/Channel';
import Playlist from './pages/Playlist';
import Auth from './pages/Auth';
import Upload from './pages/Upload';
import Studio from './pages/Studio';
import Library from './pages/Library';
import Settings from './pages/Settings';

const G = ({ children }) => <RequireAuth>{children}</RequireAuth>;

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Auth mode="login" />} />
      <Route path="/register" element={<Auth mode="register" />} />
      <Route element={<Shell />}>
        <Route path="/" element={<Home />} />
        <Route path="/explore" element={<Explore />} />
        <Route path="/following" element={<G><Following /></G>} />
        <Route path="/watch/:id" element={<Watch />} />
        <Route path="/c/:username" element={<Channel />} />
        <Route path="/c/:username/:tab" element={<Channel />} />
        <Route path="/playlist/:id" element={<Playlist />} />
        <Route path="/upload" element={<G><Upload /></G>} />
        <Route path="/studio" element={<G><Studio /></G>} />
        <Route path="/library" element={<G><Library /></G>} />
        <Route path="/library/:tab" element={<G><Library /></G>} />
        <Route path="/settings" element={<G><Settings /></G>} />
        <Route path="*" element={<div className="py-24 text-center font-display text-3xl font-extrabold">Nothing here</div>} />
      </Route>
    </Routes>
  );
}
