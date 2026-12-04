import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { Avatar } from './ui';

const channels = [
  { to: '/', label: 'explore', group: 'FEEDS' },
  { to: '/?tab=following', label: 'following', group: 'FEEDS', auth: true },
  { to: '/library', label: 'library', group: 'WORKSPACE' },
  { to: '/studio', label: 'studio', group: 'WORKSPACE' },
  { to: '/upload', label: 'upload-studio', group: 'WORKSPACE' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const nav_ = useNavigate();
  const loc = useLocation();
  const [q, setQ] = useState('');

  const search = (e) => {
    e.preventDefault();
    nav_(q.trim() ? `/?q=${encodeURIComponent(q.trim())}` : '/');
  };

  const currentChannel =
    loc.pathname === '/library' ? 'library'
    : loc.pathname === '/studio' ? 'studio'
    : loc.pathname === '/upload' ? 'upload-studio'
    : loc.pathname === '/settings' ? 'settings'
    : loc.pathname.startsWith('/watch') ? 'watch-room'
    : loc.pathname.startsWith('/c/') ? 'channel'
    : loc.search.includes('tab=following') ? 'following'
    : 'explore';

  return (
    <div className="flex h-screen overflow-hidden bg-ink-800 text-mist">
      {/* 1. Far-Left Discord Server Rail (72px) */}
      <aside className="hidden w-[72px] shrink-0 flex-col items-center gap-2 bg-ink-950 py-3 sm:flex">
        <Link
          to="/"
          title="TwiTube Home"
          className="grid h-12 w-12 place-items-center rounded-2xl bg-discord-blurple text-white transition-all hover:rounded-xl"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current"><path d="M8 5.14v14l11-7-11-7Z" /></svg>
        </Link>

        <div className="my-1 h-[2px] w-8 rounded-full bg-ink-700" />

        <NavLink
          to="/"
          title="Explore"
          className={({ isActive }) =>
            `grid h-12 w-12 place-items-center transition-all ${
              isActive && !loc.search.includes('tab=following')
                ? 'rounded-2xl bg-discord-blurple text-white'
                : 'rounded-[24px] bg-ink-800 text-[#dbdee1] hover:rounded-2xl hover:bg-discord-blurple hover:text-white'
            }`
          }
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5 stroke-current" fill="none" strokeWidth="2"><circle cx="12" cy="12" r="9" /><polygon points="16 8 14 14 8 16 10 10 16 8" /></svg>
        </NavLink>

        <NavLink
          to="/library"
          title="Library"
          className={({ isActive }) =>
            `grid h-12 w-12 place-items-center transition-all ${
              isActive
                ? 'rounded-2xl bg-discord-blurple text-white'
                : 'rounded-[24px] bg-ink-800 text-[#dbdee1] hover:rounded-2xl hover:bg-discord-blurple hover:text-white'
            }`
          }
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5 stroke-current" fill="none" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h10" /></svg>
        </NavLink>

        <NavLink
          to="/studio"
          title="Creator Studio"
          className={({ isActive }) =>
            `grid h-12 w-12 place-items-center transition-all ${
              isActive
                ? 'rounded-2xl bg-discord-blurple text-white'
                : 'rounded-[24px] bg-ink-800 text-[#dbdee1] hover:rounded-2xl hover:bg-discord-blurple hover:text-white'
            }`
          }
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5 stroke-current" fill="none" strokeWidth="2"><path d="M3 3v18h18M7 14l4-4 4 4 5-5" /></svg>
        </NavLink>

        <NavLink
          to="/upload"
          title="Upload Video"
          className={({ isActive }) =>
            `grid h-12 w-12 place-items-center transition-all ${
              isActive
                ? 'rounded-2xl bg-discord-green text-white'
                : 'rounded-[24px] bg-ink-800 text-discord-green hover:rounded-2xl hover:bg-discord-green hover:text-white'
            }`
          }
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6 stroke-current" fill="none" strokeWidth="2.2"><path d="M12 5v14M5 12h14" /></svg>
        </NavLink>
      </aside>

      {/* 2. Discord Channel Sidebar (240px) */}
      <aside className="hidden w-60 shrink-0 flex-col bg-ink-900 md:flex">
        <div className="flex h-12 items-center justify-between border-b border-ink-950/80 px-4 shadow-sm">
          <Link to="/" className="font-semibold tracking-tight text-white">TwiTube HQ</Link>
          <span className="rounded bg-discord-blurple/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#99aab5]">v1.1</span>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-2 py-3">
          {['FEEDS', 'WORKSPACE'].map((group) => (
            <div key={group}>
              <p className="mb-1 px-2 text-[11px] font-bold uppercase tracking-wider text-[#949ba4]">{group}</p>
              <div className="space-y-0.5">
                {channels
                  .filter((c) => c.group === group && (!c.auth || user))
                  .map((c) => {
                    const active = currentChannel === c.label;
                    return (
                      <Link
                        key={c.to}
                        to={c.to}
                        className={`flex items-center gap-2 rounded px-2 py-1.5 text-[15px] font-medium transition ${
                          active
                            ? 'bg-[#404249] text-white'
                            : 'text-[#949ba4] hover:bg-[#35373c] hover:text-[#dbdee1]'
                        }`}
                      >
                        <span className="text-lg font-normal text-[#80848e]">#</span>
                        <span>{c.label}</span>
                      </Link>
                    );
                  })}
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Discord User Status Bar */}
        <div className="flex h-[52px] items-center justify-between gap-2 bg-discord-dock px-2.5">
          {user ? (
            <>
              <Link to={`/c/${user.username}`} className="flex min-w-0 items-center gap-2 rounded p-1 hover:bg-ink-700/60">
                <div className="relative">
                  <Avatar src={user.avatar} name={user.fullName || user.username} size={32} />
                  <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-discord-dock bg-discord-green" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold leading-tight text-white">{user.fullName || user.username}</p>
                  <p className="truncate text-[11px] leading-tight text-[#949ba4]">@{user.username}</p>
                </div>
              </Link>
              <div className="flex items-center gap-1">
                <Link to="/settings" title="Settings" className="rounded p-1.5 text-[#b5bac1] hover:bg-ink-700 hover:text-white">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 stroke-current" fill="none" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" /></svg>
                </Link>
                <button onClick={logout} title="Log out" className="rounded p-1.5 text-[#b5bac1] hover:bg-ink-700 hover:text-discord-red">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 stroke-current" fill="none" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
                </button>
              </div>
            </>
          ) : (
            <Link to="/login" className="btn btn-grad w-full !py-1.5 text-xs">Sign in to TwiTube</Link>
          )}
        </div>
      </aside>

      {/* 3. Discord Main Stage (#313338) */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Channel Header */}
        <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-ink-950/80 bg-ink-800 px-4 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="text-xl font-normal text-[#80848e]">#</span>
            <h1 className="text-[15px] font-semibold text-white">{currentChannel}</h1>
          </div>

          <div className="flex items-center gap-3">
            <form onSubmit={search} className="relative w-44 sm:w-64">
              <input
                className="w-full rounded bg-ink-950 px-2.5 py-1 text-xs text-mist placeholder:text-[#949ba4] focus:outline-none focus:ring-1 focus:ring-discord-blurple"
                placeholder="Search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search videos"
              />
              <svg viewBox="0 0 24 24" className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 stroke-[#949ba4]" fill="none" strokeWidth="2">
                <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
              </svg>
            </form>
            {!user && (
              <Link to="/login" className="btn btn-grad !py-1 !px-3 text-xs md:hidden">Sign in</Link>
            )}
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 overflow-y-auto px-4 pb-20 pt-5 md:px-6 md:pb-8">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-ink-950 bg-ink-900 py-2 md:hidden">
        {[['/', 'Explore'], ['/library', 'Library'], ['/studio', 'Studio'], ['/upload', 'Upload']].map(([to, label]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `px-3 py-1 text-xs font-medium ${isActive ? 'text-white' : 'text-[#949ba4]'}`}>{label}</NavLink>
        ))}
      </nav>
    </div>
  );
}

export function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return (
    <div className="mx-auto mt-20 max-w-sm rounded-lg border border-ink-950 bg-ink-900 p-8 text-center shadow-xl">
      <p className="text-lg font-semibold text-white">Channel Locked</p>
      <p className="mt-1 text-sm text-[#949ba4]">Sign in to TwiTube to access this channel.</p>
      <Link to="/login" className="btn btn-grad mt-5 w-full">Sign in</Link>
    </div>
  );
  return children;
}
