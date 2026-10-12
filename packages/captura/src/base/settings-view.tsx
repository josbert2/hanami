import { Check, Download, Trash2 } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { api } from "@/api";
import { SegmentedControl } from "@/components/segmented-control";
import { APP_VERSION, HISTORY_RETENTION_OPTIONS, QUICK_DISMISS_OPTIONS } from "@/constants";
import { useSettings } from "@/hooks/use-settings";
import { useTauriEvent } from "@/hooks/use-tauri-event";
import type { AccountStatus, IntelligenceStatus, Settings, SettingsTab } from "@/types";
import { cn } from "@/utils/cn";
import { formatBytes } from "@/utils/format-bytes";

const TABS: Array<{ id: SettingsTab; label: string }> = [
  { id: "general", label: "General" },
  { id: "captures", label: "Capturas" },
  { id: "intelligence", label: "Inteligencia" },
  { id: "tray", label: "Bandeja" },
  { id: "shortcuts", label: "Atajos" },
  { id: "account", label: "Cuenta" },
  { id: "about", label: "Acerca de" },
];

const SHORTCUT_GROUPS = [
  {
    title: "General",
    rows: [
      ["Nueva captura", "Ctrl+Shift+5"],
      ["Abrir la bandeja de capturas", "Ctrl+Alt+V"],
      ["Editar la última captura", "Ctrl+Alt+O"],
      ["Capturar texto", "Ctrl+Shift+2"],
      ["Abrir Base", "Ctrl+Alt+D"],
    ],
  },
  {
    title: "Capturas",
    rows: [
      ["Capturar área", "Ctrl+Shift+4"],
      ["Capturar pantalla", "Ctrl+Shift+3"],
      ["Capturar ventana", "Ctrl+Shift+6"],
    ],
  },
  {
    title: "Grabaciones",
    rows: [
      ["Detener la grabación", "Ctrl+Alt+Enter"],
      ["Reiniciar la grabación", "Ctrl+Alt+Retroceso"],
      ["Pausar o reanudar", "Ctrl+Alt+P"],
    ],
  },
];

const Row = ({ label, detail, children }: { label: string; detail?: string; children: ReactNode }) => (
  <div className="flex items-center justify-between gap-6 border-b border-[var(--border-default)] py-3 last:border-b-0">
    <div className="min-w-0">
      <p className="text-body">{label}</p>
      {detail && <p className="text-callout text-[var(--text-subtext)]">{detail}</p>}
    </div>
    <div className="shrink-0">{children}</div>
  </div>
);

const Switch = ({ isOn, onChange }: { isOn: boolean; onChange: (isOn: boolean) => void }) => (
  <button type="button" role="switch" aria-checked={isOn} onClick={() => onChange(!isOn)} className={cn("relative h-5 w-9 rounded-full transition-colors", isOn ? "bg-primary" : "bg-zinc-300 dark:bg-zinc-600")}>
    <span className={cn("absolute top-0.5 size-4 rounded-full bg-white shadow transition-transform", isOn ? "translate-x-[18px]" : "translate-x-0.5")} />
  </button>
);

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mb-6">
    <h3 className="mb-1 text-headline font-medium">{title}</h3>
    <div className="rounded-xlarge border border-[var(--border-default)] bg-[var(--surface-menu)] px-4">{children}</div>
  </section>
);

const SelectField = ({ value, options, onChange }: { value: string; options: Array<{ id: string; label: string }>; onChange: (value: string) => void }) => (
  <select value={value} onChange={(event) => onChange(event.target.value)} className="h-8 rounded-medium bg-[var(--surface-stack)] px-2 text-body outline-none">
    {options.map((option) => (
      <option key={option.id} value={option.id}>
        {option.label}
      </option>
    ))}
  </select>
);

