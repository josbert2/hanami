import { SendIcon, StopIcon } from "./composer-icons";

// One action button: it sends while idle and stops the run while Claude works.
export const SendButton = ({ isRunning }: { isRunning: boolean }) => (
  <button type="submit" className="send" id="send" data-mode={isRunning ? "stop" : "send"} aria-label={isRunning ? "Detener" : "Enviar"}>
    <SendIcon />
    <StopIcon />
  </button>
);
