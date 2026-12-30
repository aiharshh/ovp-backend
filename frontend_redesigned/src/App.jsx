import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { trackPage } from './lib/analytics';
import Layout from './components/Layout';
import Protected from './components/Protected';
import { Spinner } from './components/ui';
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";

// Each page is its own chunk, so the first load only downloads what the first screen needs.
const Home = lazy(() => import('./pages/Home'));
const Explore = lazy(() => import('./pages/Explore'));
const Shorts = lazy(() => import('./pages/Shorts'));
const Posts = lazy(() => import('./pages/Posts'));
const Watch = lazy(() => import('./pages/Watch'));
const Channel = lazy(() => import('./pages/Channel'));
const Following = lazy(() => import('./pages/Following'));
const Library = lazy(() => import('./pages/Library'));
const Playlist = lazy(() => import('./pages/Playlist'));
const Studio = lazy(() => import('./pages/Studio'));
const Upload = lazy(() => import('./pages/Upload'));
const Settings = lazy(() => import('./pages/Settings'));
const Auth = lazy(() => import('./pages/Auth'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const Legal = lazy(() => import('./pages/Legal'));
const NotFound = lazy(() => import('./pages/NotFound'));

const Loading = () => <div className="grid min-h-[60dvh] place-items-center text-mute"><Spinner size={28} /></div>;

function RouteTracker() {
  const { pathname, search } = useLocation();
  useEffect(() => { trackPage(pathname + search); }, [pathname, search]);
  return null;
}

export default function App() {
  return (
    <>
    <RouteTracker />
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="login" element={<Auth mode="login" />} />
        <Route path="register" element={<Auth mode="register" />} />
        <Route path="forgot-password" element={<ResetPassword mode="forgot" />} />
        <Route path="reset-password" element={<ResetPassword mode="reset" />} />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="explore" element={<Explore />} />
          <Route path="shorts" element={<Shorts />} />
          <Route path="posts" element={<Posts />} />
          <Route path="watch/:id" element={<Watch />} />
          <Route path="c/:username/:tab?" element={<Channel />} />
          <Route path="playlist/:id" element={<Playlist />} />
          <Route path="following" element={<Protected title="Follow your favourite creators" text="Sign in to see new videos and posts from the channels you follow."><Following /></Protected>} />
          <Route path="library/:tab?" element={<Protected title="Your library lives here" text="Sign in to see your history, liked videos and playlists."><Library /></Protected>} />
          <Route path="studio" element={<Protected title="Manage your videos" text="Sign in to upload, edit and track your videos."><Studio /></Protected>} />
          <Route path="upload" element={<Protected title="Share a video" text="Sign in to upload your first video."><Upload /></Protected>} />
          <Route path="settings" element={<Protected title="Your settings"><Settings /></Protected>} />
          <Route path="privacy" element={<Legal mode="privacy" />} />
          <Route path="terms" element={<Legal mode="terms" />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
      <Analytics /> <SpeedInsights />
    </>
  );
}
