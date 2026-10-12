import { getCurrentWindow } from "@tauri-apps/api/window";
import { useEffect, useState } from "react";
import { api } from "@/api";
import { SECOND_MS } from "@/constants";
import { playTickSound } from "@/utils/play-tick-sound";

export const Countdown = () => {
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    let tickTimer = 0;
    let isCancelled = false;
    void Promise.all([api.countdownSeconds(), api.getSettings()]).then(([seconds, settings]) => {
      if (isCancelled) return;
      setSecondsLeft(seconds);
      if (settings.sounds) playTickSound();
      void getCurrentWindow().show();
      tickTimer = window.setInterval(() => {
        setSecondsLeft((current) => {
          if (current > 1 && settings.sounds) playTickSound();
          return Math.max(current - 1, 0);
        });
      }, SECOND_MS);
    });
    return () => {
      isCancelled = true;
      window.clearInterval(tickTimer);
    };
  }, []);

  return (
    <div className="grid h-full place-items-center">
      <div className="hud grid size-[144px] place-items-center rounded-full">
        {secondsLeft > 0 && (
          <span key={secondsLeft} className="animate-count text-[64px] leading-none font-semibold tabular-nums">
            {secondsLeft}
          </span>
        )}
      </div>
    </div>
  );
};
