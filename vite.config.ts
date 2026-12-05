import fs from 'fs';
import path from 'path';
import { defineConfig, Plugin } from 'vite';

/**
 * The game loads its images by URL at runtime (Phaser loader), so Vite does not
 * know about them. This copies the runtime assets into dist/ on build.
 * The original high-resolution card artwork (assets/*.png) is skipped: the game
 * uses the optimized sprites in assets/cards/.
 */
const RUNTIME_ASSETS = ['tela', 'assets/cards', 'assets/sprites', 'assets/menu_full.png', 'assets/fundo.jpg', 'assets/gamemusic.mp3'];

function copyRuntimeAssets(): Plugin {
  return {
    name: 'copy-runtime-assets',
    apply: 'build',
    closeBundle() {
      for (const item of RUNTIME_ASSETS) {
        const src = path.resolve(__dirname, item);
        const dest = path.resolve(__dirname, 'dist', item);
        fs.cpSync(src, dest, { recursive: true });
      }
    },
  };
}

export default defineConfig({
  // relative paths: the game works from any folder/host (Surge, Vercel, artifact...)
  base: './',
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
  plugins: [copyRuntimeAssets()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
});
