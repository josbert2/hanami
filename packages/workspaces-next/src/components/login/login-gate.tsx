import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { apiRequest } from "@/api/client";
import { syncStatusQuery } from "@/api/queries";
import type { SyncStatus } from "@/api/types";
import { Mochi } from "@/components/mochi/mochi";
import { DEFAULT_SYNC_URL, LOGIN_LEAVE_MS, LOGIN_MOOD_RESET_MS, LOGIN_POKE_RESET_MS } from "@/constants";
import { useMochiVoice } from "./use-mochi-voice";

const POKE_LINES = ["¡Eso hace cosquillas!", "¡Hola!", "Escribe tu contraseña y entramos"];
const PASSWORD_GAZE = { x: -0.9, y: -0.8 };

interface LoginBody {
  url: string;
  email: string;
  password: string;
  deviceName: string;
}

export const LoginGate = ({ status }: { status: SyncStatus | undefined }) => {
  const queryClient = useQueryClient();
  const isReturning = Boolean(status?.email);
  const { voice, say, hide } = useMochiVoice(isReturning ? "¡Hola de nuevo!" : "¡Hola! Soy Mochi");
  const [mood, setMood] = useState("idle");
  const [gaze, setGaze] = useState<{ x: number; y: number } | null>(null);
  const [isPeekingAway, setIsPeekingAway] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [error, setError] = useState("");
  const mochiStageRef = useRef<HTMLDivElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.body.classList.add("is-locked");
    (isReturning ? passwordRef : emailRef).current?.focus();
    return () => document.body.classList.remove("is-locked");
  }, [isReturning]);

  const resetMoodLater = (from: string, delayMs: number) => window.setTimeout(() => setMood((current) => (current === from ? "idle" : current)), delayMs);
  const shake = () => {
    setIsShaking(false);
    requestAnimationFrame(() => setIsShaking(true));
  };

  const login = useMutation({
    mutationFn: (body: LoginBody) => apiRequest<SyncStatus>("/sync/login", { method: "POST", body }),
    onMutate: () => {
      setError("");
      setMood("thinking");
      say("Revisando…", { stay: true });
    },
    onSuccess: (nextStatus) => {
      setMood("finished");
      say("¡Listo! Vamos", { stay: true });
      setIsLeaving(true);
      window.setTimeout(() => queryClient.setQueryData(syncStatusQuery.queryKey, nextStatus), LOGIN_LEAVE_MS);
    },
    onError: (loginError) => {
      setError(loginError.message);
      setMood("error");
      say("Mmm, esa no es");
      resetMoodLater("error", LOGIN_MOOD_RESET_MS);
      shake();
      passwordRef.current?.select();
    },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body: LoginBody = { url: String(form.get("url") ?? ""), email: String(form.get("email") ?? "").trim(), password: String(form.get("password") ?? ""), deviceName: String(form.get("device") ?? "") };
    if (!body.email || !body.password) {
      setError("Escribe tu correo y tu contraseña.");
      setMood("question");
      say("Falta algo…");
      return shake();
    }
    login.mutate(body);
  };

  const followPointer = (event: PointerEvent<HTMLDivElement>) => {
    const box = mochiStageRef.current?.getBoundingClientRect();
    if (isPeekingAway || !box) return;
    setGaze({ x: (event.clientX - (box.left + box.width / 2)) / (window.innerWidth / 2), y: (event.clientY - (box.top + box.height / 2)) / (window.innerHeight / 2) });
  };

  const poke = () => {
    setMood("finished");
    say(POKE_LINES[Math.floor(Math.random() * POKE_LINES.length)] ?? "¡Hola!");
    resetMoodLater("finished", LOGIN_POKE_RESET_MS);
  };

  // A direct child of <body>: the legacy CSS hides every other child while the app is locked.
  return createPortal(
    <div className={isLeaving ? "login-gate is-leaving" : "login-gate"} role="dialog" aria-modal="true" aria-labelledby="login-gate-title" onPointerMove={followPointer}>
      <div className="login-aurora" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div className="login-stage">
        <div className="login-mochi" aria-hidden="true" ref={mochiStageRef}>
          <p className={`login-bubble${voice.isPopping ? " is-pop" : ""}${voice.isVisible ? "" : " is-out"}`}>{voice.line}</p>
          <Mochi sizePx={150} resolutionPx={320} state={mood} lookX={gaze?.x ?? null} lookY={gaze?.y ?? null} onClick={poke} />
          <span className="login-shadow" />
        </div>
        <form className={isShaking ? "login-card is-shaking" : "login-card"} noValidate onSubmit={submit} onAnimationEnd={(event) => event.animationName === "login-shake" && setIsShaking(false)}>
          <div className="login-head">
            <h1 id="login-gate-title">Lens Workspaces</h1>
            <p>{isReturning ? "Entra para seguir donde quedaste." : "Inicia sesión con tu cuenta para entrar."}</p>
          </div>
          <label className="login-field">
            <span>Correo</span>
            <input ref={emailRef} name="email" type="email" autoComplete="username" required defaultValue={status?.email ?? ""} onFocus={() => {
                setMood("searching");
                say("¿Con qué correo entras?");
              }} onBlur={() => setMood((current) => (current === "searching" ? "idle" : current))} />
          </label>
          <label className="login-field">
            <span>Contraseña</span>
            <input
              ref={passwordRef}
              name="password"
              type="password"
              autoComplete="current-password"
              required
              onFocus={() => {
                setIsPeekingAway(true);
                setGaze(PASSWORD_GAZE);
                say("No miro, lo prometo", { stay: true });
              }}
              onBlur={() => {
                setIsPeekingAway(false);
                setGaze({ x: 0, y: 0 });
                hide();
              }}
            />
          </label>
          <details className="login-more">
            <summary>Opciones</summary>
            <label className="login-field">
              <span>Servidor</span>
              <input name="url" autoComplete="url" defaultValue={status?.url || DEFAULT_SYNC_URL} />
            </label>
            <label className="login-field">
              <span>Nombre de esta PC</span>
              <input name="device" maxLength={80} defaultValue={status?.deviceName ?? ""} />
            </label>
          </details>
          <p className="login-error" role="alert">
            {error}
          </p>
          <button type="submit" className={login.isPending ? "primary login-submit is-busy" : "primary login-submit"} disabled={login.isPending}>
            <span>Entrar</span>
          </button>
          <p className="login-hint">La sesión queda abierta en esta PC hasta que la cierres.</p>
        </form>
      </div>
    </div>,
    document.body,
  );
};
