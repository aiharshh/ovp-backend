import { describe, it, expect, beforeAll, vi } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import App from '../src/App';
import { AuthProvider } from '../src/lib/auth';
import { PlayerProvider } from '../src/lib/player';
import { ToastProvider } from '../src/lib/toast';
import { api } from '../src/lib/api';

const iso = new Date(Date.now() - 86400000 * 3).toISOString();
const owner = { _id: 'u2', username: 'bob', fullName: 'Bob Builder', avatar: '', isSubscribed: false, subscribersCount: 10 };
const video = { _id: 'v1', title: 'Sample video title', description: 'desc #tag https://x.com', thumbnail: 'http://t/1.jpg', videoFile: 'http://v/1.mp4', duration: 95, views: 1200, createdAt: iso, isPublished: true, owner, likesCount: 3, isLiked: false };
const tweet = { _id: 't1', content: 'Hello community post', owner, createdAt: iso, updatedAt: iso, likesCount: 2 };
const me = { _id: 'u1', username: 'me', fullName: 'Me Myself', email: 'me@x.com', avatar: '', coverImage: '' };
const pl = { _id: 'p1', name: 'My Playlist', description: 'd', videos: [video, { ...video, _id: 'v2', title: 'Second video' }], totalVideos: 2, owner: me };
const paged = (docs) => ({ docs, totalDocs: docs.length, hasNextPage: false, page: 1 });

function route(config) {
  const u = config.url.replace(/^.*\/api\/v1/, '');
  if (config.method === 'post' && u.startsWith('/likes/toggle')) return { liked: true };
  if (config.method === 'post' && u.startsWith('/comments/')) return { _id: 'cNew', content: JSON.parse(config.data).content, createdAt: iso, updatedAt: iso, owner: 'u1' };
  if (config.method === 'post' && u.startsWith('/subscriptions')) return { subscribed: true };
  if (u.startsWith('/healthcheck')) return {};
  if (u.startsWith('/users/current-user')) return me;
  if (u.startsWith('/users/c/')) return { ...owner, _id: 'u2', channelsSubscribedToCount: 4, createdAt: iso, coverImage: '' };
  if (u.startsWith('/users/history')) return [video];
  if (u.startsWith('/feed')) return { feed: [{ ...video, type: 'video' }, { ...tweet, type: 'tweet' }], page: 1, hasNextPage: false };
  if (u.startsWith('/videos/')) return video;
  if (u.startsWith('/videos')) return paged([video, { ...video, _id: 'v2', title: 'Second video' }, { ...video, _id: 'v3', title: 'Third', duration: 20 }, { ...video, _id: 'v4', title: 'Fourth', duration: 30 }]);
  if (u.startsWith('/comments/')) return paged([{ _id: 'c1', content: 'Great comment', owner: me, likesCount: 1, isLiked: false, createdAt: iso, updatedAt: iso }]);
  if (u.startsWith('/tweets/user')) return [tweet];
  if (u.startsWith('/playlists/user')) return [pl];
  if (u.startsWith('/playlists/')) return pl;
  if (u.startsWith('/subscriptions/u')) return [{ subscribedChannel: owner }];
  if (u.startsWith('/likes/videos')) return [{ likedVideo: video }];
  if (u.startsWith('/dashboard/stats')) return { totalVideos: 2, totalViews: 99, totalLikes: 5, totalSubscribers: 7 };
  if (u.startsWith('/dashboard/videos')) return [video, { ...video, _id: 'v2', title: 'Private one', isPublished: false }];
  return {};
}

