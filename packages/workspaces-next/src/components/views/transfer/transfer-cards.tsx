import { relativeTime } from "@/utils/relative-time";
import { TRANSFER_ALL_TARGET } from "./transfer-constants";
import { CloseIcon, CopyIcon, UploadIcon } from "./transfer-icons";
import { TransferItemRow } from "./transfer-item-row";
import { TransferLanRow } from "./transfer-lan-row";
import type { TransferCopyTarget, TransferData, TransferLan, TransferLanDevice, TransferPeer } from "./transfer-types";

interface PairCardProps {
  data: TransferData;
  copied: TransferCopyTarget;
  onCopy: (target: TransferCopyTarget) => void;
  onNewCode: () => void;
}

export const TransferPairCard = ({ data, copied, onCopy, onNewCode }: PairCardProps) => (
  <section className="tr-card tr-pair">
    <h3>Conecta otra PC</h3>
    <p>En el navegador de la otra PC, abre esta dirección:</p>
    <div className="tr-url">
      <span className="mono">{data.url}</span>
      <button type="button" className="tr-icon" data-tr-copy="link" title="Copiar el link con el acceso (entra sin pedir el código)" aria-label="Copiar link" onClick={() => onCopy("link")}>
        <CopyIcon isCopied={copied === "link"} />
      </button>
    </div>
    <p>Y escribe este código:</p>
    <div className="tr-pin" aria-label={`Código ${data.pin.split("").join(" ")}`}>
      {data.pin.split("").map((digit, index) => (
        <span key={index}>{digit}</span>
      ))}
    </div>
    <button type="button" className="tr-link" data-tr-newcode="" onClick={onNewCode}>
      Cambiar código (desconecta a todos)
    </button>
  </section>
);

export const TransferPeersCard = ({ peers, onKick }: { peers: TransferPeer[]; onKick: (peerId: string) => void }) => (
  <section className="tr-card">
    <h3>{`Conectados${peers.length ? ` · ${peers.length}` : ""}`}</h3>
    {peers.length ? (
      <ul className="tr-peers">
        {peers.map((peer) => (
          <li key={peer.id}>
            <span className={`tr-dot${peer.online ? " is-on" : ""}`}></span>
            <span className="tr-name">
              <b>{peer.name}</b>
              <span>{`${peer.device}${peer.online ? " · en línea" : " · desconectado"}`}</span>
            </span>
            <button type="button" className="tr-icon" data-tr-kick={peer.id} title="Desconectar" aria-label={`Desconectar ${peer.name}`} onClick={() => onKick(peer.id)}>
              <CloseIcon sizePx={13} />
            </button>
          </li>
        ))}
      </ul>
    ) : (
      <p>Todavía no se conectó nadie. Cuando otra PC entre con el link o el código, aparece aquí.</p>
    )}
  </section>
);

interface SetupCardProps {
  data: TransferData;
  copied: TransferCopyTarget;
  onCopy: (target: TransferCopyTarget) => void;
  onRecheck: () => void;
}

export const TransferSetupCard = ({ data, copied, onCopy, onRecheck }: SetupCardProps) => (
  <section className="tr-card tr-setup">
    <h3>Falta abrir el puerto en Windows</h3>
    <p>
      Las otras PCs no llegan a WSL por sí solas. Corre esto una vez en <b>PowerShell como administrador</b>:
    </p>
    <pre className="tr-code">{data.network.setup.join("\n")}</pre>
    <div className="tr-row">
      <button type="button" className="ghost" data-tr-copy="setup" onClick={() => onCopy("setup")}>
        {copied === "setup" ? "Copiado" : "Copiar comandos"}
      </button>
      <button type="button" className="ghost" data-tr-recheck="" onClick={onRecheck}>
        Ya lo corrí, revisar
      </button>
    </div>
    <p className="tr-hint">
      {`${data.network.proxyReady ? "El puerto ya se reenvía; falta la regla del firewall." : "Falta el reenvío del puerto."} Tu red wifi tiene que estar como `}
      <b>privada</b> en Windows.
    </p>
  </section>
);

interface SendCardProps {
  peers: TransferPeer[];
  target: string;
  isDropOver: boolean;
  onTargetChange: (target: string) => void;
  onFiles: (files: File[]) => void;
}

