import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const lib = resolve(dirname(fileURLToPath(import.meta.url)), '../lib');
const consumer = mkdtempSync(join(tmpdir(), 'resume-viewer-check-'));
const run = (command, args) => execFileSync(command, args, { cwd: consumer, stdio: 'inherit' });
try {
  const [{ filename }] = JSON.parse(
    execFileSync('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', consumer], {
      cwd: lib,
      encoding: 'utf8',
    }),
  );
  const modules = join(consumer, 'node_modules');
  const pkg = join(modules, 'resume-viewer');
  mkdirSync(pkg, { recursive: true });
  run('tar', ['-xzf', filename, '-C', pkg, '--strip-components=1']);
  // Use installed versions of declared dependencies. Never expose lib/src
  // to the type checker or allow an import to fall back to a workspace copy.
  for (const dep of ['react', 'react-dom', 'd3', 'zod', '@types']) {
    symlinkSync(join(lib, 'node_modules', dep), join(modules, dep), 'junction');
  }
  writeFileSync(
    join(consumer, 'index.mjs'),
    `
 import {createRequire} from 'node:module'
 import {readFileSync} from 'node:fs'
 import assert from 'node:assert/strict'
 import {createElement} from 'react'
 import {renderToStaticMarkup} from 'react-dom/server'
 import * as viewer from 'resume-viewer'
 const require=createRequire(import.meta.url)
 for(const api of [viewer,require('resume-viewer')]){
   assert.equal(typeof api.ResumeAnalyzer.analyzeAsync,'function')
   assert.equal(typeof api.ResumeViewer,'function')
   assert.match(renderToStaticMarkup(createElement(api.ResumeViewer,{})),/Open a resume/)
 }
 assert.match(readFileSync(require.resolve('resume-viewer/style.css'),'utf8'),/\\.rv-page/)
 `,
  );
  writeFileSync(
    join(consumer, 'consumer.mts'),
    `
 import {createElement} from 'react'
 import {ResumeViewer, ResumeAnalyzer, type Resume, type ResumeViewerProps} from 'resume-viewer'
 const options:ResumeViewerProps={jsonResumeUrl:'data/resume.json'}
 export const app=createElement(ResumeViewer,options)
 export const analyze=(input:Resume)=>ResumeAnalyzer.analyzeAsync(input)
 `,
  );
  run(process.execPath, ['index.mjs']);
  run(process.execPath, [
    join(lib, 'node_modules/typescript/bin/tsc'),
    '--strict',
    '--noEmit',
    '--module',
    'NodeNext',
    '--target',
    'es2022',
    'consumer.mts',
  ]);
  console.log(
    'Packed library passed ESM, CommonJS, server rendering, stylesheet and declaration checks.',
  );
} finally {
  rmSync(consumer, { recursive: true, force: true });
}
