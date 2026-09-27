import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { Icon } from "~web/components/icon";
import type { AppliedStyles, StyleDeclaration } from "~web/utils/get-applied-styles";
import { cn } from "~web/utils/helpers";
import { type EditScope, applyStyleEdit, getStyleEdits } from "~web/utils/style-edits";
import { ColorSwatchButton } from "./color-swatch-button";

interface CodeEditorProps {
  element: HTMLElement;
  appliedStyles: AppliedStyles;
}

interface CodeBlockProps {
  element: HTMLElement;
  media: string | null;
  declarations: Array<StyleDeclaration>;
  changedProperties: Set<string>;
}

interface CodeLineProps {
  lineNumber: number;
  declaration: StyleDeclaration;
  isChanged: boolean;
  isDisabled: boolean;
  onToggle: () => void;
  onValueChange: (value: string) => void;
}

interface HighlightedValueProps {
  value: string;
  onValueChange: (value: string) => void;
}

interface NumberTokenProps {
  text: string;
}

interface NewDeclarationRowProps {
  onAdd: (declaration: StyleDeclaration) => void;
}

interface MediaBoxProps {
  media: string;
  children: ComponentChildren;
}

interface ValueToken {
  kind: "color" | "number" | "function" | "text";
  text: string;
}

const DISABLED_VALUE = "revert";
const CODE_BORDER = "1px solid #222";
const VALUE_TOKEN_PATTERN =
  /(#[0-9a-f]{3,8}\b|(?:rgba?|hsla?)\([^)]*\)|[a-z-]+(?=\()|-?\d*\.?\d+[a-z%]*|[^\s#\d(),-][^\s#(),]*|[\s(),]+|.)/gi;
const COLOR_TOKEN_PATTERN = /^(#[0-9a-f]{3,8}|(?:rgba?|hsla?)\(.*\))$/i;
const NUMBER_TOKEN_PATTERN = /^-?\d*\.?\d+[a-z%]*$/i;
const NUMBER_PARTS_PATTERN = /^(-?\d*\.?\d+)([a-z%]*)$/i;
const FUNCTION_TOKEN_PATTERN = /^[a-z-]+$/i;

const tokenizeValue = (value: string): Array<ValueToken> =>
  (value.match(VALUE_TOKEN_PATTERN) ?? []).map((tokenText, tokenIndex, tokens) => {
    if (COLOR_TOKEN_PATTERN.test(tokenText)) return { kind: "color", text: tokenText };
    if (NUMBER_TOKEN_PATTERN.test(tokenText)) return { kind: "number", text: tokenText };
    if (FUNCTION_TOKEN_PATTERN.test(tokenText) && tokens[tokenIndex + 1]?.startsWith("(")) {
      return { kind: "function", text: tokenText };
    }
    return { kind: "text", text: tokenText };
  });

const NumberToken = ({ text }: NumberTokenProps) => {
  const [, number, unit] = text.match(NUMBER_PARTS_PATTERN) ?? [text, text, ""];
  return (
    <>
      <span className="text-[#f78c6c]">{number}</span>
      {unit && <span className="text-[#89ddff]">{unit}</span>}
    </>
  );
};

const HighlightedValue = ({ value, onValueChange }: HighlightedValueProps) => {
  let characterOffset = 0;
  return (
    <>
      {tokenizeValue(value).map((token, tokenIndex) => {
        const tokenStart = characterOffset;
        characterOffset += token.text.length;
        if (token.kind === "color") {
          return (
            <span key={tokenIndex} className="inline-flex items-center gap-1 align-middle">
              <ColorSwatchButton
                value={token.text}
                swatchSize={11}
                onChange={(nextColor) =>
                  onValueChange(
                    value.slice(0, tokenStart) +
                      nextColor +
                      value.slice(tokenStart + token.text.length),
                  )
                }
              />
              <span className="text-[#c3e88d]">{token.text}</span>
            </span>
          );
        }
        if (token.kind === "number") return <NumberToken key={tokenIndex} text={token.text} />;
        return (
          <span
            key={tokenIndex}
            className={token.kind === "function" ? "text-[#82aaff]" : "text-[#d4d4d4]"}
          >
            {token.text}
          </span>
        );
      })}
    </>
  );
};

const CodeLine = ({
  lineNumber,
  declaration,
  isChanged,
  isDisabled,
  onToggle,
  onValueChange,
}: CodeLineProps) => {
  const isEditing = useSignal(false);
  const draftValue = useSignal(declaration.value);

  const commit = () => {
    isEditing.value = false;
    const nextValue = draftValue.value.trim();
    if (nextValue && nextValue !== declaration.value) onValueChange(nextValue);
  };

  return (
    <div className="flex items-start min-h-6 hover:bg-white/[0.03]">
      <span className="w-7 shrink-0 pr-2 text-right text-[#666] select-none leading-6">
        {lineNumber}
      </span>
      <span
        className={cn("w-[3px] shrink-0 self-stretch", isChanged && "bg-[#3ecf8e]")}
        title={isChanged ? "Modificada" : undefined}
      />
      <span className="flex items-center h-6 px-1.5 shrink-0">
        <input
          type="checkbox"
          checked={!isDisabled}
          onChange={onToggle}
          title={isDisabled ? "Activar declaración" : "Desactivar declaración"}
          className="w-3 h-3 accent-[#8e61e3] cursor-pointer"
        />
      </span>
      <div
        className={cn(
          "flex-1 min-w-0 pr-2 leading-6 break-words",
          isDisabled && "opacity-40 line-through",
        )}
      >
        <span className="text-[#c792ea]">{declaration.property}</span>
        <span className="text-[#666]">: </span>
        {isEditing.value ? (
          <input
            value={draftValue.value}
            onInput={(event) => {
              draftValue.value = event.currentTarget.value;
            }}
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.key === "Enter") commit();
              if (event.key === "Escape") isEditing.value = false;
            }}
            onBlur={commit}
            ref={(inputElement) => inputElement?.focus()}
            className="w-[calc(100%-2rem)] px-1 rounded bg-[#141414] text-white outline-none"
            style={{ border: "1px solid #8e61e3" }}
          />
        ) : (
          <span
            role="button"
            tabIndex={0}
            title="Click para editar"
            onClick={(event) => {
              if (event.target instanceof Element && event.target.closest("button")) return;
              draftValue.value = declaration.value;
              isEditing.value = true;
            }}
            className="cursor-text rounded hover:bg-white/5"
          >
            <HighlightedValue value={declaration.value} onValueChange={onValueChange} />
          </span>
        )}
        <span className="text-[#666]">;</span>
      </div>
    </div>
  );
};

