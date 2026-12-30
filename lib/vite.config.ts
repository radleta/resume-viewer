import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
export default defineConfig({
  build: {
    lib: { entry: 'src/index.ts', name: 'ResumeViewer', fileName: 'resume-viewer' },
    rollupOptions: {
      external: ['react', 'react-dom', 'react/jsx-runtime'],
      output: [
        { format: 'es', entryFileNames: 'resume-viewer.js' },
        {
          format: 'umd',
          name: 'ResumeViewer',
          entryFileNames: 'resume-viewer.umd.cjs',
          inlineDynamicImports: true,
          globals: { react: 'React', 'react-dom': 'ReactDOM', 'react/jsx-runtime': 'jsxRuntime' },
        },
      ],
    },
    sourcemap: true,
  },
  plugins: [react()],
  resolve: {
    alias: { '@schema': '/src/schema', '@analyzer': '/src/analyzer', '@viewer': '/src/viewer' },
  },
});
