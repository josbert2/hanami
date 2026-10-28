export interface ResolvedDeclarationValue {
  value: string;
  resolvedValue: string | null;
}

const EMPTY_VAR_CHAIN = /^(\s*var\(--[\w-]+,\s*\)\s*)+$/;

// Tailwind composes some properties from empty var() fallbacks ("var(--tw-ordinal,) var(--tw-slashed-zero,)…"); the
// written value says nothing, so the computed one replaces it. Any other var() keeps its name and shows what it resolves to.
export const resolveDeclarationValue = (
  computedStyle: CSSStyleDeclaration,
  property: string,
  value: string,
): ResolvedDeclarationValue => {
  if (!value.includes("var(")) return { value, resolvedValue: null };
  const computedValue = computedStyle.getPropertyValue(property).trim();
  if (EMPTY_VAR_CHAIN.test(value)) return { value: computedValue || "normal", resolvedValue: null };
  return { value, resolvedValue: computedValue && computedValue !== value ? computedValue : null };
};
