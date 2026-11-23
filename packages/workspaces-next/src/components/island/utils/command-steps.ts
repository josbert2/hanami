// A Bash command the globe asks permission for, read as steps (variante 2 of manual-20261123-0005): each piece
// split on ; && || and newlines, with a plain-language label, and whether the whole thing only reads.

export interface CommandStep {
  label: string;
  code: string;
  isReadOnly: boolean;
}

export interface CommandPlan {
  // The folder of a leading `cd`, home shortened to ~.
  folder: string;
  steps: CommandStep[];
  isReadOnly: boolean;
}

const READ_COMMANDS = new Set([
  "cd", "ls", "cat", "head", "tail", "less", "grep", "rg", "find", "fd", "wc", "pwd", "echo", "printf", "stat", "du", "df",
  "which", "file", "tree", "jq", "sort", "uniq", "cut", "diff", "realpath", "basename", "dirname", "date", "env", "true",
]);
const READ_GIT = new Set(["status", "log", "diff", "show", "branch", "remote", "rev-parse", "ls-files", "blame", "describe"]);
// Writes to a file; stderr to /dev/null and fd merges don't.
const WRITE_REDIRECT = /(?:^|[^0-9&<>])>>?\s*(?!\/dev\/null|&)\S/;

const shortHome = (path: string) => path.replace(/^\/home\/[^/]+(?=\/|$)/, "~").replace(/^\$HOME(?=\/|$)/, "~");
const lastName = (path: string) => shortHome(path).replace(/\/+$/, "").split("/").pop() || path;
const unquote = (word: string) => word.replace(/^(['"])(.*)\1$/, "$2");
const wordsOf = (code: string): string[] => code.match(/"[^"]*"|'[^']*'|\S+/g) ?? [];

// Splits on top-level separators, keeping quotes and for/while/if … done/fi blocks whole.
const splitCommand = (command: string) => {
  const parts: string[] = [];
  let current = "";
  let quote = "";
  let depth = 0;
  for (let index = 0; index < command.length; index += 1) {
    const char = command[index];
    if (quote) {
      if (char === quote && command[index - 1] !== "\\") quote = "";
      current += char;
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      current += char;
      continue;
    }
    const rest = command.slice(index);
    const atWord = index === 0 || /[\s;&|(]/.test(command[index - 1] ?? "");
    if (atWord && /^(for|while|until|if|case)\b/.test(rest)) depth += 1;
    if (atWord && /^(done|fi|esac)\b/.test(rest)) depth = Math.max(0, depth - 1);
    const separator = depth ? null : rest.match(/^(&&|\|\||;|\n)/);
    if (separator) {
      parts.push(current);
      current = "";
      index += separator[0].length - 1;
      continue;
    }
    current += char;
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
};

const argsOf = (words: string[]) => words.slice(1).filter((word) => !word.startsWith("-") && !/^\d?>/.test(word) && word !== "/dev/null").map(unquote);

const labelOf = (code: string): string => {
  const loop = code.match(/^for\s+\w+\s+in\s+(.+?)\s*;?\s*do\b/);
  if (loop) return `Repetir para cada ${shortHome(loop[1] ?? "")}`;
  if (/^(while|until)\b/.test(code)) return "Repetir mientras se cumpla una condición";
  if (/^if\b/.test(code)) return "Comprobar una condición";
  const words = wordsOf(code);
  const [name, sub] = words;
  const target = code.match(/[^0-9&<>]>>?\s*(?!\/dev\/null|&)(\S+)/);
  if (target) return `Escribir en ${lastName(unquote(target[1] ?? ""))}`;
  const args = argsOf(words);
  const first = args[0] ? lastName(args[0]) : "";
  switch (name) {
    case "cd": return first ? `Entrar a ${first}` : "Volver a la carpeta personal";
    case "ls": return args.length ? `Listar ${args.map(lastName).join(", ")}` : "Listar archivos";
    case "cat": case "less": return first ? `Leer ${args.map(lastName).join(", ")}` : "Leer un archivo";
    case "head": return first ? `Leer el inicio de ${first}` : "Leer el inicio";
    case "tail": return first ? `Leer el final de ${first}` : "Leer el final";
    case "grep": case "rg": return first ? `Buscar «${first}»` : "Buscar texto";
    case "find": case "fd": return "Buscar archivos";
    case "wc": return "Contar líneas";
    case "pwd": return "Ver la carpeta actual";
    case "echo": case "printf": return "Mostrar un texto";
    case "rm": return first ? `Borrar ${first}` : "Borrar archivos";
    case "mv": return first ? `Mover ${first}` : "Mover archivos";
    case "cp": return first ? `Copiar ${first}` : "Copiar archivos";
    case "mkdir": return first ? `Crear la carpeta ${first}` : "Crear una carpeta";
    case "touch": return first ? `Crear ${first}` : "Crear un archivo";
    case "sed": return words.includes("-i") ? `Editar ${lastName(args.at(-1) ?? "un archivo")}` : `Leer líneas de ${lastName(args.at(-1) ?? "un archivo")}`;
    case "git": return sub === "status" ? "Ver el estado de git" : sub === "log" ? "Ver el historial de git" : sub === "diff" ? "Ver los cambios de git" : `git ${sub ?? ""}`.trim();
    case "npm": case "pnpm": case "bun": case "yarn":
      return sub === "install" || sub === "i" || sub === "add" ? "Instalar dependencias" : `Correr ${sub === "run" ? (words[2] ?? "un script") : (sub ?? name)}`;
    case "node": case "python": case "python3": case "bash": case "sh": return first ? `Correr ${first}` : `Correr ${name}`;
    case "curl": case "wget": return "Pedir una URL";
    default: return name ?? code;
  }
};

const isReadOnlyCode = (code: string): boolean => {
  if (WRITE_REDIRECT.test(code)) return false;
  const loop = code.match(/^(?:for|while|until)\b.*?\bdo\b([\s\S]*)\bdone\b/);
  if (loop) return splitCommand(loop[1] ?? "").every(isReadOnlyCode);
  return code.split(/\s*\|\s*/).every((piece) => {
    const [name, sub] = piece.split(/\s+/);
    if (name === "git") return READ_GIT.has(sub ?? "");
    if (name === "sed") return !/\s-i\b/.test(piece);
    return READ_COMMANDS.has(name ?? "");
  });
};

export const commandPlan = (command: string): CommandPlan => {
  const steps = splitCommand(command).map((code) => ({ code, label: labelOf(code), isReadOnly: isReadOnlyCode(code) }));
  const cd = steps[0]?.code.match(/^cd\s+(\S+)/);
  return { folder: cd ? shortHome(unquote(cd[1] ?? "")) : "", steps, isReadOnly: steps.length > 0 && steps.every((step) => step.isReadOnly) };
};
