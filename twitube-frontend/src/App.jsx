import { Routes, Route } from 'react-router-dom';
import Layout, { RequireAuth } from './components/Layout';
import Home from './pages/Home';
import Watch from './pages/Watch';
import Channel from './pages/Channel';
import { Login, Register } from './pages/Auth';
import Upload from './pages/Upload';
import Studio from './pages/Studio';
import Library from './pages/Library';
import Settings from './pages/Settings';

export default function App() {
  const guard = (el) => <RequireAuth>{el}</RequireAuth>;
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/watch/:id" element={<Watch />} />
        <Route path="/c/:username" element={<Channel />} />
        <Route path="/upload" element={guard(<Upload />)} />
        <Route path="/studio" element={guard(<Studio />)} />
        <Route path="/library" element={guard(<Library />)} />
        <Route path="/settings" element={guard(<Settings />)} />
        <Route path="*" element={<p className="mt-20 text-center font-display text-2xl">Page not found</p>} />
      </Route>
    </Routes>
  );
}
