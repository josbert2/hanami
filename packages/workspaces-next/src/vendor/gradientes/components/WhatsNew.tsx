// @ts-nocheck
const ENTRIES: { date: string; items: string[] }[] = [
  {
    date: '12 de octubre de 2026',
    items: [
      'Lines y Glow con 21 formas, tubos con volumen y brillo de borde',
      'Forms con 31 siluetas del set SVG, 12 combinaciones y fondos',
      'Los 352 presets del original, con sus títulos de póster',
      'Exportación a PNG, JPG, SVG, MP4, HTML, CSS, JSON y React',
      'Vista previa en maquetas: teléfono, post, diapositiva y escritorio',
      'Compartir cualquier gradiente con un link',
    ],
  },
  {
    date: '11 de octubre de 2026',
    items: [
      'Primera versión del estudio: Mesh, Flow, Sky, Aurora, Silk y Linear',
      'Capas de texto e imagen que se arrastran sobre el lienzo',
      'Paleta de colores tradicionales japoneses',
    ],
  },
];

export function WhatsNew() {
  return (
    <section className="gallery whats-new">
      <div className="gallery-head">
        <h2>Novedades</h2>
      </div>
      {ENTRIES.map((e) => (
        <article key={e.date} className="news-entry">
          <h3>{e.date}</h3>
          <ul>
            {e.items.map((it) => <li key={it}>{it}</li>)}
          </ul>
        </article>
      ))}
    </section>
  );
}
