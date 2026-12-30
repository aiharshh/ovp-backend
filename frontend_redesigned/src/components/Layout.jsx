import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useIsFetching, useIsMutating, useQueryClient } from '@tanstack/react-query';
import { Clapperboard, Compass, Home, Keyboard, Library, LayoutDashboard, LogOut, MessageSquareText, Moon, Plus, Search, Settings, Sun, Upload, User, Users, WifiOff } from 'lucide-react';
import { Avatar, ActionMenu, Logo, Wordmark, cx } from './ui';
import MiniPlayer from './MiniPlayer';
import Snowfall from './Snowfall';
import UIHost from './UIHost';
import { useAuth } from '../lib/auth';
import { useSubscriptions } from '../lib/queries';
import { useUI } from '../lib/uictx';
import { useTheme } from '../lib/theme';
import { useOnline } from '../lib/pwa';
import { useToast } from '../lib/toast';
import { API_BASE } from '../lib/api';

// The color-bar strip that runs along the very top whenever the app is talking to the server.
function ProgressStrip() {
  const busy = useIsFetching() + useIsMutating() > 0;
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (busy) { const t = setTimeout(() => setShow(true), 180); return () => clearTimeout(t); }
    const t = setTimeout(() => setShow(false), 250); return () => clearTimeout(t);
  }, [busy]);
  return <div aria-hidden="true" className={cx('bars-run pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] animate-slide transition-opacity duration-300', show ? 'opacity-100' : 'opacity-0')} />;
}

function Banners() {
  const online = useOnline();
  const toast = useToast();
  const [waking, setWaking] = useState(false);

  // Render's free tier sleeps. If the first ping is slow, tell people instead of showing an empty screen.
  useEffect(() => {
    let done = false;
    const t = setTimeout(() => { if (!done) setWaking(true); }, 3500);
    fetch(`${API_BASE}/healthcheck`).catch(() => {}).finally(() => { done = true; clearTimeout(t); setWaking(false); });
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    const f = () => toast.error('You are going a little fast. Wait a minute and try again.');
    window.addEventListener('api:ratelimit', f);
    return () => window.removeEventListener('api:ratelimit', f);
  }, [toast]);

  if (online && !waking) return null;
  return (
    <div className={cx('fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top))] z-[95] mx-auto flex w-fit max-w-[92vw] items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold shadow-lg', online ? 'bg-warn text-black' : 'bg-ink text-bg')} role="status">
      {online ? 'Waking the server up. This can take up to 30 seconds.' : <><WifiOff size={16} />You are offline</>}
    </div>
  );
}

const NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/shorts', label: 'Shorts', icon: Clapperboard },
  { to: '/posts', label: 'Posts', icon: MessageSquareText },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/following', label: 'Following', icon: Users },
  { to: '/library', label: 'Library', icon: Library },
];

function TopBar({ className }) {
  const { user, logout } = useAuth();
  const ui = useUI();
  const nav = useNavigate();
  const qc = useQueryClient();
  const { pathname } = useLocation();
  const { resolved, setMode } = useTheme();

  const onLogo = (e) => {
    if (pathname === '/') { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); qc.invalidateQueries({ queryKey: ['feed'] }); }
  };

  const menu = user ? [
    { label: 'Your channel', icon: User, onClick: () => nav(`/c/${user.username}`) },
    { label: 'Studio', icon: LayoutDashboard, onClick: () => nav('/studio') },
    { label: 'Library', icon: Library, onClick: () => nav('/library') },
    { label: 'Settings', icon: Settings, onClick: () => nav('/settings') },
    { label: resolved === 'dark' ? 'Light theme' : 'Dark theme', icon: resolved === 'dark' ? Sun : Moon, onClick: () => setMode(resolved === 'dark' ? 'light' : 'dark') },
    { label: 'Keyboard shortcuts', icon: Keyboard, onClick: ui.openHelp },
    { label: 'Sign out', icon: LogOut, danger: true, onClick: async () => { await logout(); nav('/'); } },
  ] : [];

  return (
    <header className={cx('sticky top-0 z-40 h-[calc(3.5rem+env(safe-area-inset-top))] items-center gap-2 border-b border-line bg-bg/85 px-3 pt-[env(safe-area-inset-top)] backdrop-blur-md md:px-4', className || 'flex')}>
      <Link to="/" onClick={onLogo} className="flex items-center gap-2.5 rounded-xl pr-2" aria-label="TwiTube home">
        <Logo size={30} /><Wordmark className="hidden xs:inline" />
      </Link>

      <button onClick={ui.openSearch} className="mx-auto hidden h-10 w-full max-w-xl items-center gap-3 rounded-full border border-line bg-surface px-4 text-left text-sm text-mute transition hover:border-mute/50 md:flex" aria-label="Search">
        <Search size={17} /><span className="flex-1">Search videos</span><kbd className="rounded-md border border-line bg-raised px-1.5 text-xs font-semibold">/</kbd>
      </button>
      <div className="flex-1 md:hidden" />

      <button className="icon-btn md:hidden" onClick={ui.openSearch} aria-label="Search"><Search size={21} /></button>

      {user ? (
        <>
          <ActionMenu className="hidden md:block" label="Create" trigger={<span className="btn btn-quiet"><Plus size={18} />Create</span>}
            items={[{ label: 'Upload a video', icon: Upload, onClick: () => nav('/upload') }, { label: 'Write a post', icon: Plus, onClick: ui.openComposer }]} />
          <ActionMenu label="Account menu" trigger={<Avatar src={user.avatar} name={user.fullName} size={36} />} items={menu} />
        </>
      ) : (
        <Link to="/login" className="btn btn-primary btn-sm">Sign in</Link>
      )}
    </header>
  );
}

