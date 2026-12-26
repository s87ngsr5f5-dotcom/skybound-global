import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDistDir = path.resolve(__dirname, '../dist');

/**
 * 本地開發與預覽時，將 /draco/*、/models/*、/taipei-city/* 無縫回退至倉庫根目錄 dist/，
 * 避免將數十 MB 的高精度 Draco GLB 與台北 9.7 萬棟 OSM 城市瓦片重複複製雙份，且保證與線上路徑 100% 一致。
 */
function sharedRootDistAssetsPlugin(): Plugin {
  const mimeMap: Record<string, string> = {
    '.glb': 'model/gltf-binary',
    '.json': 'application/json; charset=utf-8',
    '.wasm': 'application/wasm',
    '.js': 'application/javascript; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp'
  };

  const attachMiddleware = (middlewares: {
    use: (fn: (req: { url?: string }, res: { setHeader(k: string, v: string): void; end(b: Buffer): void }, next: () => void) => void) => void;
  }) => {
    middlewares.use((req, res, next) => {
      const rawUrl = (req.url || '').split('?')[0];
      if (!/^\/(draco|models|taipei-city)\//.test(rawUrl)) {
        next();
        return;
      }
      const rel = decodeURIComponent(rawUrl).replace(/^\/+/, '');
      const localPublic = path.resolve(__dirname, 'public', rel);
      if (fs.existsSync(localPublic) && fs.statSync(localPublic).isFile()) {
        next();
        return;
      }
      const sharedFile = path.resolve(rootDistDir, rel);
      if (sharedFile.startsWith(rootDistDir) && fs.existsSync(sharedFile) && fs.statSync(sharedFile).isFile()) {
        const ext = path.extname(sharedFile).toLowerCase();
        if (mimeMap[ext]) res.setHeader('Content-Type', mimeMap[ext]);
        res.setHeader('Cache-Control', 'public, max-age=3600');
        res.end(fs.readFileSync(sharedFile));
        return;
      }
      next();
    });
  };

  return {
    name: 'skybound-shared-root-dist-assets',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    }
  };
}

export default defineConfig({
  base: './',
  plugins: [sharedRootDistAssetsPlugin()],
  build: {
    outDir: 'dist',
    target: 'es2022',
    chunkSizeWarningLimit: 1800
  },
  server: { port: 5174, host: true }
});
