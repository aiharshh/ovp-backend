import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useMatch, useNavigate } from 'react-router-dom';
import { House, Compass, Users, Library, Clock, ThumbsUp, LayoutDashboard, Upload, Plus, Search, Sun, Moon, Settings, LogOut, Play, Command, Loader2 } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/hooks';
import { api } from '../lib/api';
import { Avatar } from './ui';
import Palette from './Palette';

const Logo = ({ size = 44 }) => (
  <span style={{ width: size, height: size }} className="grid place-items-center rounded-[16px] bg-brand text-white shadow-lift"><Play size={size * 0.42} className="ml-0.5 fill-current" /></span>
);

function RailItem({ to, label, children, active }) {
  return (
    <div className="group relative flex w-full justify-center">
      <span className={`absolute -left-1 top-1/2 w-1 -translate-y-1/2 rounded-r-full bg-ink transition-all ${active ? 'h-9' : 'h-0 group-hover:h-4'}`} />
      <Link to={to} aria-label={label} className={`grid h-12 w-12 place-items-center overflow-hidden transition-all duration-200 ${active ? 'rounded-2xl' : 'rounded-[26px] group-hover:rounded-2xl'}`}>{children}</Link>
      <span className="pointer-events-none absolute left-[76px] top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-lg bg-ink px-3 py-1.5 text-xs font-bold text-paper opacity-0 shadow-soft transition group-hover:opacity-100">{label}</span>
    </div>
  );
}

function Rail() {
  const { user, subs } = useAuth();
  const [dark, toggle] = useTheme();
  const loc = useLocation();
  const chan = useMatch('/c/:username/*');
  return (
    <aside className="hidden w-[76px] shrink-0 flex-col items-center gap-2.5 overflow-y-auto border-r border-line bg-surface/60 py-3 md:flex">
      <RailItem to="/" label="TwiTube Home" active={loc.pathname === '/'}><Logo /></RailItem>
      <div className="h-px w-8 bg-line" />
      <RailItem to="/explore" label="Explore" active={loc.pathname.startsWith('/explore')}><span className="grid h-full w-full place-items-center bg-raised text-orchid"><Compass size={22} /></span></RailItem>
      {subs.map((c) => (
        <RailItem key={c._id} to={`/c/${c.username}`} label={c.fullName || c.username} active={chan?.params.username === c.username}>
          <Avatar src={c.avatar} name={c.fullName} size={48} className="!rounded-none" />
        </RailItem>
      ))}
      <RailItem to={user ? '/upload' : '/login'} label="Upload a video"><span className="grid h-full w-full place-items-center bg-raised text-volt transition group-hover:bg-brand group-hover:text-white"><Plus size={22} /></span></RailItem>
      <div className="mt-auto flex flex-col items-center gap-3 pt-3">
        <button onClick={toggle} className="grid h-10 w-10 place-items-center rounded-full text-mute hover:bg-raised hover:text-ink" aria-label="Toggle theme">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
      </div>
    </aside>
  );
}

const nav = [
  ['/', 'Home', House, true], ['/explore', 'Explore', Compass], ['/following', 'Following', Users],
];
const lib = [['/library/history', 'History', Clock], ['/library/liked', 'Liked videos', ThumbsUp], ['/library/playlists', 'Playlists', Library]];

function SideNav() {
  const { user } = useAuth();
  const Item = ([to, label, Icon, end]) => (
    <NavLink key={to} to={to} end={end} className={({ isActive }) => `navlink ${isActive ? 'navlink-active' : ''}`}><Icon size={18} />{label}</NavLink>
  );
  return (
    <aside className="hidden w-60 shrink-0 flex-col gap-1 overflow-y-auto border-r border-line bg-surface/40 p-3 lg:flex">
      <p className="px-3 pb-1 pt-2 text-xs font-bold text-mute">Browse</p>
      {nav.map(Item)}
      <p className="px-3 pb-1 pt-5 text-xs font-bold text-mute">Your space</p>
      {lib.map(Item)}
      {Item(['/studio', 'Studio', LayoutDashboard])}
      <div className="mt-auto">
        {user ? (
          <div className="flex items-center gap-3 rounded-2xl bg-raised/70 p-2.5">
            <Avatar src={user.avatar} name={user.fullName} size={38} />
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{user.fullName}</p><p className="truncate text-xs text-mute">@{user.username}</p></div>
            <Link to="/settings" className="rounded-full p-2 text-mute hover:bg-surface hover:text-ink" aria-label="Settings"><Settings size={16} /></Link>
          </div>
        ) : (
          <Link to="/login" className="btn btn-brand w-full">Log in to join</Link>
        )}
      </div>
    </aside>
  );
}

