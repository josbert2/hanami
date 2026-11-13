/** The "Webhooks" pane of /settings: registering, testing and rotating hooks. */
export const webhooks = {
  healthOff: 'apagado: no se envía nada',
  healthNoDeliveries: 'todavía sin envíos: manda una prueba',
  healthFailing: {
    one: '{count} fallo seguido · último {when}: {error}',
    other: '{count} fallos seguidos · último {when}: {error}',
  },
  healthFailed: 'falló',
  healthDelivered: 'entregado {when} (HTTP {status})',

  eventCommentCreated: 'Se deja un comentario en un elemento',
  eventCommentReplied: 'Llega una respuesta a un hilo de comentarios',
  eventCommentResolved: 'Se resuelve un hilo de comentarios',
  eventFrameCreated: 'Se crea un frame',
  eventTaskCompleted: 'Un agente termina una tarjeta del tablero',
  eventTaskFailed: 'Un agente falla una tarjeta del tablero',

  loadFailed: 'No se pudieron cargar tus webhooks',
  createFailed: 'No se pudo crear el webhook',
  pingAnswered: 'el ping respondió con HTTP {status}',
  pingFailed: 'falló el ping: {error}',
  pingNoResponse: 'sin respuesta',
  testFailed: 'No se pudo enviar la prueba',
  toggleFailed: 'No se pudo guardar',
  rotateFailed: 'No se pudo rotar el secreto',
  removeFailed: 'No se pudo quitar el webhook',

  title: 'Webhooks',
  descriptionBefore:
    'Doop envía por POST un evento JSON firmado a cada URL de abajo cuando pasa algo en un lienzo que es tuyo, al que te invitaron o que está en uno de tus espacios de trabajo: mándalo a Slack, n8n, un gestor de incidencias o cualquier cosa con un endpoint HTTP. Cada envío lleva un encabezado ',
  descriptionAfter:
    ' (HMAC-SHA256 con el secreto del webhook) para que quien lo recibe pueda confiar en él. Los envíos fallidos se reintentan tres veces; un webhook que sigue fallando se pausa solo.',
  newWebhookRow: 'Nuevo webhook',
  adding: 'Agregando…',
  addWebhook: 'Agregar webhook',
  urlAria: 'URL del webhook',

  signingSecretRow: 'Secreto de firma',
  copyNow: 'Cópialo ahora: se muestra una sola vez. Úsalo de tu lado para verificar los envíos.',
  signatureFormula:
    'firma = “sha256=” + HMAC-SHA256(secreto, X-Doop-Timestamp + “.” + cuerpo sin procesar). La documentación trae una verificación lista.',

  sendTest: 'Enviar prueba',
  rotateSecret: 'Rotar secreto',
  turnOff: 'Apagar',
  turnOn: 'Encender',
  removeAria: 'Quitar el webhook de {host}',
  remove: 'Quitar',
  noWebhooksRow: 'Todavía no hay webhooks',
  noWebhooksNote: 'Agrega uno arriba; una forma rápida de probarlo es un nodo Webhook de n8n o un request bin.',

  rotateConfirmTitle: '¿Rotar el secreto de {host}?',
  removeConfirmTitle: '¿Quitar el webhook de {host}?',
  rotateConfirmDescription: 'Los envíos firmados con el secreto anterior dejan de verificarse.',
  removeWebhook: 'Quitar webhook',
} as const