const IntelligenceSettings = ({ settings, updateSettings }: { settings: Settings; updateSettings: (changes: Partial<Settings>) => void }) => {
  const [status, setStatus] = useState<IntelligenceStatus | null>(null);
  const refresh = () => void api.intelligenceStatus().then(setStatus);
  useEffect(refresh, []);
  useTauriEvent<IntelligenceStatus["download"] | null>("intelligence-progress", (download) =>
    download ? setStatus((current) => current && { ...current, download }) : refresh(),
  );
  if (!status) return null;
  const hasModel = status.models.some((model) => model.isDownloaded && model.id === settings.aiModel);

  return (
    <>
      <Group title="Inteligencia">
        <Row
          label="Títulos, resúmenes y etiquetas automáticos"
          detail="Un modelo de visión lee cada captura y escribe su título, un resumen y etiquetas para buscarla en Base. Todo corre en tu equipo: nada sale de él."
        >
          <Switch isOn={settings.aiEnabled && hasModel} onChange={(isOn) => updateSettings({ aiEnabled: isOn })} />
        </Row>
      </Group>
      <Group title="Modelo">
        {status.models.map((model) => {
          const isDownloading = status.download?.modelId === model.id;
          const progress = isDownloading && status.download ? status.download.downloadedBytes / Math.max(status.download.totalBytes, 1) : 0;
          return (
            <div key={model.id} className="flex items-center gap-4 border-b border-[var(--border-default)] py-3 last:border-b-0">
              <button
                type="button"
                disabled={!model.isDownloaded}
                onClick={() => updateSettings({ aiModel: model.id, aiEnabled: true })}
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-full border [&>svg]:size-3",
                  settings.aiModel === model.id && model.isDownloaded ? "border-sky-500 bg-sky-500 text-white" : "border-[var(--border-default)]",
                )}
              >
                {settings.aiModel === model.id && model.isDownloaded && <Check />}
              </button>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-body font-medium">
                  {model.name}
                  {model.isRecommended && <span className="rounded-full bg-sky-500/12 px-2 py-0.5 text-caption text-sky-600 dark:text-sky-400">Recomendado para tu equipo</span>}
                </p>
                <p className="text-callout text-[var(--text-subtext)]">
                  {model.description} · {formatBytes(model.sizeBytes)}
                </p>
                {isDownloading && (
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface-stack)]">
                    <div className="h-full rounded-full bg-sky-500 transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
                  </div>
                )}
              </div>
              {isDownloading ? (
                <button type="button" onClick={() => void api.cancelModelDownload()} className="h-8 rounded-medium px-3 text-callout hover:bg-[var(--surface-stack)]">
                  Cancelar · {Math.round(progress * 100)}%
                </button>
              ) : model.isDownloaded ? (
                <button type="button" title="Borrar el modelo" onClick={() => void api.deleteModel(model.id)} className="grid size-8 place-items-center rounded-medium text-[var(--text-subtext)] hover:bg-[var(--surface-stack)] hover:text-red-500 [&>svg]:size-4">
                  <Trash2 />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={Boolean(status.download)}
                  onClick={() => void api.downloadModel(model.id).then(refresh)}
                  className="flex h-8 items-center gap-1.5 rounded-medium bg-[var(--button-secondary)] px-3 text-callout font-medium hover:bg-[var(--button-secondary-hover)] disabled:opacity-40 [&>svg]:size-4"
                >
                  <Download /> Descargar
                </button>
              )}
            </div>
          );
        })}
      </Group>
      <p className="text-callout text-[var(--text-subtext)]">Tu equipo tiene {status.memoryGb} GB de memoria. Los modelos se descargan de Hugging Face y corren con llama.cpp.</p>
    </>
  );
};

const inputClass = "h-9 w-full rounded-medium border border-[var(--border-default)] bg-[var(--surface-menu)] px-3 text-body outline-none focus:border-sky-500";

