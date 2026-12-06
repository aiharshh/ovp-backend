# TwiTube frontend (React + Vite + Tailwind + Three.js)

    npm install
    npm run dev          # http://localhost:5173

- Dev requests go to `/api/v1`; Vite proxies them to `VITE_PROXY_TARGET` (see `.env`). Use `http://localhost:8000` for your local backend.
- Production build: set `VITE_API_URL=https://<your-backend>/api/v1`, run `npm run build`, deploy `dist/`.
- Shortcuts: `Ctrl/Cmd+K` or `/` opens the quick switcher.
- Read `BACKEND_REVIEW.md` (in the zip root) for backend issues; several are worked around in this frontend.
