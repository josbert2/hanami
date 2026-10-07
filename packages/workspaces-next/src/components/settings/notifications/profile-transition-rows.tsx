import { useQuery } from "@tanstack/react-query";
import { profilesQuery } from "@/api/queries";
import { appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { SettingsRowText } from "@/components/settings/appearance/settings-row-text";
import { previewProfileTransition } from "@/components/profile-transition/play-profile-transition";
import { PROFILE_TRANSITION_VARIANTS, SOLID_FILL } from "@/components/profile-transition/profile-transition-constants";
import { BUILTIN_BACKGROUND_NAMES } from "@/components/views/backgrounds/backgrounds-constants";
import { BUILTIN_TEMPLATES } from "@/components/views/backgrounds/backgrounds-templates";
import { readImported, readUserTemplates } from "@/components/views/backgrounds/utils/read-saved-backgrounds";

// Ajustes → Mochi: how Mochi takes you to another profile, and what covers the screen meanwhile.
export const ProfileTransitionRows = () => {
  const values = useAppearanceStore((state) => state.values);
  const setAppearance = useAppearanceStore((state) => state.setAppearance);
  const profiles = useQuery(profilesQuery);
  const variant = appearanceText(values, "profileTransition");
  const fill = appearanceText(values, "profileTransitionFill");
  const backgrounds = [...Object.entries(BUILTIN_BACKGROUND_NAMES).map(([id, name]) => ({ id, name })), ...readImported().map(({ id, name }) => ({ id, name }))];
  const templates = [...BUILTIN_TEMPLATES, ...readUserTemplates()];
  const backgroundName = (id: string) => backgrounds.find((background) => background.id === id)?.name ?? id;
  const sample = profiles.data?.profiles.find((profile) => profile.id !== profiles.data?.activeId) ?? profiles.data?.profiles[0];
  return (
    <>
      <div className="settings-row">
        <SettingsRowText label="Al cambiar de perfil" hint="Mochi te lleva al otro perfil mientras la app se recarga." />
        <div className="pt-variants" role="radiogroup" aria-label="Transición al cambiar de perfil">
          {PROFILE_TRANSITION_VARIANTS.map((option) => (
            <button key={option.id} type="button" role="radio" aria-checked={variant === option.id} onClick={() => setAppearance({ profileTransition: option.id })}>
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <div className="settings-row" hidden={variant === "off"}>
        <SettingsRowText label="Fondo de la transición" hint="Sólido usa el color del perfil; los de Fondos se dibujan en vivo." />
        <div className="pt-fill-row">
          <select className="pt-fill-select" aria-label="Fondo de la transición" value={fill} onChange={(event) => setAppearance({ profileTransitionFill: event.target.value })}>
            <option value={SOLID_FILL}>Sólido (color del perfil)</option>
            <optgroup label="Fondos">
              {backgrounds.map((background) => (
                <option key={background.id} value={`bg:${background.id}`}>
                  {background.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Templates">
              {templates.map((template) => (
                <option key={template.id} value={`tpl:${template.id}`}>
                  {`${template.name} · ${backgroundName(template.backgroundId)}`}
                </option>
              ))}
            </optgroup>
          </select>
          <button type="button" className="pt-try" disabled={!sample} onClick={() => sample && previewProfileTransition({ name: sample.name, color: sample.color, detail: sample.description || "Vista previa" })}>
            Probar
          </button>
        </div>
      </div>
    </>
  );
};
