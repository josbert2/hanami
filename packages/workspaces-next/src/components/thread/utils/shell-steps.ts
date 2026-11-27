import type { ShellToken } from "../thread-types";

const READ_ONLY_COMMANDS = new Set(["grep", "rg", "ls", "cat", "head", "tail", "less", "find", "wc", "pwd", "echo", "printf", "tr", "sort", "uniq", "cut", "awk", "jq", "groups", "id", "whoami", "which", "type", "file", "stat", "du", "df", "date", "env", "printenv", "uname", "tree", "realpath", "dirname", "basename", "test", "[", "true", "diff", "cmp", "sha256sum", "md5sum", "nproc", "free", "ps", "lsof", "node", "python3"]);
const READ_ONLY_GIT = new Set(["status", "log", "diff", "show", "branch", "remote", "rev-parse", "ls-files", "blame", "describe", "tag", "config"]);
// Quoted strings, the operators between commands (&&, ||, |, ;), spaces and words; «2>&1» stays one word.
const SHELL_TOKEN = /'[^']*'|"(?:\\.|[^"])*"|&&|\|\||[|;]|\s+|(?:[^\s|;&'"]|&(?!&)|'[^']*'|"(?:\\.|[^"])*")+/g;

export const splitShellSteps = (command: string) => {
  const steps: string[] = [];
  let current = "";
  let quote = "";
  for (let index = 0; index < command.length; index += 1) {
    const character = command[index] ?? "";
    if (quote) {
      current += character;
      if (character === quote) quote = "";
      continue;
    }
    if (character === "'" || character === '"') {
      quote = character;
      current += character;
      continue;
    }
    const pair = command.slice(index, index + 2);
    if (character === ";" || character === "\n" || pair === "&&" || pair === "||") {
      if (current.trim()) steps.push(current.trim());
      current = "";
      if (pair === "&&" || pair === "||") index += 1;
      continue;
    }
    current += character;
  }
  if (current.trim()) steps.push(current.trim());
  return steps;
};

const shellPipeParts = (step: string) => {
  const parts: string[][] = [[]];
  for (const token of step.match(SHELL_TOKEN) ?? []) {
    if (token === "|") parts.push([]);
    else if (!/^\s+$/.test(token)) parts.at(-1)?.push(token);
  }
  return parts.filter((words) => words.length);
};

export const isReadOnlyStep = (step: string) => {
  const unquoted = step.replace(/'[^']*'|"(?:\\.|[^"])*"/g, "").replace(/2>\s*\/dev\/null|2>&1|>\s*\/dev\/null/g, "");
  if (/>/.test(unquoted)) return false;
  return shellPipeParts(step).every((words) => {
    const [name = "", sub = ""] = words;
    if (name === "sed") return !words.some((word) => /^-[a-zA-Z]*i/.test(word));
    if (name === "git") return READ_ONLY_GIT.has(sub);
    if (name === "node" || name === "python3") return words.includes("--version") || words.includes("-v");
    return READ_ONLY_COMMANDS.has(name);
  });
};

export const highlightShell = (step: string): ShellToken[] => {
  let expectCommand = true;
  return (step.match(SHELL_TOKEN) ?? []).map((token): ShellToken => {
    if (/^\s+$/.test(token)) return { text: token, kind: "space" };
    if (token === "|" || token === "&&" || token === "||" || token === ";") {
      expectCommand = true;
      return { text: token, kind: "op" };
    }
    if (expectCommand) {
      expectCommand = false;
      return { text: token, kind: "cmd" };
    }
    if (/^['"]/.test(token)) return { text: token, kind: "str" };
    if (/^-{1,2}[\w-]/.test(token)) return { text: token, kind: "flag" };
    if (/[/.]/.test(token) && !/^\d+$/.test(token)) return { text: token, kind: "path" };
    return { text: token, kind: "" };
  });
};

// Where the command sends its output, when it writes it to a file instead of the screen.
export const outputTarget = (steps: string[]) => {
  for (const step of steps) {
    const unquoted = step.replace(/'[^']*'|"(?:\\.|[^"])*"/g, "");
    const target = unquoted.match(/(?:^|\s)(?:1|&)?>>?\s*([^\s&|;]+)/)?.[1];
    if (target && target !== "/dev/null") return target.replace(/^\/home\/[^/]+/, "~");
  }
  return "";
};