const NewDeclarationRow = ({ onAdd }: NewDeclarationRowProps) => {
  const isAdding = useSignal(false);
  const property = useSignal("");
  const value = useSignal("");
  const refPropertyInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isAdding.value) refPropertyInput.current?.focus();
  }, [isAdding.value]);

  const commit = () => {
    if (property.value.trim() && value.value.trim()) {
      onAdd({ property: property.value.trim(), value: value.value.trim() });
    }
    property.value = "";
    value.value = "";
    isAdding.value = false;
  };

  if (!isAdding.value) {
    return (
      <button
        type="button"
        onClick={() => {
          isAdding.value = true;
        }}
        className="flex items-center gap-1.5 h-6 pl-10 text-[#888] hover:text-white"
      >
        <Icon name="icon-plus" size={10} />
        Agregar propiedad
      </button>
    );
  }

  const handleKeyDown = (event: KeyboardEvent) => {
    event.stopPropagation();
    if (event.key === "Enter") commit();
    if (event.key === "Escape") isAdding.value = false;
  };

  return (
    <div className="flex items-center gap-1 h-7 pl-10 pr-2">
      <input
        value={property.value}
        placeholder="propiedad"
        onInput={(event) => {
          property.value = event.currentTarget.value;
        }}
        onKeyDown={handleKeyDown}
        ref={refPropertyInput}
        className="w-28 px-1 rounded bg-[#141414] text-[#c792ea] outline-none placeholder:text-[#555]"
        style={{ border: "1px solid #333" }}
      />
      <span className="text-[#666]">:</span>
      <input
        value={value.value}
        placeholder="valor"
        onInput={(event) => {
          value.value = event.currentTarget.value;
        }}
        onKeyDown={handleKeyDown}
        className="flex-1 min-w-0 px-1 rounded bg-[#141414] text-white outline-none placeholder:text-[#555]"
        style={{ border: "1px solid #333" }}
      />
    </div>
  );
};

