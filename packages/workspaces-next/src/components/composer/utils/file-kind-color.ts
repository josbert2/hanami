const FILE_KINDS = [
  { pattern: /\.pdf$/i, color: "var(--red)" },
  { pattern: /\.(xlsx?|csv|numbers|ods)$/i, color: "var(--green)" },
  { pattern: /\.(pptx?|key|odp)$/i, color: "#a78bfa" },
  { pattern: /\.(m?[jt]sx?|json|css|html|py|php|rb|go|rs|sql|sh|ya?ml|toml)$/i, color: "var(--cyan)" },
  { pattern: /\.(docx?|md|txt|rtf|pages|odt)$/i, color: "var(--indigo-soft)" },
  { pattern: /\.(mp4|mov|webm|mkv|mp3|wav|m4a|ogg)$/i, color: "#f472b6" },
  { pattern: /\.(zip|tar|gz|tgz|rar|7z)$/i, color: "var(--amber)" },
];

export const fileKindColor = (name: string) => FILE_KINDS.find((candidate) => candidate.pattern.test(name))?.color ?? "var(--dim)";