function Sidebar() {
  const { user } = useAuth();
  const subs = useSubscriptions();
  const items = user ? [...NAV, { to: '/studio', label: 'Studio', icon: LayoutDashboard }] : NAV.slice(0, 4);
  return (
    <aside className="fixed bottom-0 left-0 top-14 z-30 hidden w-[72px] flex-col gap-1 overflow-y-auto border-r border-line bg-bg px-2 py-3 md:flex xl:w-[248px] xl:px-3">
      {items.map(({ to, label, icon: I, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => cx(
          'flex flex-col items-center gap-1 rounded-xl px-1 py-2.5 text-[11px] font-semibold transition-colors xl:flex-row xl:gap-4 xl:px-3 xl:text-[15px]',
          isActive ? 'bg-raised text-ink' : 'text-mute hover:bg-raised hover:text-ink')}>
          <I size={22} className="shrink-0" /><span>{label}</span>
        </NavLink>
      ))}
      {user && (subs.data?.length ?? 0) > 0 && (
        <div className="mt-4 hidden border-t border-line pt-4 xl:block">
          <p className="mb-2 px-3 text-sm font-bold">Following</p>
          {subs.data.slice(0, 8).map((c) => (
            <Link key={c._id} to={`/c/${c.username}`} className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-mute hover:bg-raised hover:text-ink">
              <Avatar src={c.avatar} name={c.fullName} size={26} /><span className="truncate">{c.fullName}</span>
            </Link>
          ))}
        </div>
      )}
    </aside>
  );
}

function BottomNav() {
  const { user } = useAuth();
  const ui = useUI();
  const base = 'relative flex flex-1 flex-col items-center justify-center gap-0.5 whitespace-nowrap py-2 text-[11px] font-semibold transition-colors';
  const tab = (to, label, Icon, end) => (
    <NavLink to={to} end={end} className={({ isActive }) => cx(base, isActive ? 'text-ink' : 'text-mute')}>
      {({ isActive }) => (<>
        <span className={cx('absolute top-0 h-[3px] w-7 rounded-b-full transition-opacity', isActive ? 'bars opacity-100' : 'opacity-0')} />
        <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />{label}
      </>)}
    </NavLink>
  );
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 flex items-stretch border-t border-line bg-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden" aria-label="Main">
      {tab('/', 'Home', Home, true)}
      {tab('/shorts', 'Shorts', Clapperboard)}
      <div className="flex flex-1 items-center justify-center">
        <button onClick={ui.openCreate} aria-label="Create" className="grid h-11 w-14 place-items-center rounded-2xl bg-ink text-bg shadow-md active:scale-95"><Plus size={24} strokeWidth={2.6} /></button>
      </div>
      {tab('/following', 'Following', Users)}
      {user ? tab('/library', 'You', User) : tab('/login', 'Sign in', User)}
    </nav>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  const immersive = pathname.startsWith('/watch') || pathname.startsWith('/shorts'); // phones: no top bar, video goes edge to edge
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <UIHost>
      <ProgressStrip />
      <Banners />
      <Snowfall />
      <TopBar className={immersive ? 'hidden md:flex' : ''} />
      <Sidebar />
      <main className={cx('flex min-h-[calc(100dvh-3.5rem)] flex-col md:pl-[72px] xl:pl-[248px]', pathname.startsWith('/shorts') ? 'pb-0' : 'pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-10')}>
        <div className="flex-1"><Outlet /></div>
        {!pathname.startsWith('/shorts') && (
          <footer className="mt-10 border-t border-line px-4 py-6 text-xs text-mute md:px-6">
          <div className="mx-auto flex max-w-6xl flex-col gap-3">
            <p className="max-w-3xl leading-relaxed">
              <strong className="text-ink">TwiTube</strong> — Watch and upload videos, short clips, and community posts, and follow your favorite creators.
              Google Sign-In uses your name, email address, and profile photo solely to create and authenticate your TwiTube account.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
              <p>
                Built by <strong className="text-ink">Harsh Hublikar</strong>
              </p>
              <div className="flex flex-wrap items-center gap-4 font-semibold">
                <a href="https://github.com/aiharshh" target="_blank" rel="noreferrer" className="hover:text-ink underline underline-offset-4">GitHub</a>
                <a href="https://github.com/aiharshh/ovp-backend" target="_blank" rel="noreferrer" className="hover:text-ink underline underline-offset-4">Source Code</a>
                <a href="https://linkedin.com/in/harshhublikar/" target="_blank" rel="noreferrer" className="hover:text-ink underline underline-offset-4">LinkedIn</a>
                <a href="mailto:harshhublikar@gmail.com" className="hover:text-ink underline underline-offset-4">Contact</a>
                <Link to="/privacy" className="hover:text-ink underline underline-offset-4">Privacy Policy</Link>
                <Link to="/terms" className="hover:text-ink underline underline-offset-4">Terms of Service</Link>
              </div>
            </div>
          </div>
          </footer>
        )}
      </main>
      <BottomNav />
      <MiniPlayer />
    </UIHost>
  );
}
