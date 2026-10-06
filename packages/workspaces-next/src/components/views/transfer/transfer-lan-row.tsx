import { memo } from "react";
import { TRANSFER_PEER_PORT, TRANSFER_RENAME_MAX_LENGTH } from "./transfer-constants";
import { DeviceIcon, PencilIcon } from "./transfer-icons";
import type { TransferLanDevice } from "./transfer-types";

interface TransferLanRowProps {
  device: TransferLanDevice;
  isRenaming: boolean;
  onStartRename: (key: string) => void;
  onSaveName: (key: string, name: string) => void;
  onCancelRename: () => void;
}

export const TransferLanRow = memo(({ device, isRenaming, onStartRename, onSaveName, onCancelRename }: TransferLanRowProps) => {
  const detail = `${device.ip}${device.name ? ` · ${device.label}` : ""}${device.privateMac ? " · MAC privada" : ""}`;
  return (
    <li className={`tr-lan${device.isSelf ? " is-self" : ""}`} title={device.mac ?? ""}>
      <span className={`tr-lan-icon tr-kind-${device.kind}`}>
        <DeviceIcon kind={device.kind} />
      </span>
      <span className="tr-name">
        {isRenaming ? (
          <input
            className="tr-rename"
            data-tr-rename-input={device.key}
            defaultValue={device.name ?? ""}
            placeholder={device.label}
            maxLength={TRANSFER_RENAME_MAX_LENGTH}
            autoFocus
            onFocus={(event) => event.currentTarget.select()}
            onKeyDown={(event) => {
              if (event.key === "Enter") onSaveName(device.key, event.currentTarget.value);
              if (event.key === "Escape") onCancelRename();
            }}
            onBlur={(event) => onSaveName(device.key, event.currentTarget.value)}
          />
        ) : (
          <b>{device.name ?? device.label}</b>
        )}
        <span>{detail}</span>
      </span>
      {device.hasLens && !device.isSelf ? (
        <a className="tr-lens" href={`http://${device.ip}:${TRANSFER_PEER_PORT}/`} target="_blank" rel="noopener" title="Abrir su Transferir: te pedirá el código de esa PC">
          Tiene Lens · Abrir
        </a>
      ) : null}
      {device.isSelf ? null : (
        <button type="button" className="tr-icon" data-tr-rename={device.key} title="Ponerle nombre" aria-label="Ponerle nombre" onClick={() => onStartRename(device.key)}>
          <PencilIcon />
        </button>
      )}
    </li>
  );
});
