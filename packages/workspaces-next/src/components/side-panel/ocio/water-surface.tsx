import { useShallow } from "zustand/react/shallow";
import {
  MINUTE_MS,
  WATER_GOALS,
  WATER_INTERVALS,
  WATER_RING_CIRCUMFERENCE,
} from "./ocio-constants";
import { useOcioStore } from "./ocio-store";
import { drankWater, setWaterInterval, snoozeWater, testWaterNotice } from "./water-reminder";

// Agua: reminds you to drink every 30 or 60 minutes (the notice shows in the island).
export const WaterSurface = () => {
  const { water, setWater } = useOcioStore(
    useShallow((state) => ({
      water: state.water,
      setWater: state.setWater,
      waterTick: state.waterTick,
    })),
  );
  const now = Date.now();
  const due = water.interval ? water.last + water.interval * MINUTE_MS : 0;
  const minutesLeft = water.interval
    ? Math.max(0, Math.ceil((Math.max(due, water.snoozeUntil) - now) / MINUTE_MS))
    : 0;
  const progress = water.interval
    ? Math.min(1, (now - water.last) / (water.interval * MINUTE_MS))
    : 0;
  return (
    <div className="surface-ocio surface-water" id="surface-water">
      <div className="ocio-ring">
        <svg viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="44" className="ocio-ring-track"></circle>
          <circle
            cx="50"
            cy="50"
            r="44"
            className="ocio-ring-fill"
            style={{ strokeDashoffset: WATER_RING_CIRCUMFERENCE * (1 - progress) }}
          ></circle>
        </svg>
        <div>
          <b>{water.interval ? (minutesLeft ? `${minutesLeft} min` : "Ahora") : "—"}</b>
          <small>
            {water.interval
              ? minutesLeft
                ? "para el próximo vaso"
                : "toca tomar agua"
              : "recordatorio apagado"}
          </small>
        </div>
      </div>
      <div className="ocio-cups" aria-label={`${water.cups} de ${water.goal} vasos`}>
        {Array.from({ length: water.goal }, (_, index) => (
          <span key={index} className={index < water.cups ? "is-full" : ""}></span>
        ))}
      </div>
      <p className="ocio-cups-label">
        {water.cups} de {water.goal} vasos hoy
      </p>
      <div className="ocio-two">
        <button
          type="button"
          className="ocio-action is-water"
          data-ocio-drank=""
          onClick={drankWater}
        >
          <svg viewBox="0 0 24 24">
            <path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11Z"></path>
          </svg>
          Tomé agua
        </button>
        <button type="button" className="ocio-action" data-ocio-snooze="" onClick={snoozeWater}>
          En 10 min
        </button>
      </div>
      <div className="ocio-setting">
        <div>
          Cada cuánto<small>Te avisa arriba, en la isla</small>
        </div>
        <div className="ocio-seg">
          {WATER_INTERVALS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              data-ocio-interval={value}
              aria-pressed={water.interval === value}
              onClick={() => setWaterInterval(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="ocio-setting">
        <div>
          Vasos al día<small>Tu meta</small>
        </div>
        <div className="ocio-seg">
          {WATER_GOALS.map((value) => (
            <button
              key={value}
              type="button"
              data-ocio-goal={value}
              aria-pressed={water.goal === value}
              onClick={() => setWater({ goal: value })}
            >
              {value}
            </button>
          ))}
        </div>
      </div>
      <div className="ocio-setting">
        <div>
          Probar el aviso<small>Lo muestra ahora en la isla, como cuando toca</small>
        </div>
        <button
          type="button"
          className="ocio-mini"
          data-ocio-water-test=""
          onClick={testWaterNotice}
        >
          Probar
        </button>
      </div>
      <div className="ocio-setting">
        <div>
          No avisar si Claude te espera<small>Primero el permiso, después el agua</small>
        </div>
        <button
          type="button"
          className="switch"
          data-ocio-skip=""
          role="switch"
          aria-checked={water.skipWhenWaiting}
          onClick={() => setWater({ skipWhenWaiting: !water.skipWhenWaiting })}
        >
          <i></i>
        </button>
      </div>
    </div>
  );
};
