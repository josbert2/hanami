export type TransferCopyTarget = "" | "setup" | "link";

export interface TransferNetwork {
  isWindows?: boolean;
  lanIp: string | null;
  proxyReady: boolean;
  firewallReady: boolean;
  setup: string[];
}

export interface TransferPeer {
  id: string;
  name: string;
  device: string;
  online: boolean;
}

export interface TransferItem {
  id: string;
  name: string;
  direction: "in" | "out";
  state: string;
  size: number;
  received: number;
  peerName: string;
  downloads?: number;
  error?: string;
  at: number;
}

export interface TransferLanDevice {
  key: string;
  ip: string;
  mac?: string;
  label: string;
  name?: string;
  kind: string;
  isSelf?: boolean;
  hasLens?: boolean;
  privateMac?: boolean;
}

export interface TransferLan {
  scanning: boolean;
  at: number;
  error: string | null;
  devices: TransferLanDevice[];
}

export interface TransferData {
  url: string;
  link: string;
  pin: string;
  network: TransferNetwork;
  folder: string;
  peers: TransferPeer[];
  items: TransferItem[];
  lan: TransferLan | null;
}
