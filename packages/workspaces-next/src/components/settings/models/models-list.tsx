import { useQuery } from "@tanstack/react-query";
import { composerConfigQuery } from "@/components/composer/composer-queries";
import { useComposerStore } from "@/components/composer/composer-store";
import { compactTokens } from "@/components/composer/utils/compact-tokens";
import { serverSettingsQuery } from "../general/general-queries";

// Ajustes → Modelos: each model, which one new workspaces get, and its context window once a run has reported it.
export const ModelsList = () => {
  const config = useQuery(composerConfigQuery);
  const settings = useQuery(serverSettingsQuery);
  const windowByModel = useComposerStore((state) => state.windowByModel);

  return (
    <div className="settings-card" id="settings-models">
      {config.data?.models.map((model) => {
        const contextWindow = windowByModel[model.id] ?? Object.entries(windowByModel).find(([name]) => name.startsWith(model.id))?.[1];
        const isDefault = settings.data?.defaults.model === model.id;
        return (
          <div className="settings-row" key={model.id}>
            <div>
              <div className="settings-label">
                {model.label}
                {isDefault ? (
                  <>
                    {" "}
                    <span className="settings-tag">Por defecto</span>
                  </>
                ) : null}
              </div>
              <div className="settings-hint">
                <code>{model.id}</code>
                {contextWindow ? ` · ventana de ${compactTokens(contextWindow)} tokens` : null}
              </div>
            </div>
            <span className="settings-hint">Anthropic · tu plan</span>
          </div>
        );
      })}
    </div>
  );
};
