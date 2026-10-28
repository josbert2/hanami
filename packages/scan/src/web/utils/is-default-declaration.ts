import type { StyleDeclaration } from "~web/utils/get-applied-styles";

const ZERO_VALUE = /^0(px)?( 0(px)?){0,3}$/;
const ZERO_BORDER = /^(0(px)?( solid| none)?|none)$/;
const BOX_EDGE_PROPERTY = /^(margin|padding)(-(top|right|bottom|left|inline|block)(-(start|end))?)?$/;
const BORDER_PROPERTY = /^border(-(top|right|bottom|left))?(-width)?$/;

const RESET_VALUES: Record<string, string> = {
  "box-sizing": "border-box",
  "border-style": "solid",
  "border-width": "0px",
};

// Tailwind's preflight puts these on every element: they are noise when reading what an element brings of its own.
export const isDefaultDeclaration = ({ property, value }: StyleDeclaration) => {
  const trimmedValue = value.trim();
  if (RESET_VALUES[property] === trimmedValue) return true;
  if (BOX_EDGE_PROPERTY.test(property)) return ZERO_VALUE.test(trimmedValue);
  if (BORDER_PROPERTY.test(property)) return ZERO_BORDER.test(trimmedValue);
  return false;
};
