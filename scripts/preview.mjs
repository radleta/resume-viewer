// Serve the built app and, if present, the neighboring static resume over
// two loopback origins. Only responses are rewritten. No deploy files change.
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile, realpath } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const build = join(root, 'app', 'dist');
const host = resolve(process.argv[2] || join(root, '..', 'resume'));
const toolPort = Number(process.env.VIEWER_PORT || 4005);
const personalPort = Number(process.env.RESUME_PORT || 4006);
const server = '127.0.0.1';
const viewerUrl = 'http://' + server + ':' + toolPort + '/';
// When the companion website is present, reuse its one public profile image
// locally. Serve only this asset from that checkout.
const portraitPath = 'assets/images/radleta_headshot_v4.png';
const portrait = resolve(host, '../web/docs', portraitPath);
const hasResume = process.argv[2] !== '--standalone' && existsSync(join(host, 'data/resume.json'));
const mime = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.txt': 'text/plain',
  '.png': 'image/png',
  '.webp': 'image/webp',
};
if (!existsSync(join(build, '.vite/manifest.json'))) throw Error('Run bash build.sh first.');

function serve(folder, port, personal) {
  const instance = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405).end();
      return;
    }
    try {
      const path =
        decodeURIComponent(new URL(req.url, viewerUrl).pathname).slice(1) || 'index.html';
      const type = mime[extname(path)];
      if (!type || path.includes('..') || path.includes('\\')) throw Error();
      if (
        personal &&
        !/^(index\.html|assets\/(images|js|css)\/[^/]+|data\/(resume|viewer)\.json)$/.test(path)
      )
        throw Error();
      const file = await realpath(
        personal && path === portraitPath && existsSync(portrait) ? portrait : join(folder, path),
      );
      if (!file.startsWith(folder + sep) && file !== portrait) throw Error();
      let content = await readFile(file);
      if (!personal && hasResume && path === 'index.html') {
        content = Buffer.from(
          content
            .toString()
            .replace(
              'id="resume-viewer"',
              'id="resume-viewer" data-example-url="http://' +
                server +
                ':' +
                personalPort +
                '/data/resume.json"',
            ),
        );
      }
      if (personal && (path === 'index.html' || path === 'data/viewer.json')) {
        let html = content
          .toString()
          .replaceAll('https://resume-viewer.richardadleta.com/', viewerUrl);
        if (existsSync(portrait))
          html = html.replace('https://www.richardadleta.com/' + portraitPath, portraitPath);
        content = Buffer.from(html);
      }
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': content.length });
      res.end(req.method === 'HEAD' ? undefined : content);
    } catch {
      res.writeHead(404).end('Not found');
    }
  }).listen(port, server, () =>
    console.log(
      `${personal ? 'Personal' : 'Viewer'}  http://${server}:${instance.address().port}/`,
    ),
  );
}
serve(build, toolPort, false);
if (hasResume) serve(host, personalPort, true);
