import { z } from 'zod';
import { BaseBasicsSchema } from '../schema/base/BasicsSchema';
import { BaseWorkSchema } from '../schema/base/WorkSchema';
import { BaseProjectSchema } from '../schema/base/ProjectSchema';
import { BaseSkillSchema } from '../schema/base/SkillSchema';

// Use the wire format here. The analysis API deliberately converts dates and
// supplies internal IDs. Those conversions must never reach a source download.
const optionalText = z.string().nullish();
const period = { startDate: optionalText, endDate: optionalText };
const named = z.union([z.string(), z.object({ name: z.string(), ...period })]);
const tags = z.array(named).nullish();
const location = z.object({ city: optionalText, region: optionalText, countryCode: optionalText });
const basics = BaseBasicsSchema.pick({
  name: true,
  label: true,
  summary: true,
  phone: true,
}).extend({
  name: z.string().trim().min(1),
  email: optionalText,
  url: optionalText,
  location: location.nullish(),
  profiles: z
    .array(z.object({ network: optionalText, username: optionalText, url: optionalText }))
    .nullish(),
});
const common = {
  id: z.union([z.string(), z.number()]).nullish(),
  name: optionalText,
  company: optionalText,
  startDate: optionalText,
  endDate: optionalText,
  url: optionalText,
  skills: tags,
  keywords: tags,
  summary: optionalText,
  description: optionalText,
  position: optionalText,
  location: z.union([z.string(), location]).nullish(),
  roles: z.array(z.string()).nullish(),
  entity: optionalText,
  client: optionalText,
};
const work = BaseWorkSchema.extend(common);
// Ignore unrecognized display hints without invalidating the document.
const project = BaseProjectSchema.extend({ ...common, custom: z.unknown().optional() });
const skill = BaseSkillSchema.extend({ name: optionalText, keywords: tags, ...period });
export const sections = {
  education: 'Education',
  certificates: 'Certificates',
  volunteer: 'Volunteer work',
  awards: 'Awards',
  publications: 'Publications',
  languages: 'Languages',
  interests: 'Interests',
  references: 'References',
} as const;
const detail = z.object({
  name: optionalText,
  institution: optionalText,
  organization: optionalText,
  title: optionalText,
  language: optionalText,
  studyType: optionalText,
  area: optionalText,
  position: optionalText,
  work: optionalText,
  issuer: optionalText,
  awarder: optionalText,
  publisher: optionalText,
  fluency: optionalText,
  reference: optionalText,
  summary: optionalText,
  description: optionalText,
  date: optionalText,
  releaseDate: optionalText,
  startDate: optionalText,
  endDate: optionalText,
  url: optionalText,
  highlights: z.array(z.string()).nullish(),
  keywords: z.array(z.string()).nullish(),
  courses: z.array(z.string()).nullish(),
  score: optionalText,
  gpa: z.union([z.number(), z.string()]).nullish(),
});
const extra = z.array(detail).nullish();
const schema = z.object({
  basics,
  custom: z.unknown().optional(),
  work: z.array(work).nullish(),
  projects: z.array(project).nullish(),
  skills: z.array(skill).nullish(),
  education: extra,
  certificates: extra,
  volunteer: extra,
  awards: extra,
  publications: extra,
  languages: extra,
  interests: extra,
  references: extra,
});
export type DocumentData = z.infer<typeof schema>;
export type Background = z.infer<typeof detail>;
export type SourceRecord = z.infer<typeof work> | z.infer<typeof project>;
export type SourceDocument = { text: string; raw: Record<string, unknown>; data: DocumentData };
export const byteLimit = 2 * 1024 * 1024;

export function parseDocument(text: string): SourceDocument {
  if (!text.trim()) throw Error('Choose a JSON file or paste a resume first.');
  if (text.length > byteLimit || new Blob([text]).size > byteLimit)
    throw Error('Choose a JSON file no larger than 2 MB.');
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw Error('This isn’t valid JSON. Check the quotation marks, commas and brackets.');
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue.path.join('.');
    if (!field || field === 'basics' || field === 'basics.name')
      throw Error('Add the person’s name in basics.name.');
    throw Error(`Check ${field}. ${issue.message}`);
  }
  return { text, raw: raw as Record<string, unknown>, data: result.data };
}

export function safeUrl(text?: string | null) {
  if (!text?.trim()) return undefined;
  try {
    const url = new URL(text);
    if ((url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password)
      return url.href;
  } catch {
    /* no link for an invalid URL */
  }
  return undefined;
}
export function showHost(url: string) {
  return new URL(url).hostname.replace(/^www\./, '');
}

export function decode(bytes: ArrayBuffer) {
  try {
    return new TextDecoder('utf-8', { ignoreBOM: true, fatal: true }).decode(bytes);
  } catch {
    throw Error('Choose a UTF-8 JSON file.');
  }
}

export async function readFile(file: File) {
  if (!/\.json$/i.test(file.name)) throw Error('Choose a file with the .json extension.');
  if (file.size > byteLimit) throw Error('Choose a JSON file no larger than 2 MB.');
  return parseDocument(decode(await file.arrayBuffer()));
}

// Enforce the byte limit even for streamed responses without Content-Length.
export async function requestText(url: string, signal: AbortSignal) {
  let response: Response;
  try {
    response = await fetch(url, {
      signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw Error(
      'Couldn’t read that address. Check the connection and cross-origin access, or open a file directly.',
    );
  }
  if (!response.ok)
    throw Error(`The address returned HTTP ${response.status}. Check the URL or try another file.`);
  const overLimit = () => Error('Choose a response no larger than 2 MB.');
  if (Number(response.headers.get('content-length')) > byteLimit) {
    await response.body?.cancel();
    throw overLimit();
  }
  if (!response.body) return '';
  const reader = response.body.getReader();
  const parts: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > byteLimit) {
        await reader.cancel();
        throw overLimit();
      }
      parts.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }
  return decode(bytes.buffer);
}

export function download(text: string) {
  const output = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = output;
  a.download = 'resume.json';
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(output), 8000);
}
