import { useLocation } from 'react-router-dom';

const FLAKES = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  left: ((i * 37 + 11) % 98) + 1,
  size: (i % 4) + 3,
  dur: 9 + (i % 7) * 1.4,
  delay: -((i * 1.7) % 12),
  drift: (i % 2 === 0 ? 1 : -1) * (12 + (i % 4) * 8),
  opacity: 0.3 + (i % 4) * 0.14,
}));

function isHolidaySeason() {
  const now = new Date();
  const m = now.getMonth(); // 0 = Jan, 11 = Dec
  const d = now.getDate();
  return (m === 11 && d >= 20) || (m === 0 && d <= 5);
}

const CSS = `
@keyframes tt-snowfall {
  0% { transform: translate3d(0, -12px, 0); }
  50% { transform: translate3d(var(--drift, 16px), 50vh, 0); }
  100% { transform: translate3d(0, 105vh, 0); }
}
.tt-snowflake {
  position: fixed;
  top: -12px;
  border-radius: 9999px;
  pointer-events: none;
  will-change: transform;
  animation: tt-snowfall linear infinite;
}
`;

/* Self-contained snowfall plugin: delete this file + its 1-line import in Layout.jsx to remove. */
export default function Snowfall() {
  const { pathname } = useLocation();
  if (!isHolidaySeason() || pathname.startsWith('/shorts')) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden" aria-hidden="true">
      <style>{CSS}</style>
      {FLAKES.map((f) => (
        <span
          key={f.id}
          className="tt-snowflake bg-white/80 shadow-[0_0_6px_rgba(255,255,255,0.45)]"
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            animationDuration: `${f.dur}s`,
            animationDelay: `${f.delay}s`,
            '--drift': `${f.drift}px`,
          }}
        />
      ))}
    </div>
  );
}

