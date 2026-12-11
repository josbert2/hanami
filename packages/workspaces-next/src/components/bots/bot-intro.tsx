import type { CSSProperties } from "react";
import { BOT_DEFAULT_COLOR, useBot } from "./bots-query";
import { BotFace } from "./winkfold/winkfold-face";

// Arriba del chat de un bot (como en Orca): su ficha (mascota, nombre, qué hace) y su saludo, que es suyo y no de un
// workspace. No es un mensaje guardado: se arma con lo que dice SOUL.md al crearlo.
export const BotIntro = ({ botId }: { botId: string }) => {
  const bot = useBot(botId);
  if (!bot) return null;
  const style = { "--bot-color": bot.color ?? BOT_DEFAULT_COLOR } as CSSProperties;
  const job = bot.description?.trim().replace(/\.$/, "");
  return (
    <div className="bot-intro" style={style}>
      <header className="bot-intro-card">
        <span className="bot-intro-mascot">
          <BotFace bot={bot} />
        </span>
        <span className="bot-intro-text">
          <strong>{bot.name}</strong>
          <em>Tu bot · corre con Claude Code en este equipo</em>
        </span>
      </header>
      <div className="bot-intro-hello">
        <p className="bot-intro-who">
          <span className="bot-intro-mascot is-small">
            <BotFace bot={bot} />
          </span>
          {bot.name}
        </p>
        <p>
          Hola, soy {bot.name}, tu bot nuevo en Workspaces.{job ? ` Me encargo de esto: ${job.charAt(0).toLowerCase()}${job.slice(1)}.` : ""}
        </p>
        <p>Lo que me enseñes lo guardo en mi memoria. ¿En qué quieres que trabaje primero?</p>
      </div>
    </div>
  );
};