const AccountSettings = () => {
  const [status, setStatus] = useState<AccountStatus | null>(null);
  const [server, setServer] = useState("");
  const [allowsSignup, setAllowsSignup] = useState(false);
  const [isSigningUp, setIsSigningUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const refresh = () =>
    void api.accountStatus().then((nextStatus) => {
      setStatus(nextStatus);
      setServer(nextStatus.server);
      void api.serverConfig(nextStatus.server).then(
        (config) => setAllowsSignup(config.allowsSignup),
        () => setAllowsSignup(false),
      );
    });
  useEffect(refresh, []);
  useTauriEvent("account", refresh);

  const submit = (action: () => Promise<unknown>, doneMessage?: string) => {
    setIsBusy(true);
    setError(null);
    setMessage(null);
    action()
      .then(() => {
        setPassword("");
        setNewPassword("");
        if (doneMessage) setMessage(doneMessage);
        refresh();
      }, (failure: unknown) => setError(String(failure)))
      .finally(() => setIsBusy(false));
  };

  if (!status) return null;
  if (status.email) {
    return (
      <>
        <Group title="Cuenta">
          <Row label={status.name || status.email} detail={status.name ? status.email : undefined}>
            <button type="button" onClick={() => submit(() => api.logout())} className="h-8 rounded-medium bg-[var(--button-secondary)] px-3 text-callout font-medium hover:bg-[var(--button-secondary-hover)]">
              Cerrar sesión
            </button>
          </Row>
          <Row label="Servidor" detail={status.server}>
            <span />
          </Row>
        </Group>
        <Group title="Cambiar la contraseña">
          <div className="flex flex-col gap-2 py-3">
            <input type="password" placeholder="Contraseña actual" value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} />
            <input type="password" placeholder="Contraseña nueva (10 caracteres o más)" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className={inputClass} />
            <button
              type="button"
              disabled={isBusy || !password || !newPassword}
              onClick={() => submit(() => api.changePassword(password, newPassword), "Contraseña cambiada")}
              className="h-9 self-start rounded-medium bg-primary px-4 text-body font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
            >
              Cambiar
            </button>
          </div>
        </Group>
        {error && <p className="text-callout text-red-500">{error}</p>}
        {message && <p className="text-callout text-[var(--text-subtext)]">{message}</p>}
      </>
    );
  }
  return (
    <Group title={isSigningUp ? "Crear una cuenta" : "Iniciar sesión"}>
      <form
        className="flex flex-col gap-2 py-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit(() => (isSigningUp ? api.signup(server, email, password, name) : api.login(server, email, password)));
        }}
      >
        <p className="mb-1 text-callout text-[var(--text-subtext)]">Con una cuenta puedes crear enlaces para compartir tus capturas y grabaciones.</p>
        {isSigningUp && <input placeholder="Nombre" value={name} onChange={(event) => setName(event.target.value)} className={inputClass} />}
        <input type="email" placeholder="Correo" value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} />
        <input type="password" placeholder={isSigningUp ? "Contraseña (10 caracteres o más)" : "Contraseña"} value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} />
        <details className="text-callout text-[var(--text-subtext)]">
          <summary className="cursor-pointer">Servidor</summary>
          <input value={server} onChange={(event) => setServer(event.target.value)} onBlur={refresh} className={`${inputClass} mt-2`} />
        </details>
        {error && <p className="text-callout text-red-500">{error}</p>}
        <div className="mt-1 flex items-center gap-3">
          <button type="submit" disabled={isBusy || !email || !password} className="h-9 rounded-medium bg-primary px-4 text-body font-semibold text-white hover:bg-primary-hover disabled:opacity-50">
            {isSigningUp ? "Crear cuenta" : "Iniciar sesión"}
          </button>
          {allowsSignup && (
            <button type="button" onClick={() => setIsSigningUp(!isSigningUp)} className="text-callout text-sky-600 hover:underline dark:text-sky-400">
              {isSigningUp ? "Ya tengo cuenta" : "Crear una cuenta"}
            </button>
          )}
        </div>
      </form>
    </Group>
  );
};

