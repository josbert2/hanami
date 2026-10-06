import type { ReactNode } from "react";

const PATHS: Record<string, ReactNode> = {
  search: (
    <>
      <circle cx="11.5" cy="11.5" r="8.5" />
      <path d="M22 22l-3.5-3.5" />
    </>
  ),
  chevD: <path d="M6 9l6 6 6-6" />,
  chevR: <path d="M9 6l6 6-6 6" />,
  add: <path d="M12 5v14M5 12h14" />,
  magic: (
    <>
      <path d="M3.5 20.5l11-11M12.5 7.5l2-2 4 4-2 2" />
      <path d="M9 2.5l.6 1.6 1.6.6-1.6.6L9 6.9l-.6-1.6-1.6-.6 1.6-.6zM19 13.5l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6z" />
    </>
  ),
  cpu: (
    <>
      <rect x="5" y="5" width="14" height="14" rx="3.5" />
      <rect x="9" y="9" width="6" height="6" rx="1.5" />
      <path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" />
    </>
  ),
  tool: (
    <>
      <path d="M14.5 6.5a4 4 0 005 5l-8.5 8.5a2.1 2.1 0 01-3-3z" />
      <path d="M14.5 6.5L17 4l3 3-2.5 2.5" />
    </>
  ),
  color: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="8" cy="10" r="1.2" />
      <circle cx="12" cy="7.5" r="1.2" />
      <circle cx="16" cy="10" r="1.2" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  tag: (
    <>
      <path d="M3.5 12.5V5a1.5 1.5 0 011.5-1.5h7.5l8 8a2 2 0 010 2.8l-6.2 6.2a2 2 0 01-2.8 0z" />
      <circle cx="8.5" cy="8.5" r="1.5" />
    </>
  ),
  folder: <path d="M3.5 7.5a2 2 0 012-2h4l2 2h7a2 2 0 012 2v8a2 2 0 01-2 2h-13a2 2 0 01-2-2z" />,
  label: <path d="M4 6V4.5h16V6M12 4.5v15M9 19.5h6" />,
  global: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M2.5 12h19M12 2.5c2.5 2.6 3.8 5.8 3.8 9.5S14.5 18.9 12 21.5c-2.5-2.6-3.8-5.8-3.8-9.5S9.5 5.1 12 2.5z" />
    </>
  ),
  chart: <path d="M3 21h18M6.5 17v-5M11.5 17V7M16.5 17v-8" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  edit: <path d="M13.5 5.5l5 5M4 20l1-5L15.5 4.5a2.1 2.1 0 013 0l1 1a2.1 2.1 0 010 3L9 19z" />,
  trash: (
    <path d="M4 6.5h16M9.5 6.5V4.5h5v2M6 6.5l1 13a1.5 1.5 0 001.5 1.4h7a1.5 1.5 0 001.5-1.4l1-13" />
  ),
  link: (
    <path d="M13.5 4.5H19.5V10.5M19.5 4.5L11 13M17 14v4.5a1.5 1.5 0 01-1.5 1.5h-10A1.5 1.5 0 014 18.5v-10A1.5 1.5 0 015.5 7H10" />
  ),
  history: (
    <>
      <path d="M3.5 12a8.5 8.5 0 102.5-6L3.5 8.5M3.5 4v4.5H8" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  play: <path d="M7 4.5v15l12-7.5z" />,
  text: <path d="M4 6V4.5h16V6M12 4.5v15M9 19.5h6" />,
  shield: <path d="M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z" />,
  list: <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />,
  file: (
    <>
      <path d="M14 2.5H7A2.5 2.5 0 004.5 5v14A2.5 2.5 0 007 21.5h10a2.5 2.5 0 002.5-2.5V8z" />
      <path d="M14 2.5V8h5.5" />
    </>
  ),
  book: (
    <>
      <path d="M4 18.5V5.5A2 2 0 016 3.5h13v14H6a2 2 0 00-2 2 2 2 0 002 2h13" />
      <path d="M8.5 8h6" />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1-4 4.5-6 8-6s7 2 8 6" />
    </>
  ),
};

export const DocIcon = ({ name, extra = "" }: { name: string; extra?: string }) => (
  <svg className={extra ? `adoc-i ${extra}` : "adoc-i"} viewBox="0 0 24 24" aria-hidden="true">
    {PATHS[name]}
  </svg>
);
