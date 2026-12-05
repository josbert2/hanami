import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { apiRequest } from "@/api/client";
import { syncStatusQuery } from "@/api/queries";
import type { SyncStatus } from "@/api/types";
import { Mochi } from "@/components/mochi/mochi";
import { Collapsible, CollapsibleContent, CollapsibleIndicator, CollapsibleTrigger } from "@/components/motion/collapsible";
import { DEFAULT_SYNC_URL, LOGIN_LEAVE_MS, LOGIN_MOOD_RESET_MS, LOGIN_POKE_RESET_MS } from "@/constants";
import { ArrowDownIcon, GlobalIcon, LockIcon, MailIcon, MonitorIcon } from "./login-icons";
import "@/styles/login-backdrop.css";
import { LoginBackdrop } from "./login-backdrop";
import { DotMatrix } from "@/components/ui/dot-matrix/dot-matrix";
import type { DotMatrixLook } from "@/components/ui/dot-matrix/dot-matrix-preset";
import { useMochiVoice } from "./use-mochi-voice";

const POKE_LINES = ["¡Eso hace cosquillas!", "¡Hola!", "Escribe tu contraseña y entramos"];
const PASSWORD_GAZE = { x: -0.9, y: -0.8 };
// El "Pulse" de dotsengine.dev (el look que pasó Jos): dos anillos que salen del centro. En tinta oscura para que se
// lea sobre el botón lima; el original es cian (#2BD4E0).
const LOADING_LOOK: DotMatrixLook = { pattern: "pulse", lattice: "rounded", dot: "round", glow: 0.6, floor: 1, speed: 1, colors: ["#111111"], morph: "wave" };

interface LoginBody {
  url: string;
  email: string;
  password: string;
  deviceName: string;
}

export const LoginGate = ({ status }: { status: SyncStatus | undefined }) => {
  const queryClient = useQueryClient();
  const isReturning = Boolean(status?.email);
  const { say, hide } = useMochiVoice(isReturning ? "¡Hola de nuevo!" : "¡Hola! Soy Mochi");
  const [mood, setMood] = useState("idle");
  const [gaze, setGaze] = useState<{ x: number; y: number } | null>(null);
  const [isPeekingAway, setIsPeekingAway] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [error, setError] = useState("");
  const mochiStageRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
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
    <div className={isLeaving ? "login-gate is-minimal is-leaving" : "login-gate is-minimal"} role="dialog" aria-modal="true" aria-labelledby="login-gate-title" onPointerMove={followPointer}>
      <LoginBackdrop quietRef={stageRef} />
      <div className="login-stage" ref={stageRef}>
        <div className="login-mochi" aria-hidden="true" ref={mochiStageRef}>
          <Mochi sizePx={88} resolutionPx={320} state={mood} lookX={gaze?.x ?? null} lookY={gaze?.y ?? null} onClick={poke} />
        </div>
        <form className={isShaking ? "login-card is-shaking" : "login-card"} noValidate onSubmit={submit} onAnimationEnd={(event) => event.animationName === "login-shake" && setIsShaking(false)}>
          <div className="login-head">
            <h1 id="login-gate-title">Lens Workspaces</h1>
          </div>
          <label className="login-field">
            <span>Correo</span>
            <div className="login-input">
              <span className="login-input-icon" aria-hidden="true"><MailIcon /></span>
              <input ref={emailRef} name="email" type="email" placeholder="Correo" autoComplete="username" required defaultValue={status?.email ?? ""} onFocus={() => {
                setMood("searching");
                say("¿Con qué correo entras?");
              }} onBlur={() => setMood((current) => (current === "searching" ? "idle" : current))} />
            </div>
          </label>
          <label className="login-field">
            <span>Contraseña</span>
            <div className="login-input">
              <span className="login-input-icon" aria-hidden="true"><LockIcon /></span>
              <input
              ref={passwordRef}
              name="password"
              type="password"
              placeholder="Contraseña"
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
            </div>
          </label>
          <Collapsible className="login-more" contentClassName="flex flex-col items-center">
            <CollapsibleTrigger className="mx-auto min-h-0 w-auto justify-center gap-1 rounded-none border-0 bg-transparent px-2 py-1 font-normal text-[13px] text-[var(--dim)] hover:bg-transparent hover:text-[var(--ink-2)]">
              Opciones
              <CollapsibleIndicator className="ml-0 text-current">
                <span className="login-more-arrow"><ArrowDownIcon /></span>
              </CollapsibleIndicator>
            </CollapsibleTrigger>
            <CollapsibleContent className="w-full" contentClassName="flex flex-col gap-3 pt-3">
              <label className="login-field">
                <span>Servidor</span>
                <div className="login-input">
                  <span className="login-input-icon" aria-hidden="true"><GlobalIcon /></span>
                  <input name="url" autoComplete="url" defaultValue={status?.url || DEFAULT_SYNC_URL} />
                </div>
              </label>
              <label className="login-field">
                <span>Nombre de esta PC</span>
                <div className="login-input">
                  <span className="login-input-icon" aria-hidden="true"><MonitorIcon /></span>
                  <input name="device" maxLength={80} defaultValue={status?.deviceName ?? ""} />
                </div>
              </label>
            </CollapsibleContent>
          </Collapsible>
          <p className="login-error" role="alert">
            {error}
          </p>
          <button type="submit" className={login.isPending ? "primary login-submit is-busy" : "primary login-submit"} disabled={login.isPending}>
            <span className="login-shine" aria-hidden="true" />
            {login.isPending ? <DotMatrix className="login-dots" look={LOADING_LOOK} size={22} aria-label="Entrando" /> : <span>Entrar</span>}
          </button>
        </form>
      </div>
    </div>,
    document.body,
  );
};