export const SettingsView = () => {
  const { settings, updateSettings } = useSettings();
  const [tab, setTab] = useState<SettingsTab>("general");
  if (!settings) return null;
  const toggle = (key: keyof Settings) => <Switch isOn={Boolean(settings[key])} onChange={(isOn) => updateSettings({ [key]: isOn })} />;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex gap-1 border-b border-[var(--border-default)] px-6 pt-4">
        {TABS.map((tabItem) => (
          <button
            key={tabItem.id}
            type="button"
            onClick={() => setTab(tabItem.id)}
            className={cn(
              "-mb-px border-b-2 px-3 pb-2.5 text-body transition-colors",
              tab === tabItem.id ? "border-sky-500 font-medium text-[var(--text-default)]" : "border-transparent text-[var(--text-subtext)] hover:text-[var(--text-default)]",
            )}
          >
            {tabItem.label}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto px-6 py-5">
        <div className="mx-auto max-w-[680px]">
          {tab === "general" && (
            <Group title="General">
              <Row label="Sonidos" detail="El obturador al capturar y la cuenta regresiva del temporizador.">
                {toggle("sounds")}
              </Row>
              <Row label="Carpeta de capturas" detail={settings.saveFolder ?? "Imágenes\\Captura"}>
                <button type="button" onClick={() => void api.pickSaveFolder()} className="h-8 rounded-medium bg-[var(--button-secondary)] px-3 text-callout font-medium hover:bg-[var(--button-secondary-hover)]">
                  Cambiar…
                </button>
              </Row>
            </Group>
          )}
          {tab === "captures" && (
            <>
              <Group title="Al capturar">
                <Row label="Congelar la pantalla" detail="Pausa la pantalla un momento para que sea más fácil capturar.">
                  {toggle("freezeScreen")}
                </Row>
                <Row label="Capturar al soltar el mouse">{toggle("captureOnMouseRelease")}</Row>
              </Group>
              <Group title="Después de capturar">
                <Row label="Copiar al portapapeles">{toggle("copyToClipboard")}</Row>
                <Row label="Mostrar acceso rápido">{toggle("showQuickAccess")}</Row>
                <Row label="Abrir en el editor">{toggle("openInEditor")}</Row>
                <Row label="Fijar en pantalla">{toggle("pinAfterCapture")}</Row>
                <Row label="Cerrar el acceso rápido automáticamente">
                  <SelectField value={settings.quickAccessDismiss} options={QUICK_DISMISS_OPTIONS} onChange={(value) => updateSettings({ quickAccessDismiss: value })} />
                </Row>
              </Group>
              <Group title="Después de editar">
                <Row label="Copiar la imagen al portapapeles">{toggle("copyAfterEditing")}</Row>
              </Group>
              <Group title="Grabaciones">
                <Row label="Calidad">
                  <SegmentedControl
                    className="w-[160px]"
                    options={[
                      { id: "high", label: "Alta" },
                      { id: "standard", label: "Media" },
                    ]}
                    value={settings.recordingQuality}
                    onChange={(recordingQuality) => updateSettings({ recordingQuality })}
                  />
                </Row>
                <Row label="Cuadros por segundo">
                  <SegmentedControl
                    className="w-[160px]"
                    options={[
                      { id: "30", label: "30" },
                      { id: "60", label: "60" },
                    ]}
                    value={String(settings.recordingFps)}
                    onChange={(fps) => updateSettings({ recordingFps: Number(fps) })}
                  />
                </Row>
                <Row label="Mostrar el cursor">{toggle("recordingShowsCursor")}</Row>
                <Row label="Empezar al soltar el mouse">{toggle("startRecordingOnMouseRelease")}</Row>
                <Row label="Mostrar acceso rápido al terminar">{toggle("showRecordingQuickAccess")}</Row>
                <Row label="Copiar al portapapeles al terminar">{toggle("copyRecordingToClipboard")}</Row>
              </Group>
            </>
          )}
          {tab === "intelligence" && <IntelligenceSettings settings={settings} updateSettings={updateSettings} />}
          {tab === "tray" && (
            <Group title="Bandeja de capturas">
              <Row label="Guardar capturas recientes durante" detail="Pasado ese tiempo salen de la bandeja; siguen en Base y en su carpeta.">
                <SelectField value={settings.historyRetention} options={HISTORY_RETENTION_OPTIONS} onChange={(value) => updateSettings({ historyRetention: value })} />
              </Row>
            </Group>
          )}
          {tab === "shortcuts" &&
            SHORTCUT_GROUPS.map((group) => (
              <Group key={group.title} title={group.title}>
                {group.rows.map(([label, keys]) => (
                  <Row key={label} label={label}>
                    <kbd className="rounded-small border border-[var(--border-default)] bg-[var(--surface-stack)] px-2 py-0.5 text-callout">{keys}</kbd>
                  </Row>
                ))}
              </Group>
            ))}
          {tab === "account" && <AccountSettings />}
          {tab === "about" && (
            <Group title="Captura">
              <Row label="Versión">{APP_VERSION}</Row>
              <Row label="Parte de la suite" detail="Lens · Workspaces · Mochi">
                <span />
              </Row>
            </Group>
          )}
        </div>
      </div>
    </div>
  );
};
