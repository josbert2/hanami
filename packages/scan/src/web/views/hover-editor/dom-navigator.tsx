import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { DOM_NAVIGATOR_INDENT_PX } from "~web/constants";
import { editorCommands, signalEditorTarget } from "~web/state";
import { cn } from "~web/utils/helpers";

interface DomNodeRowProps {
  element: Element;
  depth: number;
  expandedElements: Set<Element>;
  selectedElement: Element | null;
  onToggle: (element: Element) => void;
}

const HIDDEN_TAG_NAMES = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "LINK", "META"]);
const MAX_CLASS_NAMES = 3;

const getVisibleChildren = (element: Element) =>
  Array.from(element.children).filter(
    (child) => !HIDDEN_TAG_NAMES.has(child.tagName) && child.id !== "react-scan-root",
  );

const getAncestors = (element: Element) => {
  const ancestors: Array<Element> = [];
  let currentElement = element.parentElement;
  while (currentElement && currentElement !== document.documentElement) {
    ancestors.push(currentElement);
    currentElement = currentElement.parentElement;
  }
  return ancestors;
};

const DomNodeRow = ({
  element,
  depth,
  expandedElements,
  selectedElement,
  onToggle,
}: DomNodeRowProps) => {
  const children = getVisibleChildren(element);
  const isExpanded = expandedElements.has(element);
  const isSelected = element === selectedElement;
  const classNames = Array.from(element.classList)
    .filter((className) => !className.startsWith("react-scan"))
    .slice(0, MAX_CLASS_NAMES);

  return (
    <>
      <div
        data-selected={isSelected ? "" : undefined}
        className={cn(
          "flex items-center gap-1 h-6 pr-2 rounded cursor-pointer whitespace-nowrap",
          isSelected ? "bg-white/[0.08]" : "hover:bg-white/5",
        )}
        style={{ paddingLeft: depth * DOM_NAVIGATOR_INDENT_PX + 4 }}
        onClick={() => editorCommands.selectElement(element)}
      >
        <button
          type="button"
          title={isExpanded ? "Contraer" : "Expandir"}
          onClick={(event) => {
            event.stopPropagation();
            onToggle(element);
          }}
          className={cn(
            "w-3.5 shrink-0 text-[#666] hover:text-white transition-transform",
            isExpanded && "rotate-90",
            children.length === 0 && "invisible",
          )}
        >
          ▸
        </button>
        <span className="text-[#c792ea]">{element.tagName.toLowerCase()}</span>
        {element.id && <span className="text-[#ffcb6b]">#{element.id}</span>}
        {classNames.length > 0 && (
          <span className="text-[#82aaff] truncate">.{classNames.join(".")}</span>
        )}
      </div>
      {isExpanded &&
        children.map((child, childIndex) => (
          <DomNodeRow
            key={childIndex}
            element={child}
            depth={depth + 1}
            expandedElements={expandedElements}
            selectedElement={selectedElement}
            onToggle={onToggle}
          />
        ))}
    </>
  );
};

export const DomNavigator = () => {
  const selectedElement = signalEditorTarget.value?.element ?? null;
  const expandedElements = useSignal<Set<Element>>(new Set([document.body]));
  const refList = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selectedElement) return;
    expandedElements.value = new Set([...expandedElements.peek(), ...getAncestors(selectedElement)]);
    requestAnimationFrame(() => {
      refList.current?.querySelector("[data-selected]")?.scrollIntoView({ block: "center" });
    });
  }, [selectedElement]);

  const toggleElement = (element: Element) => {
    const nextExpanded = new Set(expandedElements.value);
    if (nextExpanded.has(element)) nextExpanded.delete(element);
    else nextExpanded.add(element);
    expandedElements.value = nextExpanded;
  };

  return (
    <div ref={refList} className="overflow-x-auto text-[12px] leading-6">
      <DomNodeRow
        element={document.body}
        depth={0}
        expandedElements={expandedElements.value}
        selectedElement={selectedElement}
        onToggle={toggleElement}
      />
    </div>
  );
};
