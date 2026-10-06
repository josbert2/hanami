// Turns a fragment of the legacy index.html into JSX, so a ported view keeps exactly the same markup.
//   node scripts/html-to-jsx.mjs <selector-start-line> <end-line> <ComponentName> <output.tsx> [slots.json]
// slots.json maps element ids to components that replace them: { "settings-sync": "SyncSettingsCard" }, and whole
// settings groups by their title: { "group:Temas": "ThemesGroup@./appearance/themes-group" } (the component gets
// isSectionShown and renders the <section> itself). "Name@path" sets the import path; without it, ./kebab-name.
// Elements with data-settings-section / data-settings-nav get their visibility and current state from props.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const parse5 = require(require.resolve("parse5", { paths: [new URL("../../../node_modules/.pnpm/parse5@7.3.0/node_modules", import.meta.url).pathname] }));

const [startLine, endLine, componentName, outputFile, slotsFile] = process.argv.slice(2);
const legacyHtml = readFileSync(new URL("../../workspaces/ui/index.html", import.meta.url), "utf8").split("\n");
const fragment = parse5.parseFragment(legacyHtml.slice(Number(startLine) - 1, Number(endLine)).join("\n"));
const slots = slotsFile ? JSON.parse(readFileSync(slotsFile, "utf8")) : {};

const RENAMES = { class: "className", for: "htmlFor", tabindex: "tabIndex", maxlength: "maxLength", minlength: "minLength", autocomplete: "autoComplete", readonly: "readOnly", spellcheck: "spellCheck", autofocus: "autoFocus", contenteditable: "contentEditable", crossorigin: "crossOrigin", enterkeyhint: "enterKeyHint", inputmode: "inputMode", colspan: "colSpan", rowspan: "rowSpan", "xlink:href": "xlinkHref", srcset: "srcSet" };
const BOOLEANS = new Set(["disabled", "required", "multiple", "open", "readonly", "autofocus", "novalidate"]);
const NUMERIC = new Set(["maxLength", "minLength", "tabIndex", "colSpan", "rowSpan", "rows", "cols", "size", "span"]);
const VOID = new Set(["input", "img", "br", "hr", "meta", "link", "source", "col", "area", "wbr"]);
const usedSlots = new Map();
const useSlot = (slot) => {
  const [name, path] = slot.split("@");
  usedSlots.set(name, path ?? `./${name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase()}`);
  return name;
};
const usesCurrent = { section: false, nav: false };

const camel = (name) => name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
const attrName = (name) => RENAMES[name] ?? (name.startsWith("aria-") || name.startsWith("data-") ? name : name.includes("-") ? camel(name) : name);
const styleObject = (css) =>
  `{{ ${css
    .split(";")
    .map((rule) => rule.trim())
    .filter(Boolean)
    .map((rule) => {
      const [property, ...rest] = rule.split(":");
      const value = rest.join(":").trim();
      const key = property.trim().startsWith("--") ? JSON.stringify(property.trim()) : camel(property.trim());
      return `${key}: ${JSON.stringify(value)}`;
    })
    .join(", ")} }}`;
const escapeText = (text) => text.replace(/[{}<>]/g, (character) => `{${JSON.stringify(character)}}`);

const attributes = (node) => {
  const parts = [];
  for (const { name, value } of node.attrs) {
    if (name === "hidden" && node.attrs.some((attr) => attr.name === "data-settings-section")) continue;
    if (name === "data-settings-section") {
      usesCurrent.section = true;
      parts.push(`data-settings-section="${value}" hidden={!isSectionShown("${value}")}`);
      continue;
    }
    if (name === "data-settings-nav") {
      usesCurrent.nav = true;
      parts.push(`data-settings-nav="${value}"`);
      continue;
    }
    if (name === "aria-current" && node.attrs.some((attr) => attr.name === "data-settings-nav")) {
      const nav = node.attrs.find((attr) => attr.name === "data-settings-nav").value;
      parts.push(`aria-current={isNavCurrent("${nav}")}`);
      continue;
    }
    if (name === "style") {
      parts.push(`style=${styleObject(value)}`);
      continue;
    }
    if (name === "checked") {
      parts.push("defaultChecked");
      continue;
    }
    if (name === "selected") continue;
    if (name === "value" && ["input", "textarea"].includes(node.nodeName)) {
      parts.push(`defaultValue=${JSON.stringify(value)}`);
      continue;
    }
    if (name === "hidden") {
      parts.push("hidden");
      continue;
    }
    if (BOOLEANS.has(name) && value === "") {
      parts.push(attrName(name));
      continue;
    }
    if (NUMERIC.has(attrName(name)) && /^-?\d+$/.test(value)) {
      parts.push(`${attrName(name)}={${value}}`);
      continue;
    }
    parts.push(`${attrName(name)}=${JSON.stringify(value)}`);
  }
  if (node.nodeName === "select") {
    const selected = node.childNodes.find((child) => child.attrs?.some((attr) => attr.name === "selected"));
    const value = selected?.attrs.find((attr) => attr.name === "value")?.value;
    if (value !== undefined) parts.push(`defaultValue=${JSON.stringify(value)}`);
  }
  return parts.length ? ` ${parts.join(" ")}` : "";
};

