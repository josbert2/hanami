import { Icon } from "~web/components/icon";
import {
  playEffectMix,
  setEffectLevel,
  signalActiveEffectCount,
  signalAmbienceError,
  signalEffectLevels,
  stopAllEffects,
  toggleEffect,
} from "~web/utils/lofito-ambience";
import { LOFITO_EFFECTS } from "~web/utils/lofito-catalog";
import { cn } from "~web/utils/helpers";
import { signalCurrentScene } from "~web/utils/lofito-scene";

export const LofitoAmbienceList = () => {
  const effectLevels = signalEffectLevels.value;
  const activeEffectCount = signalActiveEffectCount.value;
  const currentScene = signalCurrentScene.value;

  return (
    <>
      <div className="flex items-center gap-1.5 mx-1.5 px-2 pt-1 pb-2">
        <span className="flex-1 text-[10.5px] text-[#777]">
          {activeEffectCount ? `${activeEffectCount} sonando` : "Mezcla sonidos sobre la música"}
        </span>
        {currentScene && (
          <button
            type="button"
            onClick={() => playEffectMix(currentScene.lofitoSet.effectIds)}
            className="h-6 px-2 rounded text-[10.5px] text-[#cdb8ff] bg-[#8e61e3]/15 hover:bg-[#8e61e3]/25 transition-colors"
          >
            Sonidos de {currentScene.lofitoSet.name}
          </button>
        )}
        {activeEffectCount > 0 && (
          <button
            type="button"
            onClick={stopAllEffects}
            className="h-6 px-2 rounded text-[10.5px] text-[#999] hover:text-white hover:bg-[#1e1e1e] transition-colors"
          >
            Apagar todo
          </button>
        )}
      </div>

      {signalAmbienceError.value && (
        <div className="mx-3 mb-2 px-2.5 py-1.5 rounded bg-[#ef4444]/10 text-[11px] text-[#fca5a5]">
          {signalAmbienceError.value}
        </div>
      )}

      {LOFITO_EFFECTS.map((effect) => {
        const level = effectLevels[effect.id];
        const isActive = level !== undefined;
        return (
          <div
            key={effect.id}
            className={cn(
              "flex items-center gap-2.5 mx-1.5 px-2 py-1 rounded",
              isActive && "bg-[#8e61e3]/12",
            )}
          >
            <button
              type="button"
              aria-pressed={isActive}
              onClick={() => toggleEffect(effect.id)}
              className="flex items-center gap-2.5 flex-1 min-w-0 h-6 text-left"
            >
              <span
                className={cn(
                  "flex items-center justify-center w-4 h-4 shrink-0 rounded-full transition-colors",
                  isActive ? "bg-[#8e61e3] text-white" : "text-[#555]",
                )}
              >
                <Icon name={isActive ? "icon-pause" : "icon-play"} size={9} />
              </span>
              <span className={cn("truncate", isActive ? "text-[#cdb8ff]" : "text-white")}>
                {effect.name}
              </span>
            </button>
            {isActive && (
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(level * 100)}
                aria-label={`Volumen de ${effect.name}`}
                onInput={(event) =>
                  setEffectLevel(effect.id, Number(event.currentTarget.value) / 100)
                }
                className="hover-editor-range w-24 shrink-0"
                style={{ "--range-fill": `${level * 100}%` }}
              />
            )}
          </div>
        );
      })}
    </>
  );
};
