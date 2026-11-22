import { useEffect, useState } from "react";
import { apiRequest } from "@/api/client";
import { SettingsRowText } from "@/components/settings/appearance/settings-row-text";
import { SwitchButton } from "@/components/settings/appearance/switch-button";
import "@/styles/phone-section.css";

interface PhoneDevice {
  id: string;
  name: string;
  createdAt: number;
  lastSeenAt: number;
}

interface PhoneStatus {
  enabled: boolean;
  listening: boolean;
  url: string | null;
  port: number;
  devices: PhoneDevice[];
}

interface PhonePairing {
  code: string;
  expiresAt: number;
  url: string | null;
  link: string | null;
  qr: string | null;
}

interface AccountCode {
  expiresAt: number;
  link: string;
  qr: string;
  email: string | null;
}

interface SyncDevice {
  id: string;
  name: string;
  createdAt: number;
  lastSeen: number;
  isYou: boolean;
}

const SECONDS_TICK_MS = 1000;
const DEVICES_POLL_MS = 3000;
// Lo que la app de iOS pone de nombre al entrar con el QR.
const PHONE_NAME = /iphone|ipad|ios|tel[eé]fono|m[oó]vil/i;

const seenLabel = (time: number) => {
  const minutes = Math.round((Date.now() - time) / 60_000);
  if (minutes < 2) return "activo ahora";
  if (minutes < 60) return `visto hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `visto hace ${hours} h` : `visto hace ${Math.round(hours / 24)} d`;
};

// Ajustes → Teléfono: Workspaces on the phone over the local network. Off by default; pairing is a 6-digit code (or
// its QR) that lasts five minutes, and each paired phone can be forgotten here.
export const PhoneSection = () => {
  const [status, setStatus] = useState<PhoneStatus | null>(null);
  const [pairing, setPairing] = useState<PhonePairing | null>(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now());
  const [accountCode, setAccountCode] = useState<AccountCode | null>(null);
  // Teléfonos con la cuenta de Sincronizar; al mostrar el QR se anotan los que ya estaban y el que aparezca después es
  // el que lo escaneó: la tarjeta pasa a «Conectado».
  const [phones, setPhones] = useState<SyncDevice[]>([]);
  const [knownIds, setKnownIds] = useState<Set<string> | null>(null);
  const [connected, setConnected] = useState<SyncDevice | null>(null);
  const loadDevices = () =>
    apiRequest<{ devices: SyncDevice[] }>("/sync/devices")
      .then(({ devices }) => devices)
      .catch(() => null);

  const load = () =>
    apiRequest<PhoneStatus>("/mobile")
      .then(setStatus)
      .catch((problem: Error) => setError(problem.message));
  useEffect(() => {
    void load();
    void loadDevices().then((devices) => devices && setPhones(devices.filter((device) => !device.isYou && PHONE_NAME.test(device.name))));
  }, []);
  useEffect(() => {
    if (!accountCode || !knownIds || connected) return;
    const timer = window.setInterval(async () => {
      const devices = await loadDevices();
      const fresh = devices?.find((device) => !device.isYou && !knownIds.has(device.id));
      if (!devices || !fresh) return;
      setConnected(fresh);
      setPhones(devices.filter((device) => !device.isYou && (PHONE_NAME.test(device.name) || device.id === fresh.id)));
    }, DEVICES_POLL_MS);
    return () => window.clearInterval(timer);
  }, [accountCode, knownIds, connected]);
  useEffect(() => {
    if (!accountCode) return;
    const tick = window.setInterval(() => setNow(Date.now()), SECONDS_TICK_MS);
    return () => window.clearInterval(tick);
  }, [accountCode]);
  useEffect(() => {
    if (!pairing) return;
    const timer = window.setInterval(() => {
      setNow(Date.now());
      void load();
    }, SECONDS_TICK_MS * 3);
    const tick = window.setInterval(() => setNow(Date.now()), SECONDS_TICK_MS);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(tick);
    };
  }, [pairing]);

  const toggle = async () => {
    setError("");
    try {
      const next = await apiRequest<PhoneStatus>("/mobile/enable", { method: "POST", body: { on: !status?.enabled } });
      setStatus(next);
      if (!next.enabled) setPairing(null);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "No se pudo cambiar");
    }
  };
  const pair = async () => {
    setError("");
    try {
      setPairing(await apiRequest<PhonePairing>("/mobile/pair", { method: "POST" }));
      setNow(Date.now());
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "No se pudo generar el código");
    }
  };
  const showAccountCode = async () => {
    setError("");
    try {
      const before = await loadDevices();
      setAccountCode(await apiRequest<AccountCode>("/sync/phone-code", { method: "POST" }));
      setKnownIds(before ? new Set(before.map((device) => device.id)) : null);
      setConnected(null);
      setNow(Date.now());
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "No se pudo generar el código");
    }
  };
  const forget = async (deviceId: string) => {
    setStatus(await apiRequest<PhoneStatus>(`/mobile/devices/${deviceId}`, { method: "DELETE" }));
  };

  const secondsLeft = pairing ? Math.max(0, Math.round((pairing.expiresAt - now) / 1000)) : 0;
  const isOn = Boolean(status?.enabled);
  const accountSecondsLeft = accountCode ? Math.max(0, Math.round((accountCode.expiresAt - now) / 1000)) : 0;

  return (
    <>
      <div className="settings-card">
        <div className="settings-row">
          <SettingsRowText
            label="Entrar en la app de iOS con tu cuenta"
            hint="Escanea el QR con la cámara del iPhone o desde la app Workspaces. Entra a tu cuenta de Sincronizar sin contraseña y ve todas tus PCs, desde cualquier red."
          />
          <button type="button" className="settings-button" onClick={() => void showAccountCode()}>
            {accountCode ? "QR nuevo" : "Mostrar QR"}
          </button>
        </div>
        {connected ? (
          <div className="phone-pair">
            <div className="phone-done" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="m5 12.5 4.5 4.5L19 7.5" />
              </svg>
            </div>
            <div className="phone-pair-text">
              <span className="phone-connected">
                <i /> Conectado · {connected.name}
              </span>
              <span className="settings-hint">Ya entró con {accountCode?.email ?? "tu cuenta"}. Ves todas tus PCs desde el teléfono; para sacarlo, ve a Sincronizar → dispositivos.</span>
            </div>
          </div>
        ) : accountCode && accountSecondsLeft > 0 ? (
          <div className="phone-pair">
            <div className="phone-qr" aria-label="Código QR para entrar con tu cuenta" dangerouslySetInnerHTML={{ __html: accountCode.qr }} />
            <div className="phone-pair-text">
              {accountCode.email ? <span className="phone-url">{accountCode.email}</span> : null}
              <span className="settings-hint">
                Esperando al teléfono… · vence en {Math.floor(accountSecondsLeft / 60)}:{String(accountSecondsLeft % 60).padStart(2, "0")} · sirve para un solo teléfono, que queda en
                Sincronizar → dispositivos
              </span>
            </div>
          </div>
        ) : accountCode ? (
          <p className="phone-warn">El QR venció. Pide uno nuevo.</p>
        ) : null}
        {!connected && accountCode && accountSecondsLeft > 0 ? null : !connected && phones.length ? (
          <p className="phone-linked">
            <i /> {phones.length === 1 ? `Conectado: ${phones[0]!.name} · ${seenLabel(phones[0]!.lastSeen)}` : `${phones.length} teléfonos conectados · el último ${seenLabel(Math.max(...phones.map((phone) => phone.lastSeen)))}`}
          </p>
        ) : null}
      </div>

      <div className="settings-card">
        <div className="settings-row">
          <SettingsRowText label="Usar Workspaces desde el teléfono" hint="Abre una página en tu red local para ver las sesiones, contestarlas, detener una corrida y responder permisos. Solo entra un teléfono emparejado." />
          <SwitchButton id="pref-phone-access" label="Usar Workspaces desde el teléfono" isOn={isOn} onToggle={() => void toggle()} />
        </div>
        {isOn && !status?.listening ? <p className="phone-warn">No pude abrir el puerto {status?.port}. Revisa que no lo use otra app.</p> : null}
        {isOn && !status?.url ? <p className="phone-warn">No encontré la dirección de este equipo en la red. ¿Estás conectado a Wi-Fi o cable?</p> : null}
      </div>

      {isOn ? (
        <div className="settings-card">
          <div className="settings-row">
            <SettingsRowText label="Emparejar un teléfono" hint="Con el teléfono en la misma red, escanea el código QR o abre la dirección y escribe el código." />
            <button type="button" className="settings-button" onClick={() => void pair()}>
              {pairing ? "Código nuevo" : "Mostrar código"}
            </button>
          </div>
          {pairing && secondsLeft > 0 ? (
            <div className="phone-pair">
              {pairing.qr ? <div className="phone-qr" aria-label="Código QR para emparejar" dangerouslySetInnerHTML={{ __html: pairing.qr }} /> : null}
              <div className="phone-pair-text">
                <span className="phone-code" aria-label={`Código ${pairing.code}`}>
                  {pairing.code.slice(0, 3)} {pairing.code.slice(3)}
                </span>
                {pairing.url ? <span className="phone-url">{pairing.url}</span> : null}
                <span className="settings-hint">
                  Vence en {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")} · sirve para un solo teléfono
                </span>
              </div>
            </div>
          ) : pairing ? (
            <p className="phone-warn">El código venció. Pide uno nuevo.</p>
          ) : null}
        </div>
      ) : null}

      {status?.devices.length ? (
        <div className="settings-card">
          {status.devices.map((device) => (
            <div key={device.id} className="settings-row">
              <SettingsRowText label={device.name} hint={`Emparejado el ${new Date(device.createdAt).toLocaleDateString("es")} · ${seenLabel(device.lastSeenAt)}`} />
              <button type="button" className="settings-button" onClick={() => void forget(device.id)}>
                Olvidar
              </button>
            </div>
          ))}
        </div>
      ) : null}

      <p className="settings-hint phone-note">
        Va por tu red local sin cifrar: úsalo en tu Wi-Fi de confianza. Fuera de casa, con Tailscale el teléfono llega igual y cifrado.
      </p>
      {error ? (
        <p className="phone-warn" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
};
