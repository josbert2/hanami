import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { apiRequest } from "@/api/client";
import type { TabGroupIcon } from "./session-tabs-store";

const SEARCH_DELAY_MS = 250;

// An Iconsax icon picked for a group: only its paths, drawn in the chip's color.
export const GroupIconGlyph = ({ icon }: { icon: TabGroupIcon }) => (
  <svg className="tabbar-group-glyph" viewBox="0 0 24 24" aria-hidden="true">
    {icon.paths.map((path) => (
      <path key={path} d={path} />
    ))}
  </svg>
);

const groupIconsQuery = (text: string) => ({
  queryKey: ["group-icons", text],
  queryFn: ({ signal }: { signal: AbortSignal }) => apiRequest<{ icons: TabGroupIcon[] }>(`/studio/group-icons?q=${encodeURIComponent(text)}`, { signal }),
  staleTime: Number.POSITIVE_INFINITY,
  placeholderData: keepPreviousData,
});

// The group editor's icon section: a search over Iconsax (outline rounded, through the server's icon library) and a
// grid to pick from; the first cell goes back to the plain dot.
export const GroupIconPicker = ({ value, color, onPick }: { value: TabGroupIcon | undefined; color: string; onPick: (icon: TabGroupIcon | undefined) => void }) => {
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(text.trim()), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [text]);
  const icons = useQuery(groupIconsQuery(search));
  const found = icons.data?.icons ?? [];

  return (
    <div className="tabbar-group-icons">
      <input
        className="tabbar-group-name tabbar-group-icon-search"
        value={text}
        placeholder="Buscar ícono de Iconsax (en inglés: rocket, code…)"
        aria-label="Buscar ícono"
        onChange={(event) => setText(event.currentTarget.value)}
      />
      <div className="tabbar-group-icon-grid" role="radiogroup" aria-label="Ícono del grupo" style={{ color }}>
        <button type="button" role="radio" aria-checked={!value} aria-label="Sin ícono" title="Sin ícono" className="tabbar-group-icon-cell" onClick={() => onPick(undefined)}>
          <i className="tabbar-group-dot" />
        </button>
        {found.map((icon) => (
          <button key={icon.name} type="button" role="radio" aria-checked={value?.name === icon.name} aria-label={icon.name} title={icon.name} className="tabbar-group-icon-cell" onClick={() => onPick(icon)}>
            <GroupIconGlyph icon={icon} />
          </button>
        ))}
        {icons.isError ? <p className="tabbar-group-icon-note">No pude cargar los íconos: la biblioteca no responde.</p> : null}
        {!icons.isError && !icons.isFetching && search && !found.length ? <p className="tabbar-group-icon-note">Nada con «{search}». Prueba en inglés.</p> : null}
      </div>
    </div>
  );
};
