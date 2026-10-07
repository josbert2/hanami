// «Efectos de Mochi» inside Workspaces Next: the showcase page of the legacy UI (mochi.html, its scripts and the
// engine extras) shown in a frame for now, until it's ported to React. Served through the dev proxy to :4360.
export const MochiView = () => (
  <section className="mochi-view" aria-label="Efectos de Mochi">
    <iframe className="mochi-view-frame" src="/mochi.html" title="Efectos de Mochi" />
  </section>
);
