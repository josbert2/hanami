// Line icons for the type categories, drawn at 16px in the current text colour.
const PATHS: Record<string, string> = {
  popular: "M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z",
  fields: "M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM8 1.5c-2.5 2.5-2.5 10.5 0 13M8 1.5c2.5 2.5 2.5 10.5 0 13",
  strips: "M2.5 4h11M2.5 8h11M2.5 12h11",
  objects: "M8 1.8l5.5 3.1v6.2L8 14.2l-5.5-3.1V4.9zM2.5 4.9L8 8l5.5-3.1M8 8v6.2",
  scenes: "M1.5 13.5l4.5-8 3 5 1.8-3 3.7 6z",
};

export const FluentCategoryIcon = ({ id }: { id: string }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d={PATHS[id] ?? PATHS.popular} />
  </svg>
);
