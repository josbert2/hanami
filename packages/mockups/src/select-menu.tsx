import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { SEARCH_THRESHOLD } from "./constants";
import { CheckIcon, SearchIcon } from "./icons";
import { Popover, usePopover } from "./popover";
import type { MenuOption } from "./types";

interface OptionListProps {
  label: string;
  options: MenuOption[];
  isSelected: (id: string) => boolean;
  onPick: (id: string) => void;
  isMultiple?: boolean;
  hasSearch: boolean;
  searchPlaceholder?: string;
  emptyText: string;
  isLoading?: boolean;
  error?: string | null;
}

interface SelectMenuProps {
  label: string;
  value: string | null;
  options: MenuOption[];
  onChange: (id: string) => void;
  triggerClassName: string;
  triggerLabel?: string;
  side?: "top" | "bottom";
  align?: "start" | "end";
  panelClassName?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  children: ReactNode;
}

const LIST_MOVES: Record<string, (index: number, count: number) => number> = {
  ArrowDown: (index, count) => (index + 1) % count,
  ArrowUp: (index, count) => (index - 1 + count) % count,
  PageDown: (index, count) => Math.min(count - 1, index + 5),
  PageUp: (index) => Math.max(0, index - 5),
};
const EDGE_MOVES: Record<string, (count: number) => number> = { Home: () => 0, End: (count) => count - 1 };
const SKELETON_ROWS = 4;

// The list inside a popover: one highlighted row moved with the arrows (or the pointer), Enter picks it. With a search
// box the focus stays in the box and the list follows it through aria-activedescendant.
export const OptionList = ({ label, options, isSelected, onPick, isMultiple, hasSearch, searchPlaceholder, emptyText, isLoading, error }: OptionListProps) => {
  const listId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(() => Math.max(0, options.findIndex((option) => isSelected(option.id))));
  const needle = search.trim().toLowerCase();
  const shown = needle ? options.filter((option) => `${option.label} ${option.hint ?? ""}`.toLowerCase().includes(needle)) : options;
  const boundedIndex = Math.min(activeIndex, shown.length - 1);
  const activeOption = shown[boundedIndex];
  const optionId = (index: number) => `${listId}-option-${index}`;
  const activeDescendant = activeOption ? optionId(boundedIndex) : undefined;

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${boundedIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [boundedIndex]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!shown.length) return;
    const move = LIST_MOVES[event.key];
    const edge = hasSearch ? undefined : EDGE_MOVES[event.key];
    if (move || edge) {
      event.preventDefault();
      setActiveIndex(move ? move(boundedIndex, shown.length) : (edge?.(shown.length) ?? 0));
      return;
    }
    const isPickKey = event.key === "Enter" || (!hasSearch && event.key === " ");
    if (isPickKey && activeOption) {
      event.preventDefault();
      onPick(activeOption.id);
    }
  };

  const renderBody = () => {
    if (isLoading) return Array.from({ length: SKELETON_ROWS }, (_, index) => <span key={index} className="option-ghost" aria-hidden="true" />);
    if (error)
      return (
        <p className="option-note" role="alert">
          {error}
        </p>
      );
    if (!shown.length) return <p className="option-note">{emptyText}</p>;
    return shown.map((option, index) => {
      const isChosen = isSelected(option.id);
      const heading = option.group && option.group !== shown[index - 1]?.group ? option.group : null;
      return [
        heading ? (
          <span key={`group-${heading}`} className="option-group" role="presentation">
            {heading}
          </span>
        ) : null,
        <div
          key={option.id}
          id={optionId(index)}
          data-index={index}
          role="option"
          aria-selected={isChosen}
          className="option"
          data-active={index === boundedIndex || undefined}
          onPointerMove={() => index !== boundedIndex && setActiveIndex(index)}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onPick(option.id)}
        >
          <span className="option-check" data-multiple={isMultiple || undefined} aria-hidden="true">
            {isChosen ? <CheckIcon size={isMultiple ? 11 : 15} /> : null}
          </span>
          {option.icon ? <img className="option-icon" src={option.icon} alt="" onError={(event) => (event.currentTarget.style.visibility = "hidden")} /> : null}
          <span className="option-text">
            <b>{option.label}</b>
            {option.hint ? <small>{option.hint}</small> : null}
          </span>
          {option.meta ? <em className="option-meta">{option.meta}</em> : null}
        </div>,
      ];
    });
  };

  return (
    <div className="option-list" onKeyDown={onKeyDown}>
      {hasSearch ? (
        <label className="option-search">
          <SearchIcon />
          <input
            data-autofocus=""
            value={search}
            placeholder={searchPlaceholder ?? "Buscar"}
            aria-label={searchPlaceholder ?? "Buscar"}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeDescendant}
            onChange={(event) => {
              setSearch(event.target.value);
              setActiveIndex(0);
            }}
          />
        </label>
      ) : null}
      <div
        ref={listRef}
        id={listId}
        role="listbox"
        aria-label={label}
        aria-multiselectable={isMultiple || undefined}
        aria-busy={isLoading || undefined}
        tabIndex={hasSearch ? -1 : 0}
        data-autofocus={hasSearch ? undefined : ""}
        aria-activedescendant={hasSearch ? undefined : activeDescendant}
        className="option-scroll"
      >
        {renderBody()}
      </div>
    </div>
  );
};

// A single choice in a popover instead of a native <select>: the trigger is whatever pill the caller styles.
export const SelectMenu = ({ label, value, options, onChange, triggerClassName, triggerLabel, side = "bottom", align = "start", panelClassName, searchPlaceholder, emptyText = "Nada coincide.", children }: SelectMenuProps) => {
  const control = usePopover();
  return (
    <>
      <button
        ref={control.triggerRef}
        type="button"
        className={triggerClassName}
        aria-haspopup="listbox"
        aria-expanded={control.isOpen}
        aria-controls={control.isOpen ? control.panelId : undefined}
        aria-label={triggerLabel}
        onClick={control.toggle}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          control.open();
        }}
      >
        {children}
      </button>
      <Popover control={control} label={label} side={side} align={align} className={panelClassName}>
        <p className="popover-heading eyebrow">{label}</p>
        <OptionList
          label={label}
          options={options}
          isSelected={(id) => id === value}
          onPick={(id) => {
            onChange(id);
            control.close();
          }}
          hasSearch={options.length > SEARCH_THRESHOLD}
          searchPlaceholder={searchPlaceholder}
          emptyText={emptyText}
        />
      </Popover>
    </>
  );
};
