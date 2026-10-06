import { type RefObject, useLayoutEffect, useRef } from "react";

// Markdown output goes in front of the React-rendered children (the answer's meta row), so the message keeps the
// legacy shape: the blocks, then the meta, in the same element.
export const useMarkdownPrefix = (elementRef: RefObject<HTMLElement | null>, html: string, afterInsert?: (element: HTMLElement) => void) => {
  const insertedRef = useRef<ChildNode[]>([]);
  const afterInsertRef = useRef(afterInsert);
  useLayoutEffect(() => {
    afterInsertRef.current = afterInsert;
  });
  useLayoutEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    for (const node of insertedRef.current) node.remove();
    const template = document.createElement("template");
    template.innerHTML = html;
    const nodes = [...template.content.childNodes];
    element.prepend(...nodes);
    insertedRef.current = nodes;
    afterInsertRef.current?.(element);
  }, [elementRef, html]);
};