const CodeBlock = ({ element, media, declarations, changedProperties }: CodeBlockProps) => {
  const disabledValues = useSignal<Record<string, string>>({});
  const scope: EditScope = { media, state: null };
  const disabledOnlyLines = Object.entries(disabledValues.value)
    .filter(([property]) => !declarations.some((declaration) => declaration.property === property))
    .map(([property, value]) => ({ property, value }));
  const lines = [...declarations, ...disabledOnlyLines];

  const toggleDeclaration = (declaration: StyleDeclaration) => {
    const savedValue = disabledValues.value[declaration.property];
    if (savedValue !== undefined) {
      const { [declaration.property]: _restoredValue, ...stillDisabled } = disabledValues.value;
      disabledValues.value = stillDisabled;
      applyStyleEdit(element, declaration.property, savedValue, scope);
      return;
    }
    disabledValues.value = { ...disabledValues.value, [declaration.property]: declaration.value };
    applyStyleEdit(element, declaration.property, DISABLED_VALUE, scope);
  };

  return (
    <div className="flex flex-col py-1 font-mono text-[12px]">
      {lines.map((declaration, lineIndex) => {
        const savedValue = disabledValues.value[declaration.property];
        const isDisabled = savedValue !== undefined;
        return (
          <CodeLine
            key={declaration.property}
            lineNumber={lineIndex + 1}
            declaration={
              isDisabled ? { property: declaration.property, value: savedValue } : declaration
            }
            isChanged={changedProperties.has(declaration.property)}
            isDisabled={isDisabled}
            onToggle={() => toggleDeclaration(declaration)}
            onValueChange={(nextValue) =>
              applyStyleEdit(element, declaration.property, nextValue, scope)
            }
          />
        );
      })}
      <NewDeclarationRow
        onAdd={(declaration) =>
          applyStyleEdit(element, declaration.property, declaration.value, scope)
        }
      />
    </div>
  );
};

const MediaBox = ({ media, children }: MediaBoxProps) => {
  const isActive = window.matchMedia(media).matches;
  return (
    <div className="mt-3 rounded bg-[#0f0f0f] overflow-hidden" style={{ border: CODE_BORDER }}>
      <div
        className="flex items-start gap-2 px-2.5 py-1.5 text-[11px]"
        style={{ borderBottom: "1px solid #1a1a1a" }}
      >
        <span
          className="w-1.5 h-1.5 mt-[5px] shrink-0 rounded-full"
          style={{ background: isActive ? "#3ecf8e" : "#555" }}
          title={isActive ? "Aplica al ancho actual" : "No aplica al ancho actual"}
        />
        <span className="break-words text-[#89ddff]">@media {media.replace(/^@media\s+/i, "")}</span>
      </div>
      {children}
    </div>
  );
};

export const CodeEditor = ({ element, appliedStyles }: CodeEditorProps) => {
  const elementEdits = getStyleEdits().filter((styleEdit) => styleEdit.element === element);
  const changedPropertiesFor = (media: string | null) =>
    new Set(
      elementEdits
        .filter((styleEdit) => (styleEdit.media ?? null) === media && !styleEdit.state)
        .map((styleEdit) => styleEdit.property),
    );

  return (
    <div className="flex flex-col">
      <div className="rounded bg-[#0f0f0f] overflow-hidden" style={{ border: CODE_BORDER }}>
        <CodeBlock
          element={element}
          media={null}
          declarations={appliedStyles.declarations}
          changedProperties={changedPropertiesFor(null)}
        />
      </div>
      {appliedStyles.mediaBlocks.map((mediaBlock) => (
        <MediaBox key={mediaBlock.condition} media={mediaBlock.condition}>
          <CodeBlock
            element={element}
            media={mediaBlock.condition}
            declarations={mediaBlock.declarations}
            changedProperties={changedPropertiesFor(mediaBlock.condition)}
          />
        </MediaBox>
      ))}
    </div>
  );
};
