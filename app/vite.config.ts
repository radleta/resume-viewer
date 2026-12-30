import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react-swc';

export default defineConfig(({ mode }) => ({
  // Relative asset URLs let another origin mount the same bundle via its manifest.
  base: loadEnv(mode, '.', 'BASE_URL').BASE_URL || './',
  build: { manifest: true, sourcemap: true, assetsInlineLimit: 0 },
  resolve: { dedupe: ['react', 'react-dom'] },
  plugins: [react()],
}));