beforeAll(() => {
  localStorage.setItem('tt_access', 'a'); localStorage.setItem('tt_refresh', 'r');
  api.defaults.adapter = async (config) => ({ data: { statusCode: 200, data: route(config), success: true }, status: 200, statusText: 'OK', headers: {}, config });
  window.matchMedia = window.matchMedia || ((q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  window.IntersectionObserver = class { observe() {} disconnect() {} unobserve() {} };
  window.scrollTo = () => {};
  HTMLMediaElement.prototype.play = () => Promise.resolve();
  HTMLMediaElement.prototype.pause = () => {};
  HTMLMediaElement.prototype.load = () => {};
  globalThis.fetch = async () => ({ ok: true });
});

const cases = [
  ['/', /Sample video title/],
  ['/explore', /Explore/],
  ['/explore?q=sample', /Results for/],
  ['/shorts', /Third/],
  ['/posts', /Hello community post/],
  ['/watch/v1', /Sample video title/],
  ['/watch/v1?list=p1', /My Playlist/],
  ['/c/bob', /Bob Builder/],
  ['/c/bob/shorts', /Bob Builder/],
  ['/c/bob/posts', /Hello community post/],
  ['/c/bob/playlists', /My Playlist/],
  ['/c/bob/about', /Followers/],
  ['/following', /Following/],
  ['/library', /Me Myself/],
  ['/library/liked', /Sample video title/],
  ['/library/playlists', /My Playlist/],
  ['/playlist/p1', /Play all/],
  ['/studio', /Your videos/],
  ['/upload', /Choose a video/],
  ['/settings', /Appearance/],
  ['/login', /Welcome back/],
  ['/register', /Create your account/],
  ['/forgot-password', /Forgot password/],
  ['/reset-password?token=demo', /Set new password/],
  ['/privacy', /Privacy Policy/],
  ['/terms', /Terms of Service/],
  ['/nope', /does not exist/],
];

describe('every page renders with API data', () => {
  for (const [path, text] of cases) {
    it(path, async () => {
      const errors = [];
      const spy = vi.spyOn(console, 'error').mockImplementation((...a) => errors.push(a.join(' ')));
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      render(
        <QueryClientProvider client={qc}><MemoryRouter initialEntries={[path]}><ToastProvider><AuthProvider><PlayerProvider><App /></PlayerProvider></AuthProvider></ToastProvider></MemoryRouter></QueryClientProvider>
      );
      await waitFor(() => expect(screen.getAllByText(text).length).toBeGreaterThan(0), { timeout: 4000 });
      spy.mockRestore();
      const real = errors.filter((e) => !/not wrapped in act|Warning: An update/.test(e));
      expect(real, real.join('\n')).toEqual([]);
      cleanup();
    });
  }
});


import { fireEvent } from '@testing-library/react';
const mount = (path) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={[path]}><ToastProvider><AuthProvider><PlayerProvider><App /></PlayerProvider></AuthProvider></ToastProvider></MemoryRouter></QueryClientProvider>);
};

describe('interactions', () => {
  it('video moves into the mini player when you leave the Watch page, and closes', async () => {
    mount('/watch/v1');
    await waitFor(() => expect(document.querySelector('.player-host video')).toBeTruthy());
    const el = document.querySelector('video');
    await waitFor(() => expect(el.getAttribute('src')).toBe('http://v/1.mp4'));
    fireEvent.click(screen.getAllByLabelText('TwiTube home')[0]);
    await waitFor(() => expect(screen.getByLabelText('Mini player')).toBeTruthy());
    expect(document.querySelector('[aria-label="Mini player"] video')).toBe(el);       // same element, never recreated
    fireEvent.click(screen.getByLabelText('Close mini player'));
    await waitFor(() => expect(screen.queryByLabelText('Mini player')).toBeNull());
    cleanup();
  });

  it('like button toggles and count updates', async () => {
    mount('/watch/v1');
    const btn = await screen.findByLabelText(/Like \(3\)/);
    fireEvent.click(btn);
    await waitFor(() => expect(screen.getByLabelText(/Unlike \(4\)/)).toBeTruthy());
    cleanup();
  });

  it('posting a comment adds it to the list', async () => {
    mount('/watch/v1');
    const box = await screen.findByLabelText('Add a comment');
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: 'brand new comment' } });
    fireEvent.click(await screen.findByText('Comment', { selector: 'button' }));
    await waitFor(() => expect(screen.getAllByText('brand new comment').length).toBeGreaterThan(0));
    cleanup();
  });

  it('keyboard: "/" opens search, "?" opens help, "g" then "e" goes to Explore', async () => {
    mount('/');
    await screen.findAllByText(/Sample video title/);
    fireEvent.keyDown(document.body, { key: '/' });
    expect(await screen.findByRole('dialog', { name: 'Search' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Search' })).toBeNull());
    fireEvent.keyDown(document.body, { key: '?' });
    expect(await screen.findByText('Keyboard shortcuts')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.keyDown(document.body, { key: 'g' });
    fireEvent.keyDown(document.body, { key: 'e' });
    await screen.findByText('What people are watching right now.');
    cleanup();
  });

  it('search overlay finds videos and navigates', async () => {
    mount('/');
    fireEvent.keyDown(document.body, { key: '/' });
    const input = await screen.findByLabelText('Search videos');
    fireEvent.change(input, { target: { value: 'sample' } });
    fireEvent.submit(input.closest('form'));
    await screen.findByText(/Results for/);
    cleanup();
  });

  it('guest is asked to sign in for protected pages', async () => {
    localStorage.clear();
    mount('/studio');
    await screen.findByText('Manage your videos');
    cleanup();
  });
});
