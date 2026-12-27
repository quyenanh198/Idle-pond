import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

const MIME_TYPES: Record<string, string> = {
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

/**
 * Serves <root>/art/* directly in dev mode and copies art/zen-garden/* into
 * <outDir>/art/zen-garden/* during production build so binaries stay single-sourced.
 */
function zenGardenArtPlugin(): Plugin {
  const artRoot = path.resolve(__dirname, 'art');
  let distArtTarget = '';
  const srcArtDir = path.resolve(__dirname, 'art', 'zen-garden');

  return {
    name: 'zen-garden-art-assets',
    configResolved(config) {
      distArtTarget = path.resolve(config.root, config.build.outDir, 'art', 'zen-garden');
    },
    configureServer(server) {
      server.middlewares.use('/art', (req, res, next) => {
        const reqUrl = (req.url || '').split('?')[0];
        const safeRel = path.normalize(reqUrl).replace(/^(\.\.(\/|\\|$))+/, '');
        const filePath = path.join(artRoot, safeRel);
        if (!filePath.startsWith(artRoot) || !fs.existsSync(filePath)) {
          return next();
        }
        const stat = fs.statSync(filePath);
        if (!stat.isFile()) return next();
        const ext = path.extname(filePath).toLowerCase();
        res.setHeader(
          'Content-Type',
          MIME_TYPES[ext] || 'application/octet-stream',
        );
        fs.createReadStream(filePath).pipe(res);
      });
    },
    closeBundle() {
      if (!fs.existsSync(srcArtDir)) return;
      fs.mkdirSync(distArtTarget, { recursive: true });
      const skipFiles = new Set(['desktop.webp', 'mobile.webp', 'panels.webp', 'README.md']);
      for (const name of fs.readdirSync(srcArtDir)) {
        if (skipFiles.has(name)) continue;
        const src = path.join(srcArtDir, name);
        const dst = path.join(distArtTarget, name);
        if (fs.statSync(src).isFile()) {
          fs.copyFileSync(src, dst);
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), zenGardenArtPlugin()],
  build: { target: 'es2022' },
});
