export const describeElement = (element: Element) =>
  `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ""}${Array.from(element.classList)
    .slice(0, 2)
    .map((className) => `.${className}`)
    .join("")}`;
