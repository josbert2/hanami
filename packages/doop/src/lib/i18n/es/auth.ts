/** The signed-out screens: sign-in, sign-up, password reset, OAuth consent,
 *  the desktop app's browser hand-offs, and the "view as" banner. */
export const auth = {
  networkError: 'No se pudo conectar con Doop: revisa tu conexión y vuelve a intentarlo.',
  unreachable: 'No se pudo conectar con Doop: puede que se esté reiniciando. Inténtalo en un momento.',
  somethingWentWrong: 'Algo salió mal',
  somethingWentWrongTitle: 'Algo salió mal.',

  titleSignin: 'Hola de nuevo.',
  titleSignup: 'Crea tu cuenta.',
  titleForgot: 'Restablece tu contraseña.',
  titleReset: 'Elige una contraseña nueva.',

  forgotBlurb: 'Escribe el correo de tu cuenta y te mandamos un link para restablecerla.',
  resetBlurb: 'Elige una contraseña nueva para tu cuenta.',
  /* "A shared canvas for humans & agents. Sign in to your canvases." —
     "& agents" is set in the brand colour */
  taglineBefore: 'Un lienzo compartido entre personas',
  taglineEmphasis: 'y agentes',
  taglineAfter: '.',
  taglineSignin: 'Entra a tus lienzos.',
  taglineSignup: 'Regístrate para empezar a diseñar.',

  signInWith: 'Entrar con {provider}',
  signUpWith: 'Registrarse con {provider}',
  or: 'o',

  nameLabel: 'Nombre',
  emailLabel: 'Correo',
  emailPlaceholder: 'tu@ejemplo.com',
  passwordLabel: 'Contraseña',
  newPasswordLabel: 'Contraseña nueva',
  passwordPlaceholder: 'Al menos 8 caracteres',
  forgotPassword: '¿Olvidaste tu contraseña?',

  signIn: 'Entrar',
  signUp: 'Registrarse',
  sendResetLink: 'Enviar link',
  setNewPassword: 'Guardar contraseña nueva',
  noAccountSignUp: '¿No tienes cuenta? Regístrate',
  haveAccountSignIn: '¿Ya tienes cuenta? Entra',
  createAccountInstead: 'Mejor crear una cuenta',
  signInInstead: 'Mejor entrar',
  resendVerification: 'Reenviar correo de verificación',

  ssoAccountNotLinked:
    'Ese correo ya tiene una cuenta de Doop que no se pudo vincular sola: entra con correo y contraseña.',
  ssoEmailMismatch: 'El correo con el que entraste no coincide con la cuenta desde la que empezaste: vuelve a intentarlo.',
  ssoEmailMissing: 'Tu proveedor de identidad no compartió un correo, y Doop lo necesita para que entres.',
  ssoDesktopHandoff:
    'Ese link para entrar venció: empieza de nuevo y termina en tu navegador en un par de minutos.',
  ssoFailed: 'No se pudo entrar: vuelve a intentarlo o usa correo y contraseña.',
  startFailed: 'No se pudo iniciar el ingreso: vuelve a intentarlo o usa correo y contraseña.',
  browserSignInNotice: 'Termina de entrar en tu navegador: Doop te deja dentro aquí apenas vuelvas.',
  verificationSent: 'Correo de verificación enviado: revisa tu bandeja.',
  resetLinkSent: 'Si hay una cuenta con ese correo, el link ya va en camino.',
  resetLinkInvalid: 'Este link no es válido o venció: pide uno nuevo.',
  passwordUpdated: 'Contraseña actualizada: entra con la nueva.',
  emailNotVerified: 'Este correo todavía no está verificado.',
  noAccountFound: 'No hay ninguna cuenta con este correo.',
  accountExists: 'Ya existe una cuenta con este correo.',
  verifyEmailSent: 'Casi listo: mandamos un link de verificación a {email}. Ábrelo para activar tu cuenta.',

  consentTitle: '¿Conectar {name}?',
  consentTitleGeneric: 'Conecta tu agente',
  consentSignedInAs: 'Sesión iniciada como {email}',
  consentScope:
    'Este agente podrá leer tu perfil y leer, crear, editar y eliminar diseños en los lienzos a los que tienes acceso. Sus cambios quedarán a nombre de tu cuenta.',
  consentExpired: 'Esta solicitud de conexión venció. Empieza de nuevo desde tu agente.',
  consentLoadFailed: 'No se pudo cargar la conexión.',
  consentFinishFailedRetry: 'No se pudo terminar de conectar. Empieza de nuevo desde tu agente.',
  consentFinishFailed: 'No se pudo terminar de conectar.',
  connecting: 'Conectando…',
  connect: 'Conectar',

  desktopLinkIncomplete: 'Este link para entrar está incompleto: vuelve a la app de Doop e inténtalo de nuevo.',
  desktopStartFailed: 'No se pudo iniciar el ingreso: vuelve a la app de Doop e inténtalo de nuevo.',
  desktopSigningIn: 'Entrando…',
  desktopToProvider: 'Te llevamos a tu proveedor de identidad para la app de Doop.',
  desktopSignedIn: 'Ya entraste.',
  desktopHandoffFailed: 'No se pudo pasar el ingreso a la app de Doop. Vuelve a la app e inténtalo de nuevo.',
  desktopSendingBack: 'Te devolvemos a la app de Doop… Después puedes cerrar esta pestaña.',
  openDoop: 'Abrir Doop',
  desktopConnectTitle: 'De vuelta a la app de Doop.',
  desktopConnectBody:
    'Doop termina de conectar en la app, para la cuenta con sesión iniciada ahí. Después puedes cerrar esta pestaña.',
  desktopConnectFailed: 'No se pudo pasar la conexión a la app de Doop. Vuelve a la app e inténtalo de nuevo.',

  /* "Viewing as <name> — read only, expires after 15 minutes." */
  viewingAsBefore: 'Viendo como',
  viewingAsAfter: ': solo lectura, vence en 15 minutos.',
  stopViewing: 'Dejar de ver',
  leaving: 'Saliendo…',
} as const
