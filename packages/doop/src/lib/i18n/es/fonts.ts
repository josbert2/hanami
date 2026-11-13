/** The font library card (Settings → Fonts, Workspace → Fonts). */
export const fonts = {
  title: 'Fuentes',
  descriptionWorkspace: 'Fuentes de marca para todos los lienzos de este espacio de trabajo.',
  descriptionPersonal: 'Tus propias fuentes, para los lienzos de tu espacio personal.',
  descriptionRest:
    'Aparecen en el menú de fuentes del panel Diseño, y a los agentes que diseñan en esos lienzos se les pide usarlas. Un frame que usa una lleva la fuente consigo, así que las capturas y exportaciones también la muestran.',
  upload: 'Subir',
  uploadButton: 'Subir fuentes',
  uploading: 'Subiendo…',
  chooseFiles: 'Elegir archivos de fuentes',
  loading: 'Cargando…',
  emptyTitle: 'Todavía no hay fuentes',
  emptyPersonal:
    'Sube tus archivos de fuentes, o suéltalos en esta tarjeta, y aparecen en el menú de fuentes del panel Diseño en tus lienzos personales. Archivos TTF, OTF, WOFF y WOFF2 de hasta 10 MB cada uno, un estilo por archivo.',
  emptyWorkspace:
    'Sube los archivos de fuentes de tu marca, o suéltalos en esta tarjeta, y todo el espacio de trabajo los tiene en el menú de fuentes del panel Diseño. Archivos TTF, OTF, WOFF y WOFF2 de hasta 10 MB cada uno, un estilo por archivo.',
  fileRules: 'TTF, OTF, WOFF o WOFF2, de hasta 10 MB cada uno',
  dropNotFonts: 'Aquí solo se pueden agregar archivos TTF, OTF, WOFF y WOFF2.',
  families: { one: '{count} familia', other: '{count} familias' },
  files: { one: '{count} archivo', other: '{count} archivos' },
  summary: '{families}, {files}',
  preview: 'El veloz murciélago hindú comía feliz cardillo y kiwi',
  removeFace: 'Quitar {family} {face}',
  removeTitle: '¿Quitar {family} {face}?',
  removeDescription:
    'Sale del menú de fuentes y deja de ofrecerse a los agentes. Los frames que ya la usan la siguen mostrando.',
  removeFamily: 'Quitar familia',
  removeFamilyTitle: { one: '¿Quitar {family}?', other: '¿Quitar {family} y sus {count} estilos?' },
  removeFamilyDescription:
    'Todos sus estilos salen del menú de fuentes y dejan de ofrecerse a los agentes. Los frames que ya la usan la siguen mostrando.',
  remove: 'Quitar',
  loadFailed: 'No se pudo cargar la biblioteca de fuentes',
  uploadFailed: 'falló la subida',
  tooLarge: '{name} supera el límite de 10 MB',
  removeFailed: 'No se pudo quitar la fuente',
  addLocal: 'Agregar desde este equipo',
  addLocalTitle: { one: '¿Agregar {name} a esta biblioteca?', other: '¿Agregar {count} fuentes desde este equipo?' },
  addLocalDescription:
    'Todos los que usan esta biblioteca reciben la fuente, y los frames que la usan la llevan a capturas y exportaciones. Las fuentes que vienen con tu sistema operativo o que compraste para un equipo suelen tener licencia solo para tu uso; revisa la licencia antes de compartirla aquí. Doop no revisa licencias por ti.',
  addLocalConfirm: 'Agregar fuentes',
  localSkipped: {
    one: '{names} no es un solo archivo de fuente (TTF, OTF, WOFF o WOFF2) y quedó fuera.',
    other: '{names} no son archivos de fuente sueltos (TTF, OTF, WOFF o WOFF2) y quedaron fuera.',
  },
  localTooLarge: {
    one: '{names} supera el límite de 10 MB y quedó fuera.',
    other: '{names} superan el límite de 10 MB y quedaron fuera.',
  },
  localReadFailed: 'No se pudo leer {name} desde este equipo',
} as const
