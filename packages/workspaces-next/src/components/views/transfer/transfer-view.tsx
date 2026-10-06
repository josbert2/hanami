import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type DragEvent, useCallback, useEffect, useRef, useState } from "react";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { useLiveEvent } from "@/live/use-live-event";
import { TRANSFER_ALL_TARGET, TRANSFER_COPIED_MS, TRANSFER_QUERY_KEY, TRANSFER_RESCAN_AFTER_MS } from "./transfer-constants";
import { TransferActivityCard, TransferNetworkCard, TransferPairCard, TransferPeersCard, TransferSendCard, TransferSetupCard } from "./transfer-cards";
import {
  fetchTransfer,
  kickTransferPeer,
  openTransferFolder,
  removeTransferItem,
  renameTransferDevice,
  renewTransferCode,
  scanTransferNetwork,
  sendTransferFile,
  transferQuery,
} from "./transfer-queries";
import type { TransferCopyTarget, TransferData, TransferLan } from "./transfer-types";
import { isTransferItem } from "./utils/is-transfer-item";
import { patchTransferItem } from "./utils/patch-transfer-item";

const hasDraggedFiles = (event: DragEvent) => [...event.dataTransfer.types].includes("Files");

const NetChip = ({ data }: { data: TransferData | undefined }) => {
  if (!data) return <span className="tv-net" id="transfer-net"></span>;
  const isReady = data.network.proxyReady && data.network.firewallReady;
  return (
    <span className={`tv-net${isReady ? " is-ready" : " is-pending"}`} id="transfer-net">
      <i></i>
      {isReady ? `Red lista · ${data.network.lanIp ?? ""}` : "Falta abrir el puerto en Windows"}
    </span>
  );
};

