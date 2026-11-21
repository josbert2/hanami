import { SETTINGS_SECTION_STORAGE_KEY } from "@/constants";
import { type MouseEvent, useEffect, useRef, useState } from "react";
import { SettingsBack } from "@/components/shell/settings-back";
import { readStoredText } from "@/utils/read-stored-text";
import { savePref } from "@/utils/save-pref";
import { SettingsMarkup } from "./settings-markup";

const ROW_SELECTOR = ".settings-row, .settings-workspace";

// While searching, every group is a candidate: one stays if its title or any of its rows matches, and only the
// matching rows show (a title match keeps all of its rows). Only rows the search hid come back when it's cleared, so
// rows a setting keeps hidden (like the live-text tuning in "Clásico") stay hidden.
const applySearch = (container: HTMLElement, query: string) => {
  for (const group of container.querySelectorAll<HTMLElement>("[data-settings-section]")) {
    const rows = [...group.querySelectorAll<HTMLElement>(ROW_SELECTOR)];
    if (!query) {
      for (const row of rows) {
        if (row.dataset.searchHidden === undefined) continue;
        row.hidden = false;
        delete row.dataset.searchHidden;
      }
      continue;
    }
    const titleMatches = (group.querySelector("h2")?.textContent ?? "").toLowerCase().includes(query);
    let anyRow = false;
    for (const row of rows) {
      if (row.hidden && row.dataset.searchHidden === undefined) continue;
      const rowMatches = titleMatches || (row.textContent ?? "").toLowerCase().includes(query);
      row.hidden = !rowMatches;
      if (rowMatches) delete row.dataset.searchHidden;
      else row.dataset.searchHidden = "";
      anyRow ||= rowMatches;
    }
    group.hidden = !(titleMatches || anyRow);
  }
};

export const SettingsView = () => {
  const [section, setSection] = useState(() => readStoredText(SETTINGS_SECTION_STORAGE_KEY) || "general");
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (containerRef.current) applySearch(containerRef.current, query);
  }, [query, section]);

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      event.preventDefault();
      containerRef.current?.querySelector<HTMLInputElement>("#settings-search")?.focus();
    };
    document.addEventListener("keydown", focusSearch);
    return () => document.removeEventListener("keydown", focusSearch);
  }, []);

  const pickSection = (event: MouseEvent<HTMLElement>) => {
    const item = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-settings-nav], [data-settings-jump]") : null;
    const next = item?.dataset.settingsNav ?? item?.dataset.settingsJump;
    if (!next) return;
    setSection(next);
    setQuery("");
    const search = containerRef.current?.querySelector<HTMLInputElement>("#settings-search");
    if (search) search.value = "";
    savePref(SETTINGS_SECTION_STORAGE_KEY, next);
  };

  return (
    <section
      className="settings"
      id="settings"
      ref={containerRef}
      onClick={pickSection}
      onInput={(event) => event.target instanceof HTMLInputElement && event.target.id === "settings-search" && setQuery(event.target.value.trim().toLowerCase())}
    >
      <SettingsMarkup section={section} isSectionShown={(key) => Boolean(query) || key === section} isNavCurrent={(key) => !query && key === section} />
      <SettingsBack settingsRef={containerRef} />
    </section>
  );
};
