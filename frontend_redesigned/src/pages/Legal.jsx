import { Link } from 'react-router-dom';
import { useTitle } from '../lib/hooks';

const SECTIONS = {
  privacy: {
    title: 'Privacy Policy',
    updated: 'December 26, 2026',
    intro: 'This Privacy Policy explains how TwiTube ("we", "our", "us") collects, uses, and protects your information when you use our website at https://ovp-backend.vercel.app.',
    items: [
      {
        heading: '1. Information We Collect',
        body: 'When you create an account or sign in (including via Google Sign-In), we collect your name, email address, username, and profile picture. When you use TwiTube, we also store the videos, thumbnails, posts, comments, likes, playlists, and subscriptions you create.',
      },
      {
        heading: '2. How We Use Your Information',
        body: 'We use your account information solely to authenticate you, display your public creator profile, deliver video and community features, and keep the platform secure. We do not sell your personal data or share your Google account data with third-party advertisers.',
      },
      {
        heading: '3. Cookies & Local Storage',
        body: 'TwiTube uses authentication cookies/tokens to keep you signed in and basic privacy-friendly analytics (such as Vercel Analytics and Speed Insights) to monitor performance and reliability.',
      },
      {
        heading: '4. Media & Storage',
        body: 'Uploaded videos, thumbnails, and profile images are stored securely using cloud object storage (AWS S3 / Cloudinary) so they can be streamed reliably.',
      },
      {
        heading: '5. Your Rights & Contact',
        body: 'You can update your profile details in Settings or delete your uploaded videos and posts at any time from Studio. For account deletion or privacy questions, contact harshhublikar@gmail.com.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    updated: 'December 26, 2026',
    intro: 'By accessing or using TwiTube (https://ovp-backend.vercel.app), you agree to these Terms of Service.',
    items: [
      {
        heading: '1. Your Account',
        body: 'You are responsible for keeping your account credentials secure and for any activity under your account. You must provide accurate information when registering or signing in.',
      },
      {
        heading: '2. Content You Upload',
        body: 'You retain ownership of the videos, thumbnails, and posts you upload to TwiTube. By posting public content, you grant TwiTube a non-exclusive license to host, stream, and display that content on the platform.',
      },
      {
        heading: '3. Acceptable Use',
        body: 'Do not upload illegal content, copyrighted material you do not have rights to share, spam, malware, or abusive/harassing content. We may remove content or suspend accounts that violate these rules.',
      },
      {
        heading: '4. Service Availability',
        body: 'TwiTube is provided "as is" without warranties of uninterrupted availability. Features may evolve or change over time.',
      },
      {
        heading: '5. Contact',
        body: 'Questions about these terms? Reach out at harshhublikar@gmail.com.',
      },
    ],
  },
};

export default function Legal({ mode }) {
  const doc = SECTIONS[mode] || SECTIONS.privacy;
  const other = mode === 'terms' ? { to: '/privacy', label: 'Privacy Policy' } : { to: '/terms', label: 'Terms of Service' };
  useTitle(doc.title);

  return (
    <div className="page max-w-3xl">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-title text-3xl md:text-4xl">{doc.title}</h1>
          <p className="mt-1 text-sm text-mute">Last updated: {doc.updated}</p>
        </div>
        <Link to={other.to} className="text-sm font-semibold text-ink underline underline-offset-4">
          Read {other.label}
        </Link>
      </div>

      <div className="panel space-y-6 p-6 md:p-8">
        <p className="text-sm leading-relaxed text-ink/90">{doc.intro}</p>
        {doc.items.map((item) => (
          <section key={item.heading} className="space-y-1.5">
            <h2 className="font-title text-lg">{item.heading}</h2>
            <p className="text-sm leading-relaxed text-mute">{item.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
