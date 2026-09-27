import { Icon } from "~web/components/icon";
import { playEffectMix } from "~web/utils/lofito-ambience";
import { LOFITO_SETS } from "~web/utils/lofito-catalog";
import { cn } from "~web/utils/helpers";
import { selectScene, signalSceneId } from "~web/utils/lofito-scene";

export const LofitoSceneList = () => (
  <>
    {LOFITO_SETS.map((lofitoSet) => (
      <div key={lofitoSet.id} className="flex flex-col mb-1">
        <div className="flex items-center gap-2 mx-1.5 px-2 pt-2 pb-1">
          <span className="flex-1 truncate text-[10.5px] uppercase tracking-wide text-[#777]">
            {lofitoSet.name}
          </span>
          <button
            type="button"
            title="Poner los sonidos de este set en Ambiente"
            onClick={() => playEffectMix(lofitoSet.effectIds)}
            className="flex items-center gap-1 h-5 px-1.5 rounded text-[10px] text-[#999] hover:text-white hover:bg-[#1e1e1e] transition-colors"
          >
            <Icon name="icon-volume" size={10} />
            sonidos
          </button>
        </div>
        {lofitoSet.scenes.map((scene) => {
          const isCurrent = scene.id === signalSceneId.value;
          return (
            <button
              key={scene.id}
              type="button"
              onClick={() => selectScene(isCurrent ? null : scene.id)}
              className={cn(
                "flex items-center gap-2.5 mx-1.5 px-2 py-1.5 rounded text-left transition-colors",
                isCurrent ? "bg-[#8e61e3]/12" : "hover:bg-[#141414]",
              )}
            >
              <Icon
                name="icon-gallery-horizontal-end"
                size={11}
                className={cn("shrink-0", isCurrent ? "text-[#8e61e3]" : "text-[#555]")}
              />
              <span className={cn("flex-1 truncate", isCurrent ? "text-[#cdb8ff]" : "text-white")}>
                {scene.name}
              </span>
              <span className="flex items-center gap-1 shrink-0 text-[#555]">
                {(scene.nightVideo ?? scene.weatherNightVideo) && (
                  <Icon name="icon-moon" size={10} />
                )}
                {scene.weatherKind === "rain" && <Icon name="icon-cloud-rain" size={10} />}
                {scene.weatherKind === "snow" && <Icon name="icon-snowflake" size={10} />}
                {scene.weatherKind === "fire" && <Icon name="icon-flame" size={10} />}
              </span>
            </button>
          );
        })}
      </div>
    ))}
  </>
);
