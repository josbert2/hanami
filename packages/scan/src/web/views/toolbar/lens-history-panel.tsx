import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { createPortal } from "preact/compat";
import { Icon } from "~web/components/icon";
import { OUTPUT_PREVIEW_Z_INDEX, REACT_SCAN_ROOT_ID } from "~web/constants";
import { createAnnotation } from "~web/utils/agentation-server";
import { cn } from "~web/utils/helpers";
import {
  copyWithoutHistory,
  deleteLensHistoryItem,
  fetchLensHistory,
  type LensHistoryItem,
  type LensHistoryKind,
  signalIsLensHistoryOpen,
  signalLensHistoryVersion,
} from "~web/utils/lens-history";
import { readSavedDestination } from "./agentation-send-bar";

// Clipboard with a preview (docs/mockups manual-20261120-historial, variante 3): the list on the left, the whole
// content on the right, to copy it again or send it to a session.
const FILTERS: Array<{ value: LensHistoryKind | "todo"; label: string }> = [
  { value: "todo", label: "Todo" },
  { value: "copiado", label: "Copiado" },
  { value: "creado", label: "Creado" },
  { value: "enviado", label: "Enviado" },
];

const KIND_LABELS: Record<LensHistoryKind, string> = { copiado: "Copiado", creado: "Creado", enviado: "Enviado" };
const COPIED_FEEDBACK_MS = 1500;

const formatTime = (at: number) => {
  const date = new Date(at);
  const isToday = date.toDateString() === new Date().toDateString();
  const time = date.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
  return isToday ? time : `${date.toLocaleDateString("es", { day: "numeric", month: "short" })} · ${time}`;
};

const ItemIcon = ({ item }: { item: LensHistoryItem }) => {
  if (item.previewUrl)
    return <img src={item.previewUrl} alt="" className="w-[34px] h-[34px] shrink-0 rounded-[11px] object-cover object-top bg-[#e9e9e7]" />;
  const name =
    item.kind === "enviado"
      ? "icon-send-2"
      : item.meta?.startsWith("Grabación")
        ? "icon-record"
        : item.kind === "creado"
          ? "icon-magic-star"
          : "icon-copy-2";
  return (
    <span className="flex items-center justify-center w-[34px] h-[34px] shrink-0 rounded-[11px] bg-[#1c1c1c] text-[#f5f5f4]/75">
      <Icon name={name} size={16} />
    </span>
  );
};

const close = () => {
  signalIsLensHistoryOpen.value = false;
};

