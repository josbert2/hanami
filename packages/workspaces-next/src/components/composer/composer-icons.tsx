import { BotIcon } from "@/components/bots/bot-icons";
import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import type { ComposerNotice, MenuIcon } from "./composer-types";

export const AttachIcon = () => (
  <svg viewBox="0 0 24 24" width="17" height="17"><path d="m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551"></path></svg>
);

export const BranchChipIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14"><circle cx="6" cy="6" r="2.5"></circle><circle cx="6" cy="18" r="2.5"></circle><circle cx="18" cy="8" r="2.5"></circle><path d="M6 8.5v7M18 10.5c0 4-6 3-11 6"></path></svg>
);

export const FolderIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z"></path></svg>
);

export const DictateIcon = () => (
  <svg className="dictate-mic" viewBox="0 0 24 24" width="15" height="15"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"></path></svg>
);

export const SendIcon = () => (
  <svg className="icon-send" viewBox="0 0 24 24" width="17" height="17"><path d="m5 12 7-7 7 7M12 19V5"></path></svg>
);

export const StopIcon = () => (
  <svg className="icon-stop" viewBox="0 0 24 24" width="12" height="12"><rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" stroke="none"></rect></svg>
);

export const ChevronIcon = () => (
  <svg viewBox="0 0 24 24" width="12" height="12"><path d="m6 9 6 6 6-6"></path></svg>
);

export const CheckIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14"><path d="M5 12.5 10 17 19 7"></path></svg>
);

export const StashIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13"><path d="M5 4h14v16l-7-4-7 4z"></path></svg>
);

export const QueueIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" className="queue-icon"><path d="M9 10l-5 5 5 5"></path><path d="M20 4v7a4 4 0 0 1-4 4H4"></path></svg>
);

export const SendNowIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" className="queue-icon"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"></path></svg>
);

export const SteerIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" className="queue-icon"><path d="M3 12h4l3-8 4 16 3-8h4"></path></svg>
);

export const QueueEditIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" className="queue-icon"><path d="M4 20h4L19 9l-4-4L4 16z"></path><path d="m13.5 6.5 4 4"></path></svg>
);

export const QueueRemoveIcon = () => (
  <svg fill="none" viewBox="0 0 14 14" width="12" height="12">{CLOSE_X_PATHS}</svg>
);

export const QuoteIcon = ({ sizePx }: { sizePx: number }) => (
  <svg viewBox="0 0 24 24" width={sizePx} height={sizePx}><path d="M7 7h4v4H8a3 3 0 0 0 3 3v2a5 5 0 0 1-5-5V8a1 1 0 0 1 1-1ZM15 7h4v4h-3a3 3 0 0 0 3 3v2a5 5 0 0 1-5-5V8a1 1 0 0 1 1-1Z"></path></svg>
);

export const FileSheetIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"></path><path d="M14 3v5h5"></path></svg>
);

export const DropIcon = () => (
  <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V4m0 0-4 4m4-4 4 4"></path><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"></path></svg>
);

export const ContextRingIcon = ({ arcDash }: { arcDash: string }) => (
  <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
    <circle className="context-track" cx="10" cy="10" r="7.5"></circle>
    <circle className="context-arc" id="context-arc" cx="10" cy="10" r="7.5" style={{ strokeDasharray: arcDash }}></circle>
  </svg>
);

export const MENU_ICONS: Record<MenuIcon, React.ReactNode> = {
  attach: <svg viewBox="0 0 24 24" width="15" height="15"><path d="m21.4 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>,
  app: <svg viewBox="0 0 24 24" width="15" height="15"><path d="M12 22v-5M9 8V2M15 8V2M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8z"></path></svg>,
  file: <svg viewBox="0 0 24 24" width="15" height="15"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><path d="M14 2v6h6"></path></svg>,
  command: <svg viewBox="0 0 24 24" width="15" height="15"><path d="M7 21 17 3"></path></svg>,
  skill: <svg viewBox="0 0 24 24" width="15" height="15"><path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z"></path></svg>,
};

export const NOTICE_ICONS: Record<ComposerNotice["icon"], React.ReactNode> = {
  bot: <BotIcon />,
  archived: <svg viewBox="0 0 24 24" width="14" height="14"><circle cx="12" cy="12" r="9"></circle><path d="m8.5 12 2.5 2.5 4.5-5"></path></svg>,
  compact: <svg viewBox="0 0 24 24" width="14" height="14"><path d="m4 14 6 0 0 6M20 10l-6 0 0-6M14 10l7-7M3 21l7-7"></path></svg>,
  agentation: <svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z"></path></svg>,
  offline: <svg viewBox="0 0 24 24" width="14" height="14"><path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M2 8.82a15 15 0 0 1 4.17-2.65M10.66 5c4.01-.36 8.14.9 11.34 3.76M16.85 11.25a10 10 0 0 1 2.22 1.68M5 13a10 10 0 0 1 5.24-2.76M12 20h.01"></path></svg>,
};
