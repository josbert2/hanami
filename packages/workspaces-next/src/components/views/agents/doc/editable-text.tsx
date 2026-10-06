import {
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  useLayoutEffect,
  useRef,
} from "react";

type EditableTag = "span" | "h1" | "p" | "div";

interface EditableTextProps extends HTMLAttributes<HTMLElement> {
  as?: EditableTag;
  value: string;
  onCommit?: (text: string, element: HTMLElement) => void;
  isEnterBlur?: boolean;
  [dataAttribute: `data-${string}`]: string | boolean | undefined;
}

// contenteditable stays uncontrolled: React never rewrites the text while you type in it, only when it changes
// elsewhere and the field isn't focused.
export const EditableText = ({
  as: Tag = "span",
  value,
  onCommit,
  isEnterBlur = false,
  onKeyDown,
  onBlur,
  ...rest
}: EditableTextProps) => {
  const elementRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const element = elementRef.current;
    if (element && element !== document.activeElement && element.textContent !== value)
      element.textContent = value;
  }, [value]);
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (isEnterBlur && event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur();
    }
    onKeyDown?.(event);
  };
  return (
    <Tag
      ref={(element: HTMLElement | null) => {
        elementRef.current = element;
      }}
      contentEditable="plaintext-only"
      spellCheck={false}
      suppressContentEditableWarning
      onKeyDown={handleKeyDown}
      onBlur={(event: FocusEvent<HTMLElement>) => {
        onCommit?.(event.currentTarget.innerText.trim(), event.currentTarget);
        onBlur?.(event);
      }}
      {...rest}
    />
  );
};
