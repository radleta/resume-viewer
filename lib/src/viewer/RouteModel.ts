import { safeUrl } from './DocumentModel';
import type { Example } from './ProfileModel';

export const views = {
  reader: 'Resume',
  infographic: 'Infographic',
  timeline: 'Visualizer',
  connections: 'Skills',
  projects: 'Projects',
  source: 'JSON',
};
export type View = keyof typeof views;
export type Mode = 'host' | 'sample' | 'example' | 'local';
export type Route = { mode: Mode; view: View; params: Record<string, string>; welcome: boolean };
export type Params = Record<string, string | number | undefined | null>;
const aliases: Record<string, View> = {
  visualizer: 'timeline',
  text: 'reader',
  resume: 'reader',
  skills: 'connections',
  json: 'source',
};
export function parseRoute(hash: string, personal: boolean): Route {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?');
  const parts = path.toLowerCase().split('/');
  const prefix = parts[0];
  const mode: Mode =
    !personal && (prefix === 'example' || prefix === 'sample' || prefix === 'local')
      ? prefix
      : 'host';
  const page = parts[parts.length - 1];
  const view = Object.prototype.hasOwnProperty.call(views, page)
    ? (page as View)
    : Object.prototype.hasOwnProperty.call(aliases, page)
      ? aliases[page]
      : mode === 'example'
        ? 'timeline'
        : 'reader';
  return {
    view,
    mode,
    params: Object.fromEntries(new URLSearchParams(query)),
    welcome: !personal && mode === 'host',
  };
}
export function address(mode: Mode, view: View, params: Params = {}) {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    if (value != null && value !== '') q.set(key, String(value));
  const query = q.toString();
  return (
    '#' +
    (mode === 'host' ? '' : mode + '/') +
    views[view].toLowerCase() +
    (query ? '?' + query : '')
  );
}

// The destination is configured by the publisher, never by a document or
// query parameter. Reuse the same view names and filters on the other host.
export function exampleDestination(example: Example | undefined, view: View, params?: Params) {
  const base = safeUrl(example?.viewerUrl);
  if (base) return new URL(address('host', view, params), base).href;
  return undefined;
}
