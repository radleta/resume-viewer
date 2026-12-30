import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react-swc';

export default defineConfig(({ mode }) => ({
  // Relative asset URLs let another origin mount the same bundle via its manifest.
  base: loadEnv(mode, '.', 'BASE_URL').BASE_URL || './',
  build: {
    manifest: true,
    sourcemap: true,
    assetsInlineLimit: 0,
    // WebKit can retain a failed modulepreload across reloads. Native imports
    // let Retry fetch the missing view and its shared analysis module again.
    modulePreload: false,
  },
  resolve: { dedupe: ['react', 'react-dom'] },
  plugins: [react()],
}));
