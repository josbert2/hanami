import { Icon } from "~web/components/icon";
import type { LofitoWeatherKind } from "~web/utils/lofito-catalog";
import { cn } from "~web/utils/helpers";
import {
  getSceneVideoUrl,
  selectScene,
  signalCurrentScene,
  signalIsSceneNight,
  signalSceneHasWeather,
  stepScene,
  toggleSceneNight,
  toggleSceneWeather,
} from "~web/utils/lofito-scene";

interface SceneToggleProps {
  icon: string;
  label: string;
  isActive: boolean;
  onClick: () => void;
}

const WEATHER_LABELS: Record<LofitoWeatherKind, { icon: string; label: string }> = {
  rain: { icon: "icon-cloud-rain", label: "Lluvia" },
  snow: { icon: "icon-snowflake", label: "Nieve" },
  fire: { icon: "icon-flame", label: "Fogata" },
};

const SceneToggle = ({ icon, label, isActive, onClick }: SceneToggleProps) => (
  <button
    type="button"
    title={label}
    aria-pressed={isActive}
    onClick={onClick}
    className={cn(
      "flex items-center justify-center w-7 h-7 rounded-md backdrop-blur-sm transition-colors",
      isActive
        ? "bg-[#8e61e3] text-white"
        : "bg-black/50 text-[#ccc] hover:text-white hover:bg-black/70",
    )}
  >
    <Icon name={icon} size={13} />
  </button>
);

export const LofitoScenePlayer = () => {
  const currentScene = signalCurrentScene.value;
  if (!currentScene) return null;
  const { lofitoSet, scene } = currentScene;
  const hasNightVariant = Boolean(scene.nightVideo ?? scene.weatherNightVideo);
  const isNight = signalIsSceneNight.value && hasNightVariant;
  const hasWeather = signalSceneHasWeather.value && Boolean(scene.weatherVideo);
  const videoUrl = getSceneVideoUrl(scene, isNight, hasWeather);
  const weatherLabel = scene.weatherKind ? WEATHER_LABELS[scene.weatherKind] : null;

  return (
    <div
      className="group relative shrink-0 mx-3 mt-3 aspect-video overflow-hidden rounded-md bg-[#141414]"
      style={{ border: "1px solid #1f1f1f" }}
    >
      <video
        key={videoUrl}
        src={videoUrl}
        autoPlay
        muted
        loop
        playsInline
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div
        className="absolute inset-x-0 bottom-0 h-14 pointer-events-none"
        style={{ background: "linear-gradient(to top, rgba(0, 0, 0, 0.8), transparent)" }}
      />
      <span className="absolute left-2.5 bottom-2 text-[11px] text-white">
        {lofitoSet.name}
        <span className="text-[#bbb]"> · {scene.name}</span>
      </span>
      <div className="absolute top-2 right-2 flex gap-1.5">
        {hasNightVariant && (
          <SceneToggle
            icon={isNight ? "icon-moon" : "icon-sun"}
            label={isNight ? "Cambiar a día" : "Cambiar a noche"}
            isActive={isNight}
            onClick={toggleSceneNight}
          />
        )}
        {weatherLabel && (
          <SceneToggle
            icon={weatherLabel.icon}
            label={weatherLabel.label}
            isActive={hasWeather}
            onClick={toggleSceneWeather}
          />
        )}
        <SceneToggle
          icon="icon-close"
          label="Quitar escena"
          isActive={false}
          onClick={() => selectScene(null)}
        />
      </div>
      <button
        type="button"
        title="Escena anterior"
        onClick={() => stepScene(-1)}
        className="absolute left-1.5 top-1/2 -translate-y-1/2 flex items-center justify-center w-7 h-7 rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <Icon name="icon-skip-back" size={12} />
      </button>
      <button
        type="button"
        title="Escena siguiente"
        onClick={() => stepScene(1)}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center justify-center w-7 h-7 rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <Icon name="icon-skip-forward" size={12} />
      </button>
    </div>
  );
};
