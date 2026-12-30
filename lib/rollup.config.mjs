import { dts } from 'rollup-plugin-dts';

export default {
  input: 'src/index.ts',
  external: (id) => id.endsWith('.css') || id.endsWith('.svg'),
  output: { file: 'dist/resume-viewer.d.ts', format: 'es' },
  plugins: [dts({ tsconfig: './tsconfig.app.json' })],
};
