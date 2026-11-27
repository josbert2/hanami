import type { ShellToken } from "./thread-types";
import { highlightShell } from "./utils/shell-steps";

const SHELL_CLASSES: Record<ShellToken["kind"], string> = { "": "", space: "", op: "sh-op", cmd: "sh-cmd", str: "sh-str", flag: "sh-flag", path: "sh-path" };

// Un comando con color: el programa, sus flags, rutas, textos entre comillas y los operadores entre comandos.
export const ShellCode = ({ command }: { command: string }) => (
  <>
    {highlightShell(command).map((token, index) =>
      SHELL_CLASSES[token.kind] ? (
        <span key={index} className={SHELL_CLASSES[token.kind]}>
          {token.text}
        </span>
      ) : (
        token.text
      ),
    )}
  </>
);
