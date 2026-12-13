# TwiTube frontend (redesigned)

React 18 + Vite + Tailwind 3 + TanStack Query. Mobile-first, installable (PWA), works on phones and laptops.
This folder is separate from your old `frontend/` folder. Nothing in the old one was touched.

## Run it

```bash
cd frontend_redesigned
npm install
npm run dev        # opens on http://localhost:5173 and also on your Wi-Fi address, so you can test on your phone
npm run build      # production build into dist/
npm test           # 27 checks: every page renders, mini player, like, comment, search, shortcuts
```

In development the browser calls `/api/v1` and Vite forwards it to your backend (see `vite.config.js`),
so there is no CORS to fight. Change the target in `.env` (copy `.env.example`) if you run the backend locally.

## Deploy (Vercel or Netlify)

1. Set the environment variable `VITE_API_URL=https://twitube-backend-0o2g.onrender.com/api/v1`.
2. On the backend (Render) set `CORS_ORIGIN` to your exact site URL, for example `https://twitube.vercel.app`.
   A `*` does not work with the current `app.js` (details in `BACKEND_REVIEW.md`, section 1.2).
3. `vercel.json` / `public/_redirects` already make page refreshes work (single page app fallback).

## What is inside

```
src/
  lib/          api (token refresh), auth, queries (all data hooks), player (shared video), theme,
                storage (watch progress, recent searches), shortcuts, pwa, toast
  components/   Layout (top bar, sidebar, bottom tabs), VideoCard, PostCard, Comments, Like,
                SubscribeButton, SaveToPlaylist, SearchOverlay, MiniPlayer, ui (Sheet, Menu, Tabs...)
  pages/        Home, Explore, Shorts, Watch, Channel, Following, Library, Playlist,
                Studio, Upload, Settings, Auth, NotFound
public/         manifest, service worker, icons
tests/          smoke + interaction tests (jsdom, fake API)
```

## Features

- **Phones**: bottom tab bar with a Create button, bottom sheets instead of pop-ups, the player sticks to the top of the Watch page while you read comments, safe-area padding for notches.
- **Laptops**: sidebar, wide search, Up next column, keyboard shortcuts (press `?`).
- **Mini player**: leave a video and it keeps playing in a small player (it is the same `<video>` element, moved, never reloaded).
- **Shorts**: full-screen swipe feed (arrow keys on desktop). The backend has no "short" flag, so videos up to 2 minutes are used; if there are fewer than 3, the shortest videos are shown.
- **Continue watching** and resume position are stored on the device (no backend needed).
- **Edit and delete** your comments, posts and playlists. Autoplay next video, playlist play-through.
- **Install app**: Chrome/Android show an Install button; on iPhone use Share, then Add to Home Screen.
- **Upload**: direct-to-S3 with progress and cancel, thumbnail frame picker. If the server has no S3 configured it falls back to the normal upload (max 100 MB).
- **Light, dark and automatic theme.**

## Things to know

- I could not open a real browser or phone in my environment. The code compiles, and the tests render every page and exercise the main flows against fake data, but please click through it on your phone and tell me what feels off.
- A few features are limited by the backend (post likes are remembered on the device, history order, playlists hiding your private videos). Each one is explained with the fix in `BACKEND_REVIEW.md`.
- Tokens are kept in `localStorage` (works across domains and on Safari). The review file discusses the trade-off.
