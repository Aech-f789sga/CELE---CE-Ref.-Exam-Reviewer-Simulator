import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

function bookletImagesPlugin(): Plugin {
  const VIRTUAL_PREFIX = '\0booklet-img:';
  const publicImagesDir = path.resolve(__dirname, 'public/images');

  const makeSvgFallback = (label: string) => {
    const safe = label.replace(/[<>&"']/g, '');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="240" viewBox="0 0 640 240"><rect width="640" height="240" rx="12" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/><text x="320" y="112" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="600" fill="#334155">Booklet Scan Reference</text><text x="320" y="138" text-anchor="middle" font-family="monospace" font-size="12" fill="#64748b">${safe}</text></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  };

  return {
    name: 'booklet-images-fallback',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!importer) return null;
      if (!/(?:^|\/)images\/.+\.(png|jpe?g|webp|gif|svg)$/i.test(source)) return null;
      const resolved = path.resolve(path.dirname(importer), source);
      if (fs.existsSync(resolved)) return null;

      const idx = source.indexOf('images/');
      const relFromImages = idx >= 0 ? source.slice(idx + 'images/'.length) : path.basename(source);
      const publicCandidate = path.join(publicImagesDir, relFromImages);
      if (fs.existsSync(publicCandidate)) {
        return `${VIRTUAL_PREFIX}pub:/images/${relFromImages}`;
      }
      return `${VIRTUAL_PREFIX}svg:${relFromImages}`;
    },
    load(id) {
      if (!id.startsWith(VIRTUAL_PREFIX)) return null;
      const payload = id.slice(VIRTUAL_PREFIX.length);
      if (payload.startsWith('pub:')) {
        return `export default ${JSON.stringify(payload.slice(4))};`;
      }
      if (payload.startsWith('svg:')) {
        return `export default ${JSON.stringify(makeSvgFallback(payload.slice(4)))};`;
      }
      return null;
    },
  };
}

function changelogDataPlugin(): Plugin {
  const VIRTUAL_ID = '\0changelog-data';
  const publicChangelogPath = path.resolve(__dirname, 'public/changelog.json');

  return {
    name: 'changelog-data-module',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!importer) return null;
      if (
        source.endsWith('public/changelog.json') &&
        path.resolve(path.dirname(importer), source) === publicChangelogPath
      ) {
        return VIRTUAL_ID;
      }
      return null;
    },
    load(id) {
      if (id !== VIRTUAL_ID) return null;
      this.addWatchFile(publicChangelogPath);
      const raw = fs.readFileSync(publicChangelogPath, 'utf-8');
      return `export default ${raw};`;
    },
  };
}

export default defineConfig({
  plugins: [
    bookletImagesPlugin(),
    changelogDataPlugin(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: [
        'pice-logo.png',
        'favicon.svg',
        'apple-touch-icon.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'pwa-maskable-512x512.png',
      ],
      manifest: {
        name: 'Remix CE Board Exam Reviewer & Simulator',
        short_name: 'CE Board Reviewer',
        description:
          'Philippine Civil Engineering Licensure Exam (CELE) Reviewer & Simulator covering MSTC, HPGE, and PSAD.',
        theme_color: '#0b1120',
        background_color: '#0b1120',
        display: 'standalone',
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        /*
         * `jpg` is deliberately absent from the first pattern. `src/images/**`
         * holds about 2,900 exam-booklet scans — 372 MB once Vite has emitted
         * them into `assets/` — and a bare `jpg` turns a 40 MB precache into a
         * 414 MB one that the service worker tries to download on first visit.
         * Those scans are loaded on demand when a paper is opened.
         *
         * The two panel sets are the exception: they belong to by-topic drills,
         * which are meant to work offline, and they are small (3 MB + 6 MB).
         */
        globPatterns: [
          '**/*.{js,css,html,svg,png,webp,woff2}',
          'images/strength/*.jpg',
          'images/hydraulics/*.jpg',
          'images/probastat/*.jpg',
        ],
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        /*
         * Without this the new worker activates but leaves the page it is
         * replacing unclaimed, so `controllerchange` never fires in that page.
         * The update prompt waits for exactly that event to reload, which is
         * why an installed window could sit on "Updating…" indefinitely while
         * the same build updated fine in a browser tab. Claiming is still
         * gated on the learner pressing Update, because `skipWaiting` is.
         */
        clientsClaim: true,
      },
    }),
  ],
  server: {
    port: 3000,
    host: '0.0.0.0',
    allowedHosts: true,
    hmr: false,
  },
  build: {
    chunkSizeWarningLimit: 2000,
  },
});
