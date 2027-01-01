const drawings = {
  next: 'M4 12h15m-6-6 6 6-6 6',
  left: 'M20 12H5m6-6-6 6 6 6',
  go: 'M5 19 19 5M6 5h13v13',
  caret: 'm9 5 7 7-7 7',
  down: 'm5 9 7 7 7-7',
  up: 'm5 15 7-7 7 7',
  back: 'm15 5-7 7 7 7',
  more: 'M4 12h.5m7.25 0h.5m7.25 0h.5',
  cross: 'M5 5l14 14M5 19 19 5',
  check: 'm4 12 5 5L20 6',
  plus: 'M12 4v16M4 12h16',
  minus: 'M4 12h16',
  save: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  open: 'M3 10V5h7l2 3h8v2M2 20h17l3-9H5z',
  print: 'M6 9V3h12v6M5 17H3V9h18v8h-2M6 14h12v7H6zm11-3h1',
  share:
    'M15 7l-6 4m0 2 6 4 M8.5 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  copy: 'M8 8h12v13H8zM4 16V4h12',
  phone: 'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M11 19h2',
  desktop: 'M2 4h20v13H2zm10 13v4m-5 0h10',
  pin: 'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  link: 'M9 15l6-6m-5-2 3-3a5 5 0 0 1 7 7l-3 3m-3 3-3 3a5 5 0 1 1-7-7l3-3',
  line: 'M2 18h20M3 18Q11-1 19 18M7 18Q14 7 21 18',
  read: 'M4 3h16v18H4zM8 8h8m-8 4h8m-8 4h5',
  threads: 'M3 6h3c6 0 7 12 13 12h2M3 18h3c6 0 7-12 13-12h2M3 12h18',
  json: 'M8 2c-6 0 0 10-6 10 6 0 0 10 6 10M16 2c6 0 0 10 6 10-6 0 0 10-6 10',
  grid: 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  fold: 'M3 19h18V5H3zm0-9h18m-11 0v9',
  upload: 'M12 16V3m5 5-5-5-5 5M3 14v7h18v-7',
  play: 'M6 3v18l14-9Z',
  pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
  previous: 'M5 5v14m14-14L8 12l11 7z',
  forward: 'M19 5v14M5 5l11 7-11 7z',
  replay: 'M3 5v6h6M3.5 11a8.6 8.6 0 1 1 2 7',
  shrink: 'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5',
};

export type IconName = keyof typeof drawings;
export function IconUI({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="ico"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      <path d={drawings[name]} />
    </svg>
  );
}
const stamps = {
  tasks: (
    <>
      <path fill="var(--tint)" d="M18 12h38l-4 47L7 54z" />
      <path d="M17 12 7 54l36 5m9-5 7-41-40-2" stroke="var(--line-art)" />
      <path fill="var(--surface)" stroke="var(--pen)" d="M23 5h42l-3 52H18z" />
      <path
        stroke="var(--accent)"
        strokeWidth="2.3"
        d="m26 17 3 3 6-8m-10 17 3 3 7-8M24 40l3 3 6-8"
      />
      <path stroke="var(--pen)" d="M40 17h16m-16 4h11M39 29h16m-16 4h12m-14 8h13m-13 4h7" />
      <path fill="var(--mark)" stroke="var(--pen)" d="M45 52l4-10 22-23 5 5-23 24z" />
      <path stroke="var(--cutout)" d="m52 43 19-20" />
    </>
  ),
  arcs: (
    <>
      <path fill="var(--soft)" stroke="var(--pen)" d="M6 12h66v42H6z" />
      <path stroke="var(--line-art)" d="M7 19h65M12 45h53M10 16h1m3 0h1m3 0h1M27 59h24" />
      <path stroke="var(--accent)" strokeWidth="2" d="M13 45q16-37 34 0m-18 0q17-45 34 0" />
      <path stroke="var(--light)" d="M13 44q16-27 33 0m-17 0q17-31 34 0" />
      <path stroke="var(--deep)" strokeWidth="4" d="M13 45h.5m15 0h.5m18 0h.5m15 0h.5" />
    </>
  ),
  terminal: (
    <>
      <path fill="var(--highlight)" d="M8 18h60v40H8z" />
      <path fill="var(--pen)" stroke="var(--pen)" d="M12 10h60v42H12z" />
      <path fill="var(--soft)" stroke="var(--pen)" d="M12 10h60v8H12z" />
      <path d="M17 14h1m4 0h1m4 0h1" stroke="var(--accent)" strokeWidth="2" />
      <path stroke="var(--cutout)" strokeWidth="1.8" d="m19 24 5 5-5 4m8 0h10M20 41h15" />
      <path stroke="var(--highlight)" strokeWidth="2" d="M62 34a10 10 0 1 1-4-7l4 3m-6 0h6v-6" />
    </>
  ),
  generic: (
    <>
      <path fill="var(--tint)" stroke="var(--line-art)" d="M12 17h23l6 6h29v32H12z" />
      <path fill="var(--surface)" stroke="var(--pen)" d="M21 13h42v34H21z" />
      <path stroke="var(--line-art)" d="M28 20h18m-18 5h25" />
      <path fill="var(--light)" stroke="var(--deep)" d="M11 31h63l-5 25H15zM18 36h13" />
    </>
  ),
};
export function StampUI({ art = 'generic' }: { art?: keyof typeof stamps }) {
  return (
    <svg
      className="stamp"
      viewBox="0 0 80 66"
      aria-hidden="true"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.4"
    >
      {stamps[art]}
    </svg>
  );
}