const LensHistoryDialog = () => {
  const items = useSignal<Array<LensHistoryItem> | null>(null);
  const error = useSignal("");
  const filter = useSignal<LensHistoryKind | "todo">("todo");
  const query = useSignal("");
  const selectedId = useSignal<string | null>(null);
  const notice = useSignal("");

  useEffect(() => {
    fetchLensHistory().then(
      (loaded) => {
        items.value = loaded;
        error.value = "";
      },
      (loadError: unknown) => {
        error.value = loadError instanceof Error ? loadError.message : "No se pudo leer el historial";
      },
    );
  }, [signalLensHistoryVersion.value]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      close();
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  const needle = query.value.trim().toLowerCase();
  const visible = (items.value ?? []).filter(
    (item) =>
      (filter.value === "todo" || item.kind === filter.value) &&
      (!needle || `${item.title} ${item.text ?? ""} ${item.meta ?? ""}`.toLowerCase().includes(needle)),
  );
  const selected = visible.find((item) => item.id === selectedId.value) ?? visible[0] ?? null;

  const flash = (text: string) => {
    notice.value = text;
    setTimeout(() => {
      if (notice.value === text) notice.value = "";
    }, COPIED_FEEDBACK_MS);
  };

  const copyAgain = async (item: LensHistoryItem) => {
    try {
      if (item.text) {
        await copyWithoutHistory(() => navigator.clipboard.writeText(item.text ?? ""));
      } else if (item.previewUrl) {
        const image = await (await fetch(item.previewUrl)).blob();
        await copyWithoutHistory(() => navigator.clipboard.write([new ClipboardItem({ [image.type]: image })]));
      }
      flash("Copiado");
    } catch {
      flash("No se pudo copiar");
    }
  };

  const sendToSession = async (item: LensHistoryItem) => {
    try {
      await createAnnotation({
        comment: item.text ?? item.title,
        element: "Historial de Lens",
        elementPath: window.location.pathname,
        attributes: {
          destino: readSavedDestination(),
          enviadoEn: new Date().toISOString(),
          ...(item.previewUrl && { captura: item.previewUrl }),
        },
      });
      flash("Enviado");
    } catch {
      flash("No se pudo enviar");
    }
  };

  const canCopy = Boolean(selected?.text || selected?.previewUrl);

  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-6 bg-black/40"
      style={{ zIndex: OUTPUT_PREVIEW_Z_INDEX, fontFamily: "Inter, system-ui, sans-serif" }}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-label="Historial de Lens"
        className="flex w-full max-w-[720px] h-[min(520px,calc(100dvh-48px))] rounded-3xl bg-[#121212] text-[#f5f5f4] overflow-hidden shadow-2xl"
        style={{ border: "1px solid rgba(255,255,255,0.08)" }}
      >
        <div className="flex flex-col w-[316px] shrink-0 p-3.5 min-h-0" style={{ borderRight: "1px solid rgba(255,255,255,0.08)" }}>
          <label className="flex items-center gap-2 h-[34px] px-3 rounded-full bg-[#1c1c1c] text-[#f5f5f4]/35">
            <Icon name="icon-search" size={15} />
            <input
              value={query.value}
              onInput={(event) => {
                query.value = event.currentTarget.value;
              }}
              placeholder="Buscar"
              aria-label="Buscar en el historial"
              className="flex-1 min-w-0 bg-transparent text-[12.5px] text-[#f5f5f4] placeholder:text-[#f5f5f4]/35 outline-none"
            />
          </label>
          <div className="flex gap-1.5 mt-2.5 mb-2">
            {FILTERS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  filter.value = option.value;
                }}
                className={cn(
                  "h-7 px-2.5 rounded-full text-[12px]",
                  filter.value === option.value
                    ? "bg-[#f5f5f4] text-[#121212] font-medium"
                    : "bg-[#1c1c1c] text-[#f5f5f4]/55 hover:text-[#f5f5f4]",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-0.5 min-h-0 overflow-y-auto -mx-1 px-1">
            {error.value ? (
              <p className="m-0 p-2 text-[12px] text-[#f5f5f4]/55">{error.value}. ¿Está corriendo el servidor de Lens?</p>
            ) : items.value === null ? (
              <p className="m-0 p-2 text-[12px] text-[#f5f5f4]/35">Cargando…</p>
            ) : visible.length === 0 ? (
              <p className="m-0 p-2 text-[12px] leading-relaxed text-[#f5f5f4]/55">
                {needle || filter.value !== "todo"
                  ? "Nada con ese filtro."
                  : "Todavía nada en este proyecto. Lo que copies, captures, grabes o mandes a una sesión desde Lens queda acá."}
              </p>
            ) : (
              visible.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    selectedId.value = item.id;
                  }}
                  className={cn(
                    "flex items-center gap-2.5 p-2 rounded-[14px] text-left",
                    selected?.id === item.id ? "bg-[#262626]" : "hover:bg-[#1c1c1c]",
                  )}
                >
                  <ItemIcon item={item} />
                  <span className="flex-1 min-w-0">
                    <span className="block truncate text-[12.5px] font-medium">{item.title}</span>
                    <span className="block truncate text-[11.5px] text-[#f5f5f4]/55">
                      {KIND_LABELS[item.kind]} · {formatTime(item.at)}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="flex flex-col flex-1 min-w-0 p-4">
          <div className="flex items-center gap-2">
            <h2 className="flex-1 min-w-0 m-0 truncate text-[14px] font-semibold">{selected?.title ?? "Historial"}</h2>
            {selected && <span className="text-[11.5px] text-[#f5f5f4]/35 tabular-nums">{formatTime(selected.at)}</span>}
            <button
              type="button"
              aria-label="Cerrar"
              onClick={close}
              className="flex items-center justify-center w-7 h-7 rounded-full text-[#f5f5f4]/55 hover:text-[#f5f5f4] hover:bg-[#1c1c1c]"
            >
              <Icon name="icon-close-circle" size={16} />
            </button>
          </div>
          {selected ? (
            <>
              <div className="flex flex-wrap gap-1.5 mt-2">
                <span className="h-[22px] px-2 rounded-full bg-[#1c1c1c] text-[11.5px] leading-[22px] text-[#f5f5f4]/55">
                  {window.location.host}
                </span>
                <span className="h-[22px] px-2 rounded-full bg-[#1c1c1c] text-[11.5px] leading-[22px] text-[#f5f5f4]/55">
                  {KIND_LABELS[selected.kind]}
                </span>
                {selected.meta && (
                  <span className="h-[22px] px-2 rounded-full bg-[#1c1c1c] text-[11.5px] leading-[22px] text-[#f5f5f4]/55">
                    {selected.meta}
                  </span>
                )}
              </div>
              <div className="flex-1 min-h-0 my-3 rounded-2xl bg-[#1c1c1c] overflow-auto">
                {selected.previewUrl ? (
                  <img src={selected.previewUrl} alt={selected.title} className="block w-full h-auto" />
                ) : selected.text ? (
                  <pre className="m-0 p-3.5 whitespace-pre-wrap break-words font-mono text-[11.5px] leading-[1.65] text-[#f5f5f4]/75">
                    {selected.text}
                  </pre>
                ) : (
                  <p className="m-0 p-3.5 text-[12px] text-[#f5f5f4]/55">
                    {selected.link ? "Se guardó como archivo. Ábrelo para verlo." : "No hay contenido guardado para mostrar."}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="flex-1 flex items-center justify-center gap-1.5 h-9 rounded-full bg-[#1c1c1c] text-[13px] font-medium hover:bg-[#262626]"
                  onClick={() => void sendToSession(selected)}
                >
                  <Icon name="icon-send-2" size={15} />
                  Enviar a sesión
                </button>
                {canCopy ? (
                  <button
                    type="button"
                    className="flex-1 flex items-center justify-center gap-1.5 h-9 rounded-full bg-[#d4f36b] text-[#1a1f05] text-[13px] font-semibold hover:bg-[#ddf683]"
                    onClick={() => void copyAgain(selected)}
                  >
                    <Icon name="icon-copy-2" size={15} />
                    {notice.value || "Copiar de nuevo"}
                  </button>
                ) : selected.link ? (
                  <a
                    href={selected.link}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 flex items-center justify-center gap-1.5 h-9 rounded-full bg-[#d4f36b] text-[#1a1f05] text-[13px] font-semibold hover:bg-[#ddf683] no-underline"
                  >
                    <Icon name="icon-diagonal-up-right" size={14} />
                    Abrir
                  </a>
                ) : null}
                <button
                  type="button"
                  aria-label="Quitar del historial"
                  className="flex items-center justify-center w-9 h-9 shrink-0 rounded-full text-[#f5f5f4]/55 hover:text-[#f5f5f4] hover:bg-[#1c1c1c]"
                  onClick={() => void deleteLensHistoryItem(selected.id)}
                >
                  <Icon name="icon-trash-2" size={15} />
                </button>
              </div>
              {notice.value && !canCopy && (
                <p role="status" className="m-0 mt-2 text-[12px] text-[#f5f5f4]/55">
                  {notice.value}
                </p>
              )}
            </>
          ) : (
            <p className="m-0 mt-3 text-[12px] text-[#f5f5f4]/55">Elige algo de la lista para verlo completo.</p>
          )}
        </div>
      </div>
    </div>
  );
};

export const LensHistoryModal = () => {
  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  if (!shadowRoot || !signalIsLensHistoryOpen.value) return null;
  return createPortal(<LensHistoryDialog />, shadowRoot);
};

export const LensHistoryButton = (props: { isCompact?: boolean }) => (
  <div className="h-full flex items-center justify-center">
    <button
      type="button"
      id={props.isCompact ? undefined : "react-scan-lens-history"}
      title="Historial: lo copiado, creado y enviado desde Lens"
      aria-label="Historial"
      onClick={() => {
        signalIsLensHistoryOpen.value = !signalIsLensHistoryOpen.value;
      }}
      className={
        props.isCompact
          ? "flex items-center justify-center w-7 h-7 rounded-full hover:bg-white/10"
          : "button flex items-center justify-center h-full pl-2.5 pr-2.5"
      }
      style={{ color: signalIsLensHistoryOpen.value ? "#d4f36b" : props.isCompact ? undefined : "#999" }}
    >
      <Icon name="icon-clock" size={16} />
    </button>
  </div>
);
