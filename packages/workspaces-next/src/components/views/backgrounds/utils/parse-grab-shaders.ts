// js/grab-shaders.js from a section-grab (consola) ZIP: its shaders live in `const SPECS = [...]`.
export const parseGrabShaders = (source: string): PremiumShaderSpec[] => {
  const match = source.match(/const SPECS = (\[[\s\S]*?\]);\n/);
  if (!match?.[1]) return [];
  try {
    const parsed: unknown = JSON.parse(match[1]);
    return Array.isArray(parsed) ? parsed.filter((spec): spec is PremiumShaderSpec => Boolean(spec?.vs && spec?.fs && spec?.uniforms)) : [];
  } catch {
    return [];
  }
};
