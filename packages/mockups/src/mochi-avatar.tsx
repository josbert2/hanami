import { useEffect, useRef } from "react";

// Mochi itself, drawn by Workspaces' own engine (window.MochiEngine, loaded once from the Workspaces app), in the
// state of the run: working, asking, done or failed. Falls back to nothing if Workspaces isn't up.
const ENGINE_URL = "http://localhost:5180/vendor/mochi-engine.js";
const RESOLUTION_SCALE = 2;

interface MochiBot {
  setState: (state: string, force?: boolean) => void;
  update: (stepSeconds: number) => void;
  draw: (context: CanvasRenderingContext2D, width: number, height: number) => void;
  busy: boolean;
}

declare global {
  interface Window {
    MochiEngine?: { BotEngine: new () => MochiBot };
  }
}

let engineLoading: Promise<void> | null = null;
const loadEngine = () => {
  if (window.MochiEngine) return Promise.resolve();
  engineLoading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = ENGINE_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("No se pudo cargar a Mochi"));
    document.head.append(script);
  });
  return engineLoading;
};

export const MochiAvatar = ({ state, size }: { state: string; size: number }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const botRef = useRef<MochiBot | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    let frame = 0;
    let isAlive = true;
    let last = performance.now();
    const paint = (time: number) => {
      const canvas = canvasRef.current;
      const bot = botRef.current;
      if (!isAlive || !canvas || !bot) return;
      bot.update(Math.min(0.1, (time - last) / 1000));
      last = time;
      const context = canvas.getContext("2d");
      if (context) {
        context.clearRect(0, 0, canvas.width, canvas.height);
        bot.draw(context, canvas.width, canvas.height);
      }
      frame = window.requestAnimationFrame(paint);
    };
    void loadEngine()
      .then(() => {
        if (!isAlive || !window.MochiEngine) return;
        botRef.current = new window.MochiEngine.BotEngine();
        botRef.current.setState(stateRef.current, true);
        frame = window.requestAnimationFrame(paint);
      })
      .catch(() => {});
    return () => {
      isAlive = false;
      window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    botRef.current?.setState(state);
  }, [state]);

  return <canvas ref={canvasRef} className="mochi-avatar" width={size * RESOLUTION_SCALE} height={size * RESOLUTION_SCALE} style={{ width: size, height: size }} aria-hidden="true" />;
};
