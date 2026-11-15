import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import { useEffect, useRef, useState } from "react";

export type OfficeGame = "pong" | "snake";

const WIDTH_PX = 480;
const HEIGHT_PX = 320;
const WIN_SCORE = 5;
const PADDLE_HEIGHT_PX = 56;
const PADDLE_WIDTH_PX = 8;
const BALL_PX = 8;
const PLAYER_SPEED_PX_S = 340;
const CPU_SPEED_PX_S = 230;
const BALL_SPEED_PX_S = 300;
const SNAKE_CELL_PX = 16;
const SNAKE_STEP_MS = 110;

// Ping-pong against the office (W/S or ↑/↓), first to five.
const usePong = (canvas: HTMLCanvasElement | null, onScore: (you: number, cpu: number) => void) => {
  useEffect(() => {
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const pressed = new Set<string>();
    let you = HEIGHT_PX / 2 - PADDLE_HEIGHT_PX / 2;
    let cpu = you;
    let ball = { x: WIDTH_PX / 2, y: HEIGHT_PX / 2, speedX: BALL_SPEED_PX_S, speedY: BALL_SPEED_PX_S * 0.5 };
    let score = { you: 0, cpu: 0 };
    let last = performance.now();
    let frame = 0;
    const serve = (towardsYou: boolean) => {
      ball = { x: WIDTH_PX / 2, y: HEIGHT_PX / 2, speedX: towardsYou ? -BALL_SPEED_PX_S : BALL_SPEED_PX_S, speedY: (Math.random() - 0.5) * BALL_SPEED_PX_S };
    };
    const step = (now: number) => {
      const seconds = Math.min(0.03, (now - last) / 1000);
      last = now;
      const direction = (pressed.has("ArrowDown") || pressed.has("s") ? 1 : 0) - (pressed.has("ArrowUp") || pressed.has("w") ? 1 : 0);
      you = Math.max(0, Math.min(HEIGHT_PX - PADDLE_HEIGHT_PX, you + direction * PLAYER_SPEED_PX_S * seconds));
      const cpuTarget = ball.y - PADDLE_HEIGHT_PX / 2;
      cpu += Math.max(-CPU_SPEED_PX_S * seconds, Math.min(CPU_SPEED_PX_S * seconds, cpuTarget - cpu));
      ball.x += ball.speedX * seconds;
      ball.y += ball.speedY * seconds;
      if (ball.y < 0 || ball.y > HEIGHT_PX - BALL_PX) ball.speedY *= -1;
      const hits = (paddleY: number) => ball.y + BALL_PX > paddleY && ball.y < paddleY + PADDLE_HEIGHT_PX;
      if (ball.x < 16 + PADDLE_WIDTH_PX && ball.speedX < 0 && hits(you)) {
        ball.speedX = -ball.speedX * 1.05;
        ball.speedY += (ball.y - (you + PADDLE_HEIGHT_PX / 2)) * 4;
      }
      if (ball.x > WIDTH_PX - 16 - PADDLE_WIDTH_PX - BALL_PX && ball.speedX > 0 && hits(cpu)) ball.speedX = -ball.speedX * 1.05;
      if (ball.x < -BALL_PX || ball.x > WIDTH_PX) {
        score = ball.x < 0 ? { ...score, cpu: score.cpu + 1 } : { ...score, you: score.you + 1 };
        onScore(score.you, score.cpu);
        serve(ball.x > 0);
      }
      context.fillStyle = "#2f7d4f";
      context.fillRect(0, 0, WIDTH_PX, HEIGHT_PX);
      context.fillStyle = "rgb(255 255 255 / 0.5)";
      for (let y = 0; y < HEIGHT_PX; y += 20) context.fillRect(WIDTH_PX / 2 - 1, y, 2, 10);
      context.fillStyle = "#fff";
      context.fillRect(16, you, PADDLE_WIDTH_PX, PADDLE_HEIGHT_PX);
      context.fillRect(WIDTH_PX - 16 - PADDLE_WIDTH_PX, cpu, PADDLE_WIDTH_PX, PADDLE_HEIGHT_PX);
      context.fillStyle = "#ffd166";
      context.fillRect(ball.x, ball.y, BALL_PX, BALL_PX);
      if (score.you < WIN_SCORE && score.cpu < WIN_SCORE) frame = requestAnimationFrame(step);
    };
    const onDown = (event: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "w", "s"].includes(event.key)) {
        event.preventDefault();
        event.stopPropagation();
        pressed.add(event.key);
      }
    };
    const onUp = (event: KeyboardEvent) => pressed.delete(event.key);
    window.addEventListener("keydown", onDown, true);
    window.addEventListener("keyup", onUp, true);
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onDown, true);
      window.removeEventListener("keyup", onUp, true);
    };
  }, [canvas]);
};

