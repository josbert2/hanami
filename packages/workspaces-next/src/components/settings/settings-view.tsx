import { SETTINGS_SECTION_STORAGE_KEY } from "@/constants";
import { type MouseEvent, useEffect, useRef, useState } from "react";
import { SettingsBack } from "@/components/shell/settings-back";
import { readStoredText } from "@/utils/read-stored-text";
import { savePref } from "@/utils/save-pref";
import { SettingsMarkup } from "./settings-markup";
import { SettingsSearchDialog } from "./settings-search-dialog";
import "@/styles/vault.css";

export const SettingsView = () => {
  const [section, setSection] = useState(() => readStoredText(SETTINGS_SECTION_STORAGE_KEY) || "general");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const containerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || !containerRef.current?.offsetParent) return;
      event.preventDefault();
      setIsSearchOpen(true);
    };
    document.addEventListener("keydown", focusSearch);
    return () => document.removeEventListener("keydown", focusSearch);
  }, []);

  const openSection = (next: string) => {
    setSection(next);
    savePref(SETTINGS_SECTION_STORAGE_KEY, next);
  };

  const pickSection = (event: MouseEvent<HTMLElement>) => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest("[data-settings-search]")) return setIsSearchOpen(true);
    const item = event.target.closest<HTMLElement>("[data-settings-nav], [data-settings-jump]");
    const next = item?.dataset.settingsNav ?? item?.dataset.settingsJump;
    if (next) openSection(next);
  };

  // Desde el buscador: abre la sección y deja la fila resaltada con fondo unos segundos.
  const goTo = (next: string, row?: HTMLElement) => {
    openSection(next);
    if (!row) return;
    requestAnimationFrame(() => {
      row.scrollIntoView({ block: "center", behavior: "smooth" });
      row.classList.remove("is-search-hit");
      void row.offsetWidth;
      row.classList.add("is-search-hit");
      window.setTimeout(() => row.classList.remove("is-search-hit"), 2400);
    });
  };

  return (
    <section
      className="settings"
      id="settings"
      ref={containerRef}
      onClick={pickSection}
    >
      <SettingsMarkup section={section} isSectionShown={(key) => key === section} isNavCurrent={(key) => key === section} />
      <SettingsSearchDialog isOpen={isSearchOpen} containerRef={containerRef} onClose={() => setIsSearchOpen(false)} onGo={goTo} />
      <SettingsBack settingsRef={containerRef} />
    </section>
  );
};
