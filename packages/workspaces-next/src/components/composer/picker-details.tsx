import type { ComposerSettingKey, PickerDetail } from "./composer-types";

const PickerSvg = ({ children }: { children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" width="15" height="15">
    {children}
  </svg>
);

const CLAUDE_MARK = (
  <PickerSvg>
    <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"></path>
  </PickerSvg>
);

// Codex (OpenAI): the hexagonal knot, drawn with lines like the rest.
const CODEX_MARK = (
  <PickerSvg>
    <path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z"></path>
    <path d="M9 10l-2 2 2 2M12.5 14H16"></path>
  </PickerSvg>
);

const GAUGE_ICON = (
  <PickerSvg>
    <path d="m12 14 4-4"></path>
    <path d="M3.34 19a10 10 0 1 1 17.32 0"></path>
  </PickerSvg>
);

const PICKER_DETAILS: Record<ComposerSettingKey, Record<string, PickerDetail>> = {
  model: {
    auto: { icon: CLAUDE_MARK, description: "Haiku para rutina, Sonnet para preguntas, Opus para el resto" },
    "claude-opus-5-5": { icon: CLAUDE_MARK, description: "El más capaz, para trabajo difícil" },
    "claude-fable-5-1": { icon: CLAUDE_MARK, description: "El más nuevo de Anthropic" },
    "codex:gpt-6.1-terra": { icon: CODEX_MARK, description: "Eficiente, muy bueno con imágenes y usando el computador" },
    "codex:gpt-6.1-sol": { icon: CODEX_MARK, description: "Generación anterior, para código y el día a día" },
    "codex:gpt-6-astra": { icon: CODEX_MARK, description: "Generación anterior, para código complejo y trabajo pesado" },
    "codex:gpt-6-sol": { icon: CODEX_MARK, description: "Modelo antiguo, para código y el día a día" },
    "codex:gpt-6-luna": { icon: CODEX_MARK, description: "Rápido y económico, para tareas fáciles" },
    "codex:gpt-5.6-luna": { icon: CODEX_MARK, description: "Antiguo y rápido, para tareas simples" },
    "claude-sonnet-5-5": { icon: CLAUDE_MARK, description: "Rápido y capaz para el día a día" },
    "claude-haiku-4-5": { icon: CLAUDE_MARK, description: "El más rápido y económico" },
  },
  effort: {
    low: { meter: 1, description: "Responde rápido, piensa poco" },
    medium: { meter: 2, description: "Equilibrio entre velocidad y cuidado" },
    high: { meter: 3, description: "Piensa más a fondo" },
    xhigh: { meter: 4, description: "Para tareas difíciles" },
    max: { meter: 5, description: "Todo el razonamiento posible" },
  },
  access: {
    ask: {
      icon: (
        <PickerSvg>
          <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path>
        </PickerSvg>
      ),
      description: "Te pregunta antes de cada herramienta",
    },
    edits: {
      icon: (
        <PickerSvg>
          <path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"></path>
        </PickerSvg>
      ),
      description: "Edita archivos solo; pregunta por comandos",
    },
    sandbox: {
      icon: (
        <PickerSvg>
          <rect x="3" y="3" width="18" height="18" rx="3"></rect>
          <path d="m8 10 3 2-3 2M13 15h3"></path>
        </PickerSvg>
      ),
      description: "Edita y corre comandos solo, encerrado en la carpeta del proyecto",
    },
    full: {
      icon: (
        <PickerSvg>
          <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"></path>
        </PickerSvg>
      ),
      description: "Hace todo sin preguntar",
    },
    plan: {
      icon: (
        <PickerSvg>
          <path d="M3 6h18M3 12h12M3 18h8"></path>
        </PickerSvg>
      ),
      description: "Solo lee y propone un plan",
    },
  },
  mode: {
    auto: {
      icon: (
        <PickerSvg>
          <path d="M12 3v3M12 18v3M3 12h3M18 12h3"></path>
          <circle cx="12" cy="12" r="4"></circle>
        </PickerSvg>
      ),
      description: "Elige el modo según lo que pidas",
    },
    fast: {
      icon: (
        <PickerSvg>
          <path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z"></path>
        </PickerSvg>
      ),
      description: "Opus en esfuerzo medio, más ágil",
    },
    normal: {
      icon: (
        <PickerSvg>
          <path d="M4 17l6-6-6-6M12 19h8"></path>
        </PickerSvg>
      ),
      description: "Como la terminal, ahorra tokens",
      badge: "Recomendado",
    },
    full: {
      icon: (
        <PickerSvg>
          <path d="M12 3l2.6 5.6L20 11l-5.4 2.4L12 19l-2.6-5.6L4 11l5.4-2.4z"></path>
        </PickerSvg>
      ),
      description: "Subagentes, pedidos y verificación",
    },
    director: {
      icon: (
        <PickerSvg>
          <path d="M9 11l3 3 8-8"></path>
          <path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"></path>
        </PickerSvg>
      ),
      description: "Ciclo completo con el contexto del proyecto",
    },
    poteto: {
      // La cara de poteto (Lauren Tan, autora de pstack), con brillitos que saltan al pasar el mouse (composer-glass.css).
      icon: (
        <span className="poteto-avatar" aria-hidden="true">
          <img src="/modes/poteto.jpg" alt="" width={18} height={18} />
          <i className="poteto-sparkle is-one">✦</i>
          <i className="poteto-sparkle is-two">✦</i>
          <i className="poteto-sparkle is-three">✧</i>
        </span>
      ),
      description: "pstack: a fondo, código simple y verificado",
    },
  },
};

export const describePickerOption = (kind: ComposerSettingKey, value: string): PickerDetail => {
  const detail = PICKER_DETAILS[kind][value] ?? (kind === "model" && value.startsWith("codex:") ? { icon: CODEX_MARK } : {});
  return kind === "effort" ? { ...detail, icon: GAUGE_ICON, menuIcon: false } : detail;
};