// Snake on the arcade (arrows or WASD).
const useSnake = (canvas: HTMLCanvasElement | null, onScore: (you: number, cpu: number) => void) => {
  useEffect(() => {
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const columns = WIDTH_PX / SNAKE_CELL_PX;
    const rows = HEIGHT_PX / SNAKE_CELL_PX;
    let snake = [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }];
    let direction = { x: 1, y: 0 };
    let queued = direction;
    const placeFood = () => ({ x: Math.floor(Math.random() * columns), y: Math.floor(Math.random() * rows) });
    let food = placeFood();
    let isOver = false;
    const turns: Record<string, { x: number; y: number }> = { ArrowUp: { x: 0, y: -1 }, w: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 }, s: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 }, a: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, d: { x: 1, y: 0 } };
    const onDown = (event: KeyboardEvent) => {
      const turn = turns[event.key];
      if (!turn) return;
      event.preventDefault();
      event.stopPropagation();
      if (turn.x !== -direction.x || turn.y !== -direction.y) queued = turn;
    };
    const draw = () => {
      context.fillStyle = "#14161f";
      context.fillRect(0, 0, WIDTH_PX, HEIGHT_PX);
      context.fillStyle = "#e5484d";
      context.fillRect(food.x * SNAKE_CELL_PX + 3, food.y * SNAKE_CELL_PX + 3, SNAKE_CELL_PX - 6, SNAKE_CELL_PX - 6);
      context.fillStyle = "#7ee787";
      for (const part of snake) context.fillRect(part.x * SNAKE_CELL_PX + 1, part.y * SNAKE_CELL_PX + 1, SNAKE_CELL_PX - 2, SNAKE_CELL_PX - 2);
    };
    const timer = window.setInterval(() => {
      if (isOver) return;
      direction = queued;
      const head = { x: (snake[0]?.x ?? 0) + direction.x, y: (snake[0]?.y ?? 0) + direction.y };
      if (head.x < 0 || head.y < 0 || head.x >= columns || head.y >= rows || snake.some((part) => part.x === head.x && part.y === head.y)) {
        isOver = true;
        onScore(snake.length - 3, -1);
        return;
      }
      snake = [head, ...snake];
      if (head.x === food.x && head.y === food.y) {
        food = placeFood();
        onScore(snake.length - 3, 0);
      } else snake.pop();
      draw();
    }, SNAKE_STEP_MS);
    window.addEventListener("keydown", onDown, true);
    draw();
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("keydown", onDown, true);
    };
  }, [canvas]);
};

// A quick game on the ping-pong table or an arcade: the office's break room.
export const TeamOfficeGame = ({ game, onClose }: { game: OfficeGame; onClose: () => void }) => {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState({ you: 0, cpu: 0 });
  const [round, setRound] = useState(0);
  const onScore = (you: number, cpu: number) => setScore({ you, cpu });
  usePong(game === "pong" ? canvas : null, onScore);
  useSnake(game === "snake" ? canvas : null, onScore);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopImmediatePropagation();
      closeRef.current();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, []);
  const isOver = game === "pong" ? score.you >= WIN_SCORE || score.cpu >= WIN_SCORE : score.cpu < 0;
  const result = game === "pong" ? (score.you >= WIN_SCORE ? "¡Ganaste!" : score.cpu >= WIN_SCORE ? "Ganó la oficina" : null) : score.cpu < 0 ? `Fin: ${score.you} puntos` : null;
  return (
    <div className="tog-backdrop" role="presentation">
      <section className="tog" role="dialog" aria-modal="true" aria-label={game === "pong" ? "Ping-pong" : "Snake"}>
        <header>
          <b>{game === "pong" ? "Ping-pong" : "Snake"}</b>
          <span className="tog-score">{game === "pong" ? `Tú ${score.you} · ${score.cpu} Oficina` : `Puntos: ${score.you}`}</span>
          <button type="button" className="toa-icon" aria-label="Cerrar el juego" onClick={onClose}>
            <svg fill="none" viewBox="0 0 14 14" aria-hidden="true">
              {CLOSE_X_PATHS}
            </svg>
          </button>
        </header>
        <canvas key={round} ref={setCanvas} width={WIDTH_PX} height={HEIGHT_PX} />
        <footer>
          <span>{game === "pong" ? "W/S o ↑/↓ mueven tu paleta. Gana el primero en llegar a 5." : "Flechas o WASD. Come los cuadros rojos sin chocar."} Esc para salir.</span>
          {isOver ? (
            <span className="tog-result">
              {result}
              <button
                type="button"
                className="toa-primary"
                onClick={() => {
                  setScore({ you: 0, cpu: 0 });
                  setRound((current) => current + 1);
                }}
              >
                Otra vez
              </button>
            </span>
          ) : null}
        </footer>
      </section>
    </div>
  );
};
