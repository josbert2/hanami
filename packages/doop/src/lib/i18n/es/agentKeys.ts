/** The "Agent keys" pane of /settings: minting and revoking MCP bearer keys. */
export const agentKeys = {
  loadFailed: 'No se pudieron cargar tus keys',
  createFailed: 'No se pudo crear la key',
  revokeFailed: 'No se pudo revocar la key',

  title: 'Agent keys',
  description:
    'Credenciales bearer para el endpoint MCP, para agentes que no pueden abrir un navegador para iniciar sesión: un flujo de Mastra, n8n, CI. Una key actúa como tú: todo lo que diseña queda a tu nombre y llega exactamente a los lienzos a los que llegas tú. Si la revocas, deja de funcionar al instante.',
  newKeyRow: 'Nueva key',
  creating: 'Creando…',
  createKey: 'Crear key',
  namePlaceholder: 'Qué la va a usar, p. ej. mastra-prod',
  nameAria: 'Nombre de la agent key',

  yourNewKey: 'Tu nueva key',
  copyNow: 'Cópiala ahora: se muestra una sola vez y se guarda cifrada.',
  headlessConfigLabel: 'Config MCP para un cliente sin interfaz',

  revokeAria: 'Revocar {name}',
  revoke: 'Revocar',
  createdLastUsed: 'creada {created} · último uso {used}',
  createdNeverUsed: 'creada {created} · nunca usada',
  noKeysRow: 'Todavía no hay keys',
  noKeysNote: 'Los clientes interactivos (Claude Code, Codex) no la necesitan: inician sesión con OAuth.',

  revokeConfirmTitle: '¿Revocar «{name}»?',
  revokeConfirmDescription: 'Los agentes que la usan pierden el acceso al instante.',
  revokeConfirm: 'Revocar key',
} as const
