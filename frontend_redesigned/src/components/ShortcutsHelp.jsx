import { Sheet } from './ui';

const GROUPS = [
  { title: 'Playback', rows: [
    ['Space or K', 'Play / pause'], ['J / Left', 'Back 10s / 5s'], ['L / Right', 'Forward 10s / 5s'],
    ['0 to 9', 'Jump to 0% to 90%'], ['M', 'Mute'], ['F', 'Fullscreen'], ['I', 'Minimise to mini player / expand'],
  ] },
  { title: 'Shorts', rows: [['Up / Down', 'Previous / next short'], ['L', 'Like'], ['Space', 'Play / pause'], ['M', 'Mute']] },
  { title: 'Go to', rows: [['/ or Ctrl+K', 'Search'], ['G then H', 'Home'], ['G then E', 'Explore'], ['G then S', 'Shorts'], ['G then F', 'Following'], ['G then L', 'Library'], ['G then U', 'Upload'], ['?', 'This list']] },
];

export default function ShortcutsHelp({ open, onClose }) {
  return (
    <Sheet open={open} onClose={onClose} title="Keyboard shortcuts" wide>
      <div className="grid gap-6 pb-2 md:grid-cols-2">
        {GROUPS.map((g) => (
          <div key={g.title}>
            <h3 className="mb-2 text-sm font-bold">{g.title}</h3>
            <dl className="space-y-1.5">
              {g.rows.map(([k, d]) => (
                <div key={k + d} className="flex items-center justify-between gap-3 text-sm">
                  <dt className="text-mute">{d}</dt>
                  <dd><kbd className="rounded-md border border-line bg-raised px-1.5 py-0.5 font-sans text-xs font-semibold">{k}</kbd></dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </Sheet>
  );
}
