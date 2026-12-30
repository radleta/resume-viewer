import { createContext, useContext, useEffect, useLayoutEffect } from 'react';
import type { ResumeIndex, Entry } from './ResumeModel';
import type { Route, View, Params } from './RouteModel';
import type { Publisher } from './ProfileModel';

// Server rendering has no layout to measure. On screen, place the chart
// and restore the reading position before the browser paints.
export const useViewerLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export interface Session {
  resume: ResumeIndex;
  opening: { played: boolean; mark: () => void };
  route: Route;
  publisher?: Publisher;
  link: (view: View, params?: Params) => string;
  update: (params: Params) => string;
  detail: (r: Entry) => string;
  navigate: (hash: string, replace?: boolean) => void;
  closeEntry: () => void;
  share: () => void;
  print: () => void;
  copy: (text: string, label: string) => Promise<void>;
  notify: (text: string) => void;
}
export const ViewerContext = createContext<Session | null>(null);
export function useViewer() {
  const state = useContext(ViewerContext);
  if (!state) throw Error('A ViewerProvider is required');
  return state;
}
