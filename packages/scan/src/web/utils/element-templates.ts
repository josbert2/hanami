export interface ElementTemplate {
  id: string;
  label: string;
  description: string;
  create: () => HTMLElement;
}

const PLACEHOLDER_IMAGE =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='140'><rect width='100%' height='100%' fill='%23e5e5e5'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='%23999' font-family='sans-serif' font-size='14'>Imagen</text></svg>";

const createElement = (tagName: string, textContent: string, styles: Partial<CSSStyleDeclaration> = {}) => {
  const element = document.createElement(tagName);
  element.textContent = textContent;
  Object.assign(element.style, styles);
  return element;
};

const createStack = (flexDirection: string) => {
  const stack = createElement("div", "", {
    display: "flex",
    flexDirection,
    gap: "8px",
    padding: "12px",
    minHeight: "48px",
    outline: "1px dashed #a3a3a3",
  });
  stack.append(createElement("div", "Elemento 1"), createElement("div", "Elemento 2"));
  return stack;
};

export const ELEMENT_TEMPLATES: Array<ElementTemplate> = [
  {
    id: "container",
    label: "Contenedor",
    description: "div vacío para agrupar",
    create: () => createElement("div", "", { padding: "16px", minHeight: "48px", outline: "1px dashed #a3a3a3" }),
  },
  { id: "row", label: "Fila", description: "div flex horizontal", create: () => createStack("row") },
  { id: "column", label: "Columna", description: "div flex vertical", create: () => createStack("column") },
  { id: "h1", label: "Título 1", description: "h1", create: () => createElement("h1", "Nuevo título") },
  { id: "h2", label: "Título 2", description: "h2", create: () => createElement("h2", "Nuevo subtítulo") },
  { id: "h3", label: "Título 3", description: "h3", create: () => createElement("h3", "Nuevo encabezado") },
  { id: "p", label: "Párrafo", description: "p", create: () => createElement("p", "Nuevo párrafo de texto.") },
  { id: "span", label: "Texto", description: "span en línea", create: () => createElement("span", "Texto") },
  {
    id: "a",
    label: "Enlace",
    description: "a con href",
    create: () => {
      const link = createElement("a", "Nuevo enlace");
      link.setAttribute("href", "#");
      return link;
    },
  },
  {
    id: "button",
    label: "Botón",
    description: "button",
    create: () => createElement("button", "Botón", { padding: "8px 16px", cursor: "pointer" }),
  },
  {
    id: "img",
    label: "Imagen",
    description: "img de ejemplo",
    create: () => {
      const image = createElement("img", "", { maxWidth: "100%", display: "block" });
      image.setAttribute("src", PLACEHOLDER_IMAGE);
      image.setAttribute("alt", "");
      return image;
    },
  },
  {
    id: "input",
    label: "Campo de texto",
    description: "input type=text",
    create: () => {
      const input = createElement("input", "", { padding: "8px" });
      input.setAttribute("type", "text");
      input.setAttribute("placeholder", "Escribe aquí");
      return input;
    },
  },
  {
    id: "ul",
    label: "Lista",
    description: "ul con 3 ítems",
    create: () => {
      const list = createElement("ul", "");
      list.append(createElement("li", "Ítem 1"), createElement("li", "Ítem 2"), createElement("li", "Ítem 3"));
      return list;
    },
  },
];