function TopBar({ onPalette }) {
  const { user, logout } = useAuth();
  const nav_ = useNavigate();
  const [q, setQ] = useState('');
  const [menu, setMenu] = useState(false);
  const submit = (e) => { e.preventDefault(); nav_(q.trim() ? `/explore?q=${encodeURIComponent(q.trim())}` : '/explore'); };
  return (
    <header className="glass sticky top-0 z-30 flex items-center gap-3 border-b border-line px-4 py-3">
      <Link to="/" className="md:hidden"><Logo size={36} /></Link>
      <form onSubmit={submit} className="relative mx-auto w-full max-w-xl">
        <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-mute" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search videos" aria-label="Search videos" className="input !rounded-full !py-2.5 !pl-10 !pr-20" />
        <button type="button" onClick={onPalette} className="absolute right-2 top-1/2 hidden -translate-y-1/2 items-center gap-1 rounded-full bg-raised px-2.5 py-1 text-[11px] font-bold text-mute hover:text-ink sm:flex"><Command size={11} />K</button>
      </form>
      {user ? (
        <div className="relative flex items-center gap-3">
          <Link to="/upload" className="btn btn-brand btn-sm hidden sm:inline-flex"><Upload size={15} />Upload</Link>
          <button onClick={() => setMenu(!menu)} aria-label="Account menu" aria-expanded={menu}><Avatar src={user.avatar} name={user.fullName} size={38} /></button>
          {menu && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} />
              <div className="card absolute right-0 top-12 z-50 w-56 animate-rise p-2" onClick={() => setMenu(false)}>
                <Link className="navlink" to={`/c/${user.username}`}><Users size={16} />Your channel</Link>
                <Link className="navlink" to="/studio"><LayoutDashboard size={16} />Studio</Link>
                <Link className="navlink" to="/settings"><Settings size={16} />Settings</Link>
                <button className="navlink w-full !text-flare" onClick={logout}><LogOut size={16} />Log out</button>
              </div>
            </>
          )}
        </div>
      ) : (
        <Link to="/login" className="btn btn-brand btn-sm">Log in</Link>
      )}
    </header>
  );
}

function BottomNav() {
  const { user } = useAuth();
  const it = [['/', House, 'Home'], ['/explore', Compass, 'Explore'], [user ? '/upload' : '/login', Plus, 'Upload'], ['/following', Users, 'Following'], [user ? '/library/history' : '/login', Library, 'Library']];
  return (
    <nav className="glass fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-line py-1.5 md:hidden">
      {it.map(([to, I, l]) => (
        <NavLink key={l} to={to} end={to === '/'} className={({ isActive }) => `flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-bold ${isActive ? 'text-orchid' : 'text-mute'}`}><I size={20} />{l}</NavLink>
      ))}
    </nav>
  );
}

export default function Shell() {
  const inServer = useMatch('/c/:username/*');
  const [pal, setPal] = useState(false);
  const [waking, setWaking] = useState(false);
  const loc = useLocation();

  useEffect(() => {
    const k = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPal((p) => !p); }
      else if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) { e.preventDefault(); setPal(true); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  // Free hosting sleeps; tell people instead of showing a blank screen.
  useEffect(() => {
    let done = false;
    const t = setTimeout(() => !done && setWaking(true), 3500);
    api.get('/healthcheck').catch(() => {}).finally(() => { done = true; clearTimeout(t); setWaking(false); });
    return () => clearTimeout(t);
  }, []);

  useEffect(() => { document.getElementById('scroll')?.scrollTo({ top: 0 }); }, [loc.pathname]);

  return (
    <div className="flex h-full">
      <Rail />
      {!inServer && <SideNav />}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onPalette={() => setPal(true)} />
        {waking && <div className="flex items-center justify-center gap-2 bg-brand px-4 py-2 text-center text-sm font-semibold text-white"><Loader2 size={15} className="animate-spin" />Waking up the server. First load can take up to a minute.</div>}
        <main id="scroll" className="min-h-0 flex-1 overflow-y-auto pb-20 md:pb-0"><Outlet /></main>
      </div>
      <BottomNav />
      <Palette open={pal} onClose={() => setPal(false)} />
    </div>
  );
}

export function RequireAuth({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (!user) return (
    <div className="mx-auto mt-20 max-w-sm text-center">
      <p className="font-display text-3xl font-extrabold">Log in to continue</p>
      <p className="mt-2 text-mute">This part of TwiTube needs an account.</p>
      <Link to="/login" className="btn btn-brand mt-6">Log in</Link>
    </div>
  );
  return children;
}
