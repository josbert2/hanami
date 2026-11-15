import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import type { JSX } from "react";

const NODE_ICONS: Record<string, () => JSX.Element> = {
  workspace: () => <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>,
  instructions: () => (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
      <path d="M14 2v6h6M8 13h8M8 17h5"></path>
    </>
  ),
  memory: () => (
    <>
      <path d="M12 5a3 3 0 1 0-5.99.13 4 4 0 0 0-2.53 5.77 4 4 0 0 0 .55 6.85A4 4 0 1 0 12 18z"></path>
      <path d="M12 5a3 3 0 1 1 5.99.13 4 4 0 0 1 2.53 5.77 4 4 0 0 1-.55 6.85A4 4 0 1 1 12 18z"></path>
    </>
  ),
  skills: () => <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z"></path>,
  commands: () => <path d="M7 21 17 3"></path>,
  agents: () => (
    <>
      <rect x="4" y="8" width="16" height="12" rx="3"></rect>
      <path d="M12 8V4M9 13h.01M15 13h.01M9 17h6"></path>
    </>
  ),
  apps: () => <path d="M12 22v-5M9 8V2M15 8V2M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8z"></path>,
  hooks: () => <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"></path>,
  more: () => (
    <>
      <circle cx="5" cy="12" r="1.5"></circle>
      <circle cx="12" cy="12" r="1.5"></circle>
      <circle cx="19" cy="12" r="1.5"></circle>
    </>
  ),
};

export const NodeIcon = ({ name }: { name: string | undefined }) => {
  const Paths = (name ? NODE_ICONS[name] : undefined) ?? NODE_ICONS.more;
  return <svg viewBox="0 0 24 24" width="15" height="15">{Paths ? <Paths /> : null}</svg>;
};

export const PlusIcon = ({ sizePx }: { sizePx: number }) => (
  <svg viewBox="0 0 24 24" width={sizePx} height={sizePx}>
    <path d="M12 5v14M5 12h14"></path>
  </svg>
);

export const CloseIcon = () => (
  <svg fill="none" viewBox="0 0 14 14" width="14" height="14">
    {CLOSE_X_PATHS}
  </svg>
);

export const SelectToolIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15">
    <path d="m4 4 7 17 2.5-7.5L21 11z"></path>
  </svg>
);

export const HandToolIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15">
    <path d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8"></path>
    <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"></path>
  </svg>
);

export const MinusIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15">
    <path d="M5 12h14"></path>
  </svg>
);

export const UndoIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15">
    <path d="M9 14 4 9l5-5"></path>
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"></path>
  </svg>
);

export const RedoIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15">
    <path d="m15 14 5-5-5-5"></path>
    <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"></path>
  </svg>
);

export const LockIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15">
    <rect x="4" y="11" width="16" height="10" rx="2"></rect>
    <path d="M8 11V7a4 4 0 0 1 8 0v4"></path>
  </svg>
);

export const ResetIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15">
    <path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6"></path>
  </svg>
);

export const ChevronIcon = () => (
  <svg viewBox="0 0 24 24" width="12" height="12">
    <path d="m6 9 6 6 6-6"></path>
  </svg>
);

export const CheckIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14">
    <path d="M5 12.5 10 17 19 7"></path>
  </svg>
);
