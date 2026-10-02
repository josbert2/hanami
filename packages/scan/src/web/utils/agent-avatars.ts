import { signal } from "@preact/signals";
import { buildLensApiUrl } from "./build-lens-api-url";

const AVATARS_PATH = "/__react-scan/kits/avatares";
const HEX_CHANNEL_MAX = 255;

// Each Claude session (by name) can have its own color; the island paints the character with the one at work.
export const signalAgentAvatars = /* @__PURE__ */ signal<Record<string, string>>({});
// A color tried from the settings, shown for a moment over whatever the island is doing.
export const signalAvatarPreview = /* @__PURE__ */ signal<string | null>(null);

export const AVATAR_COLORS = [
  "#3b9eff",
  "#8b5cf6",
  "#ec4899",
  "#f43f5e",
  "#ff8a3d",
  "#facc15",
  "#34d399",
  "#22d3ee",
];

export const loadAgentAvatars = async () => {
  try {
    const response = await fetch(buildLensApiUrl(AVATARS_PATH));
    if (response.ok) signalAgentAvatars.value = (await response.json()).avatares ?? {};
  } catch {
    // Without the lens server the characters keep their default look.
  }
};

export const setAgentAvatar = async (agentName: string, color: string | null) => {
  const { [agentName]: _previous, ...others } = signalAgentAvatars.peek();
  signalAgentAvatars.value = color ? { ...others, [agentName]: color } : others;
  await fetch(buildLensApiUrl(`${AVATARS_PATH}/${encodeURIComponent(agentName)}`), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ color }),
  });
};

// The local companion engine takes its body color as an [r, g, b] triple from 0 to 1.
export const toUnitRgb = (hexColor: string) =>
  [1, 3, 5].map(
    (offset) => Number.parseInt(hexColor.slice(offset, offset + 2), 16) / HEX_CHANNEL_MAX,
  );
