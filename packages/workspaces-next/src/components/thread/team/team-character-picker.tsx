import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { gatherCatalogQuery } from "@/components/views/office/office-queries";
import { type CharacterRef, characterGroupOf, characterGroups, characterName, classicSpriteOf, isCharacterSheet } from "./team-characters";
import { gatherUrl } from "@/components/views/office/gather-images";

// Pick a look: the office's classic sprites or any of the Gather characters in the bank, by group.
export const TeamCharacterPicker = ({ value, classics, onPick }: { value: CharacterRef; classics: readonly (number | "me")[]; onPick: (who: CharacterRef) => void }) => {
  const catalog = useQuery(gatherCatalogQuery);
  const [group, setGroup] = useState<string>("Todos");
  const characters = (catalog.data ?? []).filter(isCharacterSheet);
  const shown = group === "Todos" ? characters : characters.filter((entry) => characterGroupOf(entry) === group);

  return (
    <div className="tcp">
      <div className="tcp-chips" role="radiogroup" aria-label="Grupo de personajes">
        {characterGroups.map((name) => (
          <button key={name} type="button" role="radio" aria-checked={group === name} className="tcp-chip" onClick={() => setGroup(name)}>
            {name}
          </button>
        ))}
      </div>
      <div className="tcp-grid" role="radiogroup" aria-label="Personaje">
        {group === "Todos"
          ? classics.map((classic) => (
              <button
                key={String(classic)}
                type="button"
                role="radio"
                aria-checked={value === classic}
                className="tcp-cell is-classic"
                title="Clásico"
                style={{ backgroundImage: `url(/team/office/${classicSpriteOf(classic)}.png)` }}
                onClick={() => onPick(classic)}
              />
            ))
          : null}
        {catalog.isPending ? <span className="tcp-empty">Cargando personajes…</span> : null}
        {shown.map((entry) => (
          <button
            key={entry.file}
            type="button"
            role="radio"
            aria-checked={value === entry.file}
            className="tcp-cell"
            title={characterName(entry)}
            aria-label={characterName(entry)}
            style={{ backgroundImage: `url(${gatherUrl(entry.file)})` }}
            onClick={() => onPick(entry.file)}
          />
        ))}
      </div>
    </div>
  );
};
