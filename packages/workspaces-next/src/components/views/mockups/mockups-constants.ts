export const MODE_LABELS: Record<string, string> = { rediseno: "Rediseño", variantes: "Variantes", estados: "Estados", tamanos: "Tamaños" };

export const DEVICES = [
  { id: "auto", label: "Libre", width: 0 },
  { id: "mobile", label: "Móvil", width: 390 },
  { id: "tablet", label: "Tablet", width: 768 },
  { id: "desktop", label: "Escritorio", width: 1280 },
] as const;

// One click adds a ready-made request to the change; they can be combined and edited before sending.
export const QUICK_ACTIONS = [
  { id: "polish", label: "Pulir la UI", text: "Pule la UI: jerarquía, espaciado, alineación y contraste, sin cambiar la idea." },
  { id: "data", label: "Datos reales", text: "Reemplaza los datos de relleno por datos realistas del proyecto (nombres, cifras, fechas creíbles), incluidos casos largos." },
  { id: "states", label: "Agregar estados", text: "Agrega los estados que falten: vacío (con la forma de su pantalla), cargando, error y con texto largo, cada uno rotulado." },
  { id: "variant", label: "Otra variante", text: "Agrega una variante más, distinta de las que hay, rotulada como la siguiente." },
  { id: "responsive", label: "Responsive", text: "Haz que se vea bien a 390, 768 y 1280 px." },
  { id: "light", label: "Modo claro", text: "Agrega su versión en modo claro al lado de la oscura, con los mismos tokens." },
  { id: "motion", label: "Microinteracciones", text: "Agrega hovers, focos y transiciones cortas (CSS, menos de 200 ms) donde ayuden." },
  { id: "a11y", label: "Accesibilidad", text: "Revisa accesibilidad: contraste, etiquetas, foco visible y tamaños de toque." },
] as const;

export const MODE_FILTERS = [{ id: "all", label: "Todos" }, ...Object.entries(MODE_LABELS).map(([id, label]) => ({ id, label }))];
