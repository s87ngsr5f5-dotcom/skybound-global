import { defineConfig } from 'vite';

// Skybound Air 2.0 构建配置：相对路径部署，可直接挂在主站 /v2/ 子路径下
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2022',
    chunkSizeWarningLimit: 1800
  },
  server: { port: 5174, host: true }
});
