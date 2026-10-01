export type MockupMode = "rediseno" | "variantes" | "estados" | "tamanos";

export interface MockupModeOption {
  value: MockupMode;
  label: string;
  description: string;
}

export const MOCKUP_TYPE = "mockup";
export const MOCKUP_IMPLEMENTATION_TYPE = "implementar-mockup";
export const MOCKUP_TYPE_ATTRIBUTE = "tipo";
export const MOCKUP_MODE_ATTRIBUTE = "modoMockup";
export const MOCKUP_REFERENCE_ATTRIBUTE = "referenciaMobbin";
export const MOCKUP_HTML_ATTRIBUTE = "htmlComponente";
export const MOCKUP_TOKENS_ATTRIBUTE = "tokensDiseno";
export const MOCKUP_LINK_ATTRIBUTE = "enlaceMockup";
export const MOCKUP_FILE_ATTRIBUTE = "archivoMockup";
export const MOCKUP_ERROR_ATTRIBUTE = "errorMockup";
export const LOCAL_MOCKUP_DESTINATION = "__claude-p__";
export const LOCAL_GENERATOR_NAME = "claude -p";
export const DEFAULT_MOCKUP_MODE: MockupMode = "variantes";

export const MOCKUP_MODES: Array<MockupModeOption> = [
  { value: "rediseno", label: "Rediseño", description: "Una propuesta nueva del componente." },
  {
    value: "variantes",
    label: "3 variantes",
    description: "Tres direcciones distintas lado a lado para elegir.",
  },
  {
    value: "estados",
    label: "Estados",
    description: "Vacío, cargando, error, lleno y con texto largo.",
  },
  { value: "tamanos", label: "Tamaños", description: "El mismo componente a 390, 768 y 1280 px." },
];

export const getMockupMode = (mode: string | undefined) =>
  MOCKUP_MODES.find((option) => option.value === mode) ?? MOCKUP_MODES[1];

export const MOCKUP_VARIANT_CHOICES = ["Variante 1", "Variante 2", "Variante 3"];

export const MOCKUP_VARIATION_PRESETS: Array<{
  label: string;
  mode: MockupMode;
  feedback: string;
}> = [
  {
    label: "3 variantes",
    mode: "variantes",
    feedback: "Tres variantes nuevas a partir de este mockup",
  },
  {
    label: "Más compacto",
    mode: "rediseno",
    feedback: "Más compacto: menos aire y menos texto, misma información",
  },
  { label: "Más aire", mode: "rediseno", feedback: "Con más aire y jerarquía más clara" },
  { label: "Estados", mode: "estados", feedback: "Este diseño en sus estados" },
];
