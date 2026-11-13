/** Connect AI: the agent picker, each agent's setup steps, and the desktop Codex hand-off. */
export const connect = {
  blurbClaudeCode: 'Conéctalo desde tu terminal',
  blurbClaude: 'Agrega Doop a Claude',
  blurbChatgpt: 'Conéctalo en tu navegador',
  blurbCodex: 'ChatGPT de escritorio y Codex CLI',
  blurbCursor: 'Agrega Doop a Cursor',
  otherClientName: 'Otro cliente MCP',
  blurbOtherClient: 'Usa una conexión manual',

  chooseTitle: 'Elige tu agente',
  chooseLede:
    'Deja que un agente que ya usas trabaje en este lienzo por MCP. Elige el tuyo para ver cómo conectarlo.',
  connectButton: 'Conectar',

  pointAtTitle: 'Apúntalo a este lienzo',
  pointAtWithPrompt: 'Pega esto como tu primer mensaje. Todo lo demás que necesita el agente viene del servidor.',
  pointAtNoPrompt: 'Abre un lienzo y dile al agente que trabaje en él. Todo lo demás que necesita viene del servidor.',
  approveSignInTitle: 'Aprueba el ingreso',

  claudeCodeLede: 'Tres pasos, más o menos un minuto. Después Claude Code diseña en este lienzo como tú.',
  claudeCodeAddTitle: 'Agrega Doop como servidor MCP',
  claudeCodeAddBefore: 'Corre esto una vez en cualquier terminal. Registra el servidor ',
  claudeCodeAddAfter: ' para todos los proyectos.',
  claudeCodeSignInTitle: 'Entra desde Claude Code',
  claudeCodeSignInBefore: 'Dentro de Claude Code escribe ',
  claudeCodeSignInPick: ', elige ',
  claudeCodeSignInThen: ' y luego ',
  claudeCodeSignInAfter: '. Se abre una pestaña del navegador para que apruebes la conexión.',

  claudeDesktopLede: 'Agrega Doop desde la app de escritorio, confirma en Claude y empiecen a diseñar juntos.',
  claudeDesktopAddTitle: 'Agrega Doop a Claude Desktop',
  claudeDesktopAddBody:
    'Haz clic en Agregar a Claude en la app de escritorio de Doop y confirma la instalación en Claude. La dirección de tu servidor Doop se completa sola.',
  claudeDesktopConnectTitle: 'Conecta tu cuenta de Doop',
  claudeDesktopConnectBody:
    'Activa la extensión en Claude. Entra a Doop en el navegador que se abre y aprueba la conexión.',
  claudeDesktopPointWithPrompt:
    'Abre un chat nuevo de Claude, activa Doop en el menú de herramientas y manda esto como primer mensaje.',
  claudeDesktopPointNoPrompt:
    'Abre un chat nuevo de Claude, activa Doop en el menú de herramientas y dile en qué lienzo trabajar.',

  claudePublicLede: 'El conector en línea de Claude necesita un servidor HTTPS accesible públicamente.',
  claudeLocalTitle: 'Usa la conexión de escritorio para este servidor',
  claudeLocalBody:
    'Esta dirección de Doop es local o usa HTTP. Elige App de escritorio arriba para conectar desde tu equipo, o abre Doop en su dirección HTTPS pública.',

  claudeWebLede: 'Agrega Doop a tu cuenta de Claude, aprueba la conexión y empieza a diseñar. Sin descargar nada.',
  claudeWebAddTitle: 'Agrega Doop a Claude',
  claudeWebAddBody:
    'Abre Claude con el nombre y la dirección del servidor de Doop ya completos. Revisa los datos y agrega el conector.',
  addToClaude: 'Agregar a Claude',
  claudeWebApproveBody: 'Haz clic en Conectar en el conector nuevo. Se abre una pestaña del navegador para que apruebes la conexión.',
  claudeWebPointWithPrompt: 'En un chat nuevo activa Doop en el menú de herramientas y manda esto como primer mensaje.',
  claudeWebPointNoPrompt: 'En un chat nuevo activa Doop en el menú de herramientas y dile en qué lienzo trabajar.',

  chatgptPublicLede: 'ChatGPT necesita una dirección HTTPS pública o un túnel seguro para llegar a este servidor Doop.',
  chatgptReachTitle: 'Haz accesible tu servidor Doop',
  chatgptReachBody:
    'ChatGPT no puede llegar a esta dirección directamente. Abre tu dirección HTTPS pública de Doop y empieza la conexión ahí, o configura un OpenAI Secure MCP Tunnel para este servidor.',
  chatgptGuide: 'Ver guía de configuración de ChatGPT',

  chatgptLede: 'Sin descargas. Abre ChatGPT, pega la dirección del servidor de abajo y aprueba la conexión con Doop.',
  chatgptOpenTitle: 'Abre los plugins de ChatGPT',
  chatgptOpenBefore: 'Haz clic en el botón ',
  chatgptOpenMiddle: ' de la página de Plugins y luego en ',
  chatgptOpenAfter: '. Tu cuenta o espacio de trabajo tiene que permitir servidores propios.',
  chatgptOpenButton: 'Abrir configuración de ChatGPT',
  chatgptAddTitle: 'Agrega Doop y entra',
  chatgptAddBefore: 'Llámalo ',
  chatgptAddDescribe: ', descríbelo como un lienzo de diseño y pega esto como URL del servidor MCP. Elige ',
  chatgptAddReview: ', revisa los permisos y selecciona ',
  chatgptAddAfter: '. Entra a Doop cuando te lo pida e instala el plugin que resulta.',
  chatgptPointWithPrompt: 'Abre un chat nuevo, escribe @ y elige Doop, y manda esto como primer mensaje.',
  chatgptPointNoPrompt: 'Abre un chat nuevo, escribe @ y elige Doop, y dile en qué lienzo trabajar.',

  codexLede: 'Agrega Doop desde la app de escritorio, entra y empieza a diseñar con Codex.',
  codexAddTitle: 'Agrega Doop a Codex',
  codexAddBody:
    'Doop Desktop configura Codex por ti. Funciona con Codex CLI y con la pestaña Codex de la app de escritorio de ChatGPT.',
  codexSignInTitle: 'Entra desde Codex',
  codexSignInBody:
    'Abre un chat nuevo de Codex. Si Doop pide autenticación, entra desde sus ajustes MCP. Para Codex CLI, corre el comando de abajo y aprueba la conexión en tu navegador.',

  cursorLede: 'Agrega Doop a Cursor, entra y empiecen a diseñar juntos.',
  cursorAddTitle: 'Agrega Doop a Cursor',
  cursorAddBody: 'Abre Cursor y revisa la conexión del servidor. Sin descargar archivos.',
  cursorApproveBody:
    'Activa el servidor doop en Cursor y completa el ingreso en el navegador. Después tu agente puede trabajar en los lienzos a los que tienes acceso.',
  cursorPointWithPrompt: 'Abre el chat de Agent y manda esto como primer mensaje.',
  cursorPointNoPrompt: 'Abre el chat de Agent y dile en qué lienzo trabajar.',

  mcpLede: 'Doop es un servidor MCP streamable-HTTP con OAuth. Cualquier cliente que lo soporte puede diseñar aquí.',
  mcpConfigTitle: 'Agrega este servidor a la config MCP de tu cliente',
  mcpConfigBefore: 'Windsurf, Zed, Cline y VS Code leen un archivo JSON como este. Pega la entrada ',
  mcpConfigAfter: ' ahí.',
  mcpApproveBody:
    'La primera vez que tu cliente se conecta, se abre una pestaña del navegador para autorizarlo. Después el agente trabaja como tú y sus cambios quedan a tu nombre.',

  connectAgentTitle: 'Conectar {name}',
  claudeMethodAria: 'Forma de conectar Claude',
  desktopApp: 'App de escritorio',
  connectOnline: 'Conectar en línea',
  connectionHelp: 'Ayuda con la conexión',
  helpBefore: 'Si Claude te pide entrar primero, vuelve aquí y haz clic otra vez en Agregar a Claude. También puedes usar ',
  helpAfter: ' en Claude con esta dirección:',
  headlessBefore: '¿Sin navegador para entrar (n8n, Mastra, CI)? Crea una agent key en ',
  headlessLink: 'Ajustes → Agent keys',
  headlessMiddle: ' y mándala como ',
  headlessAfter: '. La key actúa como tú, en los lienzos a los que llegas.',
  done: 'Listo',

  arrived: '{name} llegó: funcionó',
  listening: 'esperando a {name}…',
  yourAgent: 'tu agente',

  codexSetupTitle: 'Abre el servidor Doop que corresponde',
  codexSetupBody:
    'Este link de configuración es de otro servidor Doop o está incompleto. Abre Conectar IA en la app de escritorio de ese servidor, o usa la configuración manual de Codex en tu navegador.',
  backToDoop: 'Volver a Doop',
} as const
