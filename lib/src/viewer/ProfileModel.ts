import { z } from 'zod';
const text = z.string();
const address = text.url().refine((v) => /^https?:\/\//i.test(v), 'Use a web address');
const story = z.object({
  key: text,
  name: text,
  intro: text,
  items: z.array(z.object({ entry: text, note: text })),
});
const feature = z.object({
  match: text,
  short: text,
  title: text,
  one: text,
  notes: z.array(z.tuple([text, text])).optional(),
  link: address.optional(),
  label: text.optional(),
  art: z.enum(['tasks', 'arcs', 'terminal', 'generic']).optional(),
});
const role = z.object({
  name: text,
  start: text,
  one: text,
  proof: text.optional(),
  prioritySkills: z.array(text).optional(),
});
// Only a host can opt into authored stories and brand assets. Uploaded
// documents cannot inject links, images, requests or branded copy here.
export const ViewerProfileSchema = z.object({
  displayName: text.optional(),
  title: text.optional(),
  city: text.optional(),
  intro: text.optional(),
  introLinks: z.array(z.object({ label: text, entry: text })).optional(),
  url: address.optional(),
  pdf: address.optional(),
  downloads: z.array(z.object({ label: text, files: z.record(text, address) })).optional(),
  full: address.optional(),
  tool: address.optional(),
  signature: text.optional(),
  illustration: text.optional(),
  portrait: text.optional(),
  prioritySkills: z.array(text).optional(),
  selected: z.array(feature).optional(),
  projects: z.array(feature).optional(),
  palette: z.enum(['ink', 'graphite']).optional().catch(undefined),
  roles: z.array(role).optional(),
  curated: z.array(story).optional(),
  education: text.optional(),
});
export type ViewerProfile = z.infer<typeof ViewerProfileSchema>;
export type ProjectFeature = z.infer<typeof feature>;
export type RoleFeature = z.infer<typeof role>;
export interface Example {
  url: string;
  // An example can have a dedicated, branded host. Keep its palette local to the poster.
  viewerUrl?: string;
  palette?: ViewerProfile['palette'];
  name: string;
  title: string;
  // Only calendar ranges are needed to draw a preview before the user opts in.
  work: [string, string?][];
  // A string is a single recorded date. A tuple describes a span.
  projects: (string | [string, string?])[];
}
export interface Publisher {
  name: string;
  website: string;
  repository: string;
}
