import posthog from 'posthog-js';

const KEY = import.meta.env.VITE_POSTHOG_KEY;
const HOST = import.meta.env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com';
let ready = false;

if (KEY && typeof window !== 'undefined' && import.meta.env.MODE !== 'test') {
  posthog.init(KEY, {
    api_host: HOST,
    person_profiles: 'identified_only',
    capture_pageview: false,
    capture_pageleave: true,
  });
  ready = true;
}

export function trackPage(path) {
  if (!ready) return;
  posthog.capture('$pageview', { $current_url: `${window.location.origin}${path}` });
}

export function identifyUser(user) {
  if (!ready) return;
  if (user?._id) {
    posthog.identify(user._id, { username: user.username, fullName: user.fullName });
  } else {
    posthog.reset();
  }
}

export function trackEvent(name, props) {
  if (!ready) return;
  posthog.capture(name, props);
}