export const TransferSendCard = ({ peers, target, isDropOver, onTargetChange, onFiles }: SendCardProps) => (
  <section className="tr-card">
    <h3>Mandar</h3>
    <label className={`tr-drop${isDropOver ? " is-over" : ""}`} id="tr-drop">
      <UploadIcon />
      <b>Arrastra archivos aquí</b>
      <span>o haz clic para elegirlos</span>
      <input
        type="file"
        multiple
        hidden
        id="tr-files"
        onChange={(event) => {
          onFiles([...(event.currentTarget.files ?? [])]);
          event.currentTarget.value = "";
        }}
      />
    </label>
    <label className="tr-to">
      {"Para "}
      <select id="tr-to" disabled={!peers.length} value={target} onChange={(event) => onTargetChange(event.target.value)}>
        <option value={TRANSFER_ALL_TARGET}>Todos los dispositivos conectados</option>
        {peers.map((peer) => (
          <option key={peer.id} value={peer.id}>
            {peer.name}
          </option>
        ))}
      </select>
    </label>
  </section>
);

interface ActivityCardProps {
  data: TransferData;
  onOpenFolder: () => void;
  onShowItem: (itemId: string) => void;
  onRemoveItem: (itemId: string) => void;
}

export const TransferActivityCard = ({ data, onOpenFolder, onShowItem, onRemoveItem }: ActivityCardProps) => (
  <section className="tr-card tr-activity">
    <div className="tr-head">
      <h3>Actividad</h3>
      <button type="button" className="tr-link" data-tr-folder="" title={data.folder} onClick={onOpenFolder}>
        Abrir carpeta de recibidos
      </button>
    </div>
    {data.items.length ? (
      <ul className="tr-items">
        {data.items.map((item) => (
          <TransferItemRow key={item.id} item={item} onShow={onShowItem} onRemove={onRemoveItem} />
        ))}
      </ul>
    ) : (
      <p>
        Lo que mandes o recibas aparece aquí. Lo recibido se guarda en <span className="mono">{data.folder}</span>.
      </p>
    )}
  </section>
);

interface NetworkCardProps {
  lan: TransferLan | null;
  renamingKey: string | null;
  onScan: () => void;
  onStartRename: (key: string) => void;
  onSaveName: (key: string, name: string) => void;
  onCancelRename: () => void;
}

const emptyNetworkText = (lan: TransferLan | null) =>
  lan?.scanning ? "Buscando PCs en la red…" : lan?.at ? "Ninguna otra PC de tu red tiene Workspaces abierto. Ábrelo allá y busca de nuevo." : "Todavía no se buscó en la red.";

export const TransferNetworkCard = ({ lan, renamingKey, onScan, onStartRename, onSaveName, onCancelRename }: NetworkCardProps) => {
  // Only the other PCs with Workspaces open (their Transferir answers on 4361); the rest of the wifi is noise.
  const lanDevices: TransferLanDevice[] = (lan?.devices ?? []).filter((device) => device.hasLens && !device.isSelf);
  return (
    <section className="tr-card tr-network">
      <div className="tr-head">
        <h3>{`Computadores en tu red${lanDevices.length ? ` · ${lanDevices.length}` : ""}`}</h3>
        <button type="button" className="ghost tr-scan" data-tr-scan="" disabled={Boolean(lan?.scanning)} onClick={onScan}>
          {lan?.scanning ? (
            <>
              <span className="tr-spin"></span>Buscando…
            </>
          ) : (
            "Buscar de nuevo"
          )}
        </button>
      </div>
      {lan?.error ? <p className="tr-bad">{lan.error}</p> : null}
      {lanDevices.length ? (
        <>
          <ul className="tr-lans">
            {lanDevices.map((device) => (
              <TransferLanRow key={device.key} device={device} isRenaming={renamingKey === device.key} onStartRename={onStartRename} onSaveName={onSaveName} onCancelRename={onCancelRename} />
            ))}
          </ul>
          <p className="tr-hint">
            {`Ábrela para pasarle archivos: te pedirá el código de esa PC.${lan?.at ? ` Revisado ${relativeTime(lan.at)}.` : ""}`}
          </p>
        </>
      ) : (
        <p>{emptyNetworkText(lan)}</p>
      )}
    </section>
  );
};