// A group's title is its <h2>, directly or inside .settings-group-head.
const titleOf = (node) => {
  const head = node.childNodes.find((child) => child.attrs?.some((attr) => attr.name === "class" && attr.value.split(" ").includes("settings-group-head")));
  const heading = node.childNodes.find((child) => child.tagName === "h2") ?? head?.childNodes.find((child) => child.tagName === "h2");
  return heading?.childNodes.map((child) => child.value ?? "").join("").trim() ?? null;
};

// JSX drops whitespace at line breaks, so text that starts or ends with a space (and the space between two inline
// elements on one line) goes in as a string literal; <pre> keeps its text exactly.
const renderText = (node, indent, isInPre) => {
  if (isInPre) return `${indent}{${JSON.stringify(node.value)}}`;
  const text = node.value.replace(/\s+/g, " ");
  if (!text.trim()) return node.value.includes("\n") ? "" : `${indent}{" "}`;
  return text.trim() === text ? `${indent}${escapeText(text)}` : `${indent}{${JSON.stringify(text)}}`;
};

const render = (node, depth, isInPre = false) => {
  const indent = "  ".repeat(depth);
  if (node.nodeName === "#text") return renderText(node, indent, isInPre);
  if (node.nodeName === "#comment") return `${indent}{/* ${node.data.trim().replace(/\*\//g, "* /")} */}`;
  const id = node.attrs?.find((attr) => attr.name === "id")?.value;
  if (id && slots[id]) return `${indent}<${useSlot(slots[id])} />`;
  const groupTitle = node.attrs?.some((attr) => attr.name === "data-settings-section") ? titleOf(node) : null;
  if (groupTitle && slots[`group:${groupTitle}`]) {
    usesCurrent.section = true;
    return `${indent}<${useSlot(slots[`group:${groupTitle}`])} isSectionShown={isSectionShown} />`;
  }
  const tag = node.tagName;
  const children = (tag === "template" ? node.content.childNodes : node.childNodes) ?? [];
  if (VOID.has(tag)) return `${indent}<${tag}${attributes(node)} />`;
  if (tag === "textarea") {
    const text = children.map((child) => child.value ?? "").join("");
    return `${indent}<textarea${attributes(node)}${text ? ` defaultValue=${JSON.stringify(text)}` : ""} />`;
  }
  const inner = children.map((child) => render(child, depth + 1, isInPre || tag === "pre")).filter(Boolean);
  if (!inner.length) return `${indent}<${tag}${attributes(node)} />`;
  return `${indent}<${tag}${attributes(node)}>\n${inner.join("\n")}\n${indent}</${tag}>`;
};

const body = fragment.childNodes.map((node) => render(node, 2)).filter(Boolean).join("\n");
const props = [usesCurrent.section && "isSectionShown", usesCurrent.nav && "isNavCurrent"].filter(Boolean);
const imports = [...usedSlots].sort(([first], [second]) => first.localeCompare(second)).map(([name, path]) => `import { ${name} } from "${path}";`);
writeFileSync(
  outputFile,
  `// Generated from the legacy index.html by scripts/html-to-jsx.mjs — same markup as the legacy UI. Regenerate, don't edit by hand.
${imports.join("\n")}${imports.length ? "\n" : ""}
interface ${componentName}Props {
${props.map((prop) => `  ${prop}: (key: string) => boolean;`).join("\n")}
}

export const ${componentName} = ({ ${props.join(", ")} }: ${componentName}Props) => (
  <>
${body}
  </>
);
`,
);
console.log(`${componentName}: ${body.split("\n").length} líneas, ${usedSlots.size} componentes enchufados`);