// Transferir: files between PCs on the same wifi. Connect another PC (link or code) and see who's connected; send
// files to one or all and follow what comes and goes; and the other PCs on the network that also run Lens.
export const TransferView = () => {
  const queryClient = useQueryClient();
  const transfer = useQuery(transferQuery);
  const data = transfer.data;
  const [chosenTarget, setChosenTarget] = useState(TRANSFER_ALL_TARGET);
  const [copied, setCopied] = useState<TransferCopyTarget>("");
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const [isDropOver, setIsDropOver] = useState(false);
  const renamingRef = useRef<string | null>(null);
  const copiedTimerRef = useRef(0);
  const peers = data?.peers ?? [];
  const target = peers.some((peer) => peer.id === chosenTarget) ? chosenTarget : TRANSFER_ALL_TARGET;

  const setTransferData = useCallback((next: TransferData) => queryClient.setQueryData(TRANSFER_QUERY_KEY, next), [queryClient]);
  const setLan = useCallback((lan: TransferLan) => queryClient.setQueryData<TransferData>(TRANSFER_QUERY_KEY, (current) => (current ? { ...current, lan } : current)), [queryClient]);
  const reload = useCallback(() => void queryClient.invalidateQueries({ queryKey: TRANSFER_QUERY_KEY }), [queryClient]);

  const scan = useCallback(async () => {
    const lan = await scanTransferNetwork().catch(() => null);
    if (lan) setLan(lan);
  }, [setLan]);

  // The network list is scanned when you open the view, unless the last scan is under two minutes old.
  useEffect(() => {
    void queryClient.fetchQuery({ ...transferQuery, staleTime: 0 }).then(
      (opened) => {
        if (opened.lan && !opened.lan.scanning && Date.now() - opened.lan.at > TRANSFER_RESCAN_AFTER_MS) void scan();
      },
      () => {},
    );
  }, [queryClient, scan]);

  useEffect(() => () => window.clearTimeout(copiedTimerRef.current), []);

  useLiveEvent("transfer", (event) => {
    if (!queryClient.getQueryData(TRANSFER_QUERY_KEY)) return;
    if ((event.action === "item" || event.action === "received") && isTransferItem(event.item)) {
      const item = event.item;
      queryClient.setQueryData<TransferData>(TRANSFER_QUERY_KEY, (current) => (current ? patchTransferItem(current, item) : current));
    } else if (!renamingRef.current) reload();
  });

  const copy = async (which: TransferCopyTarget) => {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(which === "setup" ? data.network.setup.join("\n") : data.link);
    } catch {
      return;
    }
    setCopied(which);
    window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = window.setTimeout(() => setCopied(""), TRANSFER_COPIED_MS);
  };

  const recheck = () => void fetchTransfer(true).then(setTransferData, reload);
  const newCode = () => void renewTransferCode().then(setTransferData, () => {});
  const kick = useCallback((peerId: string) => void kickTransferPeer(peerId).then(reload, () => {}), [reload]);
  const showItem = useCallback((itemId: string) => void openTransferFolder(itemId).catch(() => {}), []);
  const removeItem = useCallback((itemId: string) => void removeTransferItem(itemId).then(reload, () => {}), [reload]);

  const startRename = useCallback((key: string) => {
    renamingRef.current = key;
    setRenamingKey(key);
  }, []);
  const cancelRename = useCallback(() => {
    renamingRef.current = null;
    setRenamingKey(null);
  }, []);
  // Enter saves and the input leaves; its blur must not save a second time.
  const saveName = useCallback(
    async (key: string, name: string) => {
      if (renamingRef.current !== key) return;
      renamingRef.current = null;
      setRenamingKey(null);
      const lan = await renameTransferDevice(key, name).catch(() => null);
      if (lan) setLan(lan);
    },
    [setLan],
  );

  const sendFiles = (files: File[]) => {
    for (const file of files) {
      sendTransferFile(file, target).catch((error: unknown) =>
        notify({ id: `transfer-error-${file.name}`, kind: "error", title: `No se mandó ${file.name}`, body: escapeHtml(error instanceof Error ? error.message : "No se pudo mandar") }),
      );
    }
  };

  const body = transfer.isError ? (
    <p className="gh-none is-error">{transfer.error.message}</p>
  ) : !data ? (
    <p className="gh-none">Preparando la transferencia…</p>
  ) : (
    <>
      <div className="tv-col tv-left">
        <TransferPairCard data={data} copied={copied} onCopy={(which) => void copy(which)} onNewCode={newCode} />
        <TransferPeersCard peers={peers} onKick={kick} />
      </div>
      <div className="tv-col tv-center">
        {data.network.proxyReady && data.network.firewallReady ? null : <TransferSetupCard data={data} copied={copied} onCopy={(which) => void copy(which)} onRecheck={recheck} />}
        <TransferSendCard peers={peers} target={target} isDropOver={isDropOver} onTargetChange={setChosenTarget} onFiles={sendFiles} />
        <TransferActivityCard data={data} onOpenFolder={() => void openTransferFolder().catch(() => {})} onShowItem={showItem} onRemoveItem={removeItem} />
      </div>
      <div className="tv-col tv-right">
        <TransferNetworkCard lan={data.lan} renamingKey={renamingKey} onScan={() => void scan()} onStartRename={startRename} onSaveName={(key, name) => void saveName(key, name)} onCancelRename={cancelRename} />
      </div>
    </>
  );

  return (
    <section
      className="transfer-view"
      id="transfer-view"
      onDragOver={(event) => {
        if (!hasDraggedFiles(event)) return;
        event.preventDefault();
        setIsDropOver(true);
      }}
      onDragLeave={(event) => {
        if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setIsDropOver(false);
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.files.length) return;
        event.preventDefault();
        setIsDropOver(false);
        sendFiles([...event.dataTransfer.files]);
      }}
    >
      <header className="tv-header">
        <div>
          <h1>Transferir</h1>
          <p>Pasa archivos entre esta PC y cualquier dispositivo de tu red wifi, sin instalar nada en el otro lado.</p>
        </div>
        <NetChip data={data} />
      </header>
      <div className="tv-body" id="transfer-body">
        {body}
      </div>
    </section>
  );
};
