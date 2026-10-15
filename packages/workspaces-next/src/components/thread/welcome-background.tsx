import { appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { readWelcomeAscii } from "@/components/settings/welcome-bg/welcome-ascii-options";
import GradientASCII from "@/vendor/gradient-ascii/GradientASCII";
import "@/styles/welcome-background.css";

// Ajustes → Inicio: the animated glyph gradient behind the welcome of a new session (big Mochi and the composer).
export const WelcomeBackground = () => {
  const isOn = useAppearanceStore((state) => appearanceText(state.values, "welcomeAsciiOn") === "on");
  const raw = useAppearanceStore((state) => state.values.welcomeAscii);
  const opacity = useAppearanceStore((state) => Number(state.values.welcomeAsciiOpacity ?? 100));
  if (!isOn) return null;
  const options = readWelcomeAscii(raw);
  return <GradientASCII {...options} className="welcome-ascii" style={{ opacity: opacity / 100 }} />;
};
