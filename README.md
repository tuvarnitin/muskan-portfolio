# Muskan — The Art of Imperfection

Next.js (App Router) · TypeScript strict · Tailwind v4 · Motion · GSAP + ScrollTrigger · SVG · Canvas.

    npm install && npm run dev      # http://localhost:3000
    npm run build && npm start

## Make it Muskan's
- Copy, bio and social links: `lib/site.ts` (empty social hrefs are hidden).
- Artwork: `data/artworks.ts` + files in `public/artworks/` (current entries are labelled placeholders).
- Portrait line art used in the intro, hero, About, Process and Compare sections: `components/PortraitSVG.tsx` (placeholder; swap for real stage scans).
- Contact form: set `NEXT_PUBLIC_CONTACT_ENDPOINT` (e.g. a Formspree URL). Until then the form says plainly that nothing was sent.

## Drawing-stage images

The five portrait stages (Process morph + Pencil-versus-finished slider) live in `public-src/process/stage-1..5.png` (1 = rough construction, 5 = finished). To swap them, replace those files (keep them the same aspect ratio) and run `npm run process-images`. It writes optimized, content-hashed AVIF/WebP and `lib/process-stages.json`.
