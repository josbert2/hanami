/** Home: the hero and composer, the canvas list, the workspace dialogs and the agent allowance. */
export const home = {
  /* header */
  manage: 'Gestionar',
  import: 'Importar',
  newCanvas: 'Nuevo lienzo',
  newShort: 'Nuevo',
  hidePromptBox: 'Ocultar caja de prompt',
  hidePromptBoxTitle: '¿Ocultar la caja de prompt?',
  hidePromptBoxLede:
    'Quita la caja de prompt de tu panel de inicio. Puedes volver a activarla cuando quieras en Ajustes → General.',

  /* failures and toasts */
  createCanvasFailed: 'No se pudo crear el lienzo',
  startCanvasFailed: 'No se pudo iniciar el lienzo',
  startImportFailed: 'No se pudo iniciar la importación',
  briefNotQueued: 'El pedido no entró en la cola: vuelve a enviarlo',
  duplicateFailed: 'No se pudo duplicar el lienzo',
  shareFailed: 'No se pudo abrir el panel para compartir',
  linkCopied: 'Link del lienzo copiado',
  movedTo: 'Movido a {name}',
  movedToFallback: 'el espacio de trabajo',
  movedToPersonal: 'Movido a Personal',

  /* upgrade reasons */
  reasonAddCanvas: 'Para agregar un lienzo a un espacio de trabajo hace falta el plan Team.',
  reasonMoveCanvas: 'Para mover un lienzo a un espacio de trabajo hace falta el plan Team.',
  reasonWorkspaceReady: '«{name}» está listo: elige un plan para empezar a usarlo.',

  /* scopes */
  ownedByMe: 'Míos',
  sharedWithMe: 'Compartidos conmigo',
  allCanvases: 'Todos los lienzos',

  /* a workspace without a plan */
  noPlanTitle: '{name} todavía no tiene plan.',
  noPlanAskOwner: 'Pídele al dueño que elija uno: hasta entonces no se pueden agregar lienzos aquí.',
  noPlanChoose: 'Elige el plan Team para agregar lienzos e invitar a tu equipo.',
  choosePlan: 'Elegir un plan',

  /* list header */
  people: { one: '{count} persona', other: '{count} personas' },
  teamPlan: 'Plan de equipo',
  sharedWorkspace: 'Espacio de trabajo compartido',
  noPlanYet: 'Sin plan todavía',
  sortAria: 'Ordenar: {label}',
  sortUpdated: 'Última edición',
  sortName: 'Nombre',
  sortCreated: 'Más nuevos',
  viewAria: 'Vista',
  gridView: 'Vista de cuadrícula',
  listView: 'Vista de lista',

  /* list body */
  emptyTitle: 'Empieza tu primer lienzo',
  emptyDescription:
    'Un lienzo es un espacio compartido de frames HTML en vivo: tú diseñas en el navegador, tus agentes de IA diseñan por MCP, y todos ven todo en tiempo real.',
  createCanvas: '+ Crear un lienzo',
  nothingHere: 'Todavía no hay nada aquí: prueba con otro filtro.',
  createNewCanvasAria: 'Crear un lienzo nuevo',
  frames: { one: '{count} frame', other: '{count} frames' },

  /* delete */
  deleteTitle: '¿Eliminar «{name}»?',
  deleteFallbackName: 'lienzo',
  deleteDescription: 'Esto elimina para siempre el lienzo y todo lo que tiene. No se puede deshacer.',
  deleteConfirm: 'Eliminar lienzo',

  /* tile meta */
  claimTitle: 'Este lienzo es de antes de las cuentas y lo ve todo el mundo. Reclámalo para que sea tuyo.',
  claimBadge: 'sin reclamar: hacerlo mío',
  sharedByTitle: 'Te invitaron a colaborar en este lienzo',
  sharedBy: 'Compartido por {name}',
  edited: 'Editado {time}',
  inWorkspace: 'En el espacio de trabajo {workspace}',

  /* canvas actions */
  actionsFor: 'Acciones de {name}',
  share: 'Compartir',
  duplicating: 'Duplicando…',
  duplicate: 'Duplicar',
  move: 'Mover…',
  moveToWorkspace: 'Mover a un espacio de trabajo…',

  /* hero */
  greeting: '¿Qué diseñamos?',
  chipLanding: 'Bosquejar una landing',
  chipLandingPrompt: 'Bosqueja una landing para ',
  chipRecap: 'Resumir una sesión',
  chipRecapPrompt: 'Resume lo que pasó en mis lienzos esta semana, en un frame de resumen.',
  chipChanged: 'Qué cambió',
  chipChangedPrompt: '¿Qué cambió en mis lienzos esta semana?',
  chipAutomation: 'Correr una automatización',
  chipAgents: 'Conectar tus agentes',
  chipImport: 'Importar un diseño',
  chipComments: 'Revisar comentarios',
  chipCommentsPrompt: 'Revisa los comentarios abiertos de mis lienzos y atiende cada uno.',
  composerPlaceholder: '¿Qué cambió en mis lienzos esta semana?',
  composerAria: 'Pregúntale a Doop qué diseñar',
  attachTitle: 'Adjunta un diseño para partir de él',
  files: 'Archivos',
  draftsAria: 'Borradores por prompt: {count}',
  drafts: { one: '{count} borrador', other: '{count} borradores' },
  draftsCaption: 'Borradores por prompt',
  draftsDescription: { one: 'Una versión del pedido', other: '{count} versiones, lado a lado, para elegir' },
  send: 'Enviar',
  connectDesigns: 'Conecta tus diseños existentes para mejores resultados',

  /* agent allowance */
  meterGeminiCloud: 'Agente de Doop con tu conexión a Gemini en la nube',
  meterClaudeLocal: 'Agente de Doop con tu Claude CLI local',
  meterChatgpt: 'Agente de Doop con tu ChatGPT',
  meterProviderKey: 'Agente de Doop con tu key de {provider}',
  meterNoFreeTier: 'Conecta un plan en Ajustes para usar el agente de Doop',
  meterUsedUp: 'Se acabaron las tareas gratis del agente de Doop: conecta ChatGPT para seguir',
  meterUsedUpLine: 'se acabaron las tareas gratis del agente de Doop: conecta ChatGPT para seguir',
  meterLeft: {
    one: 'Queda {left} de {count} tarea gratis del agente de Doop',
    other: 'Quedan {left} de {count} tareas gratis del agente de Doop',
  },
  wallUsedUpTitle: 'Se acabaron tus tareas gratis del agente de Doop',
  wallConnectTitle: 'Conecta un plan para usar el agente de Doop',
  wallUsedUpBefore: 'Esas iban por nuestra cuenta. Conecta tu',
  wallUsedUpBold: 'suscripción de ChatGPT',
  wallUsedUpAfter:
    'y el agente de Doop sigue trabajando igual que ahora: mismo lienzo, mismo agente, corriendo con tu plan en vez del nuestro.',
  wallConnectBefore: 'El agente de Doop diseña en tus lienzos con una suscripción que ya tienes. Conecta',
  wallConnectAfter: 'una vez y cada tarea corre con tu plan: sin medidores ni cobros aparte.',
  wallConnectButton: 'Conectar tu plan',
  wallMcp:
    '¿Prefieres manejar el lienzo tú mismo desde Claude Code, Codex u otro cliente MCP? Ese agente diseña según lo que le pidas; las tareas en cola siguen con el agente de Doop.',
  wallMcpLink: 'Ver cómo conectarlo',

  /* create a workspace */
  workspacesEyebrow: 'Espacios de trabajo',
  nameWorkspace: 'Ponle nombre a tu espacio de trabajo',
  createWorkspaceLede:
    'Un espacio de trabajo es la casa compartida de tu equipo: todos los que están en él abren todos sus lienzos. Después puedes mover ahí lienzos que ya tengas.',
  workspaceNameAria: 'Nombre del espacio de trabajo',
  creating: 'Creando…',
  createWorkspace: 'Crear espacio de trabajo',
  createWorkspaceFailed: 'No se pudo crear el espacio de trabajo',

  /* the upgrade wall */
  upgradeEyebrow: 'Plan Team · {price} por puesto al mes',
  plansFor: 'Planes para {name}',
  unlock: 'Desbloquear {name}',
  plans: 'Planes',
  upgradeDefaultReason: 'Los espacios de trabajo compartidos son la parte paga de Doop.',
  upgradeLede:
    'Todos los que están en un espacio de trabajo abren todos sus lienzos: sin invitaciones por lienzo ni links que pasarse. Los puestos se cobran cuando alguien entra y se devuelven cuando sale.',
  billingOff: 'La facturación no está configurada en este servidor, así que los espacios de trabajo vienen incluidos. No hay nada que comprar: crea uno.',
  monthly: 'Mensual',
  yearly: 'Anual',
  yearlyPrice: '{perMonth} por puesto al mes, se cobran {perYear} al año',
  monthlyPrice: '{price} por puesto, cobro mensual',
  seats: { one: '{count} puesto × {price}', other: '{count} puestos × {price}' },
  totalPerMonth: '= {total} al mes',
  totalPerYear: '= {total} al año',
  alreadyOnTeam: ': ya está en Team; gestiónalo desde Facturación.',
  countingSeats: 'Contando puestos…',
  stripeNote: 'Vas a configurar el pago en el checkout seguro de Stripe. Cancela cuando quieras desde el portal de facturación.',
  askOwnerBefore: 'Pídele a',
  askOwnerAfter: 'que elija un plan: el dueño maneja la facturación.',
  workspaceOwnerFallback: 'el dueño del espacio de trabajo',
  openingStripe: 'Abriendo Stripe…',
  continueCheckout: 'Continuar al pago',
  checkoutFailed: 'No se pudo iniciar el pago',
  receipts: 'Los recibos llegan a {email}. ¿Necesitas facturación, SSO o un equipo más grande?',
  talkToUs: 'Escríbenos',
  receiptsEnd: '.',
  popular: 'Popular',
  current: 'Actual',
  letsTalk: 'Hablemos',
  perSeatMonth: '/ puesto / mes',
  billedYearly: 'se cobran {price} por puesto al año',
  contactUs: 'Contáctanos',

  /* move a canvas */
  moveTitle: 'Mover «{name}»',
  moveLede:
    'Un lienzo en un espacio de trabajo está abierto para todos los que están en él. Si lo devuelves a Personal, solo tú y las personas que invitaste mantienen el acceso.',
  destinationAria: 'Destino',
  personalOption: 'Personal: solo tú y tus invitados',
  needsPlanSuffix: ' (necesita un plan)',
  targetNoPlan: '{name} todavía no tiene plan: se te va a pedir que elijas uno.',
  moving: 'Moviendo…',
  moveCanvas: 'Mover lienzo',
  moveFailed: 'No se pudo mover el lienzo',
} as const
