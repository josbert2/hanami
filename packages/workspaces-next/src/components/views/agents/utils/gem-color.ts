import { GEMS } from "@legacy-ui/agent-avatar.js";

export const gemColor = (color: string | undefined) => {
  const gem = GEMS.find(([name]) => name === color);
  return gem
    ? `rgb(${gem[1].join(" ")})`
    : /^#[0-9a-f]{6}$/i.test(color ?? "")
      ? (color ?? "")
      : "var(--dim)";
};
