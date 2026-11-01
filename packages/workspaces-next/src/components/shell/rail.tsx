import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { profilesQuery } from "@/api/queries";
import { Mochi } from "@/components/mochi/mochi";
import { SyncDot } from "@/components/sync-dot/sync-dot";
import { useGoToView } from "@/hooks/use-go-to-view";
import type { View } from "@/views";
import { ProfileFace } from "./profile-face";
import { ProfileMenu } from "./profile-menu";
import { MOCHI_LINK_ICON, NALA_LINK_ICON, RAIL_ITEMS, RAIL_SETTINGS_ITEM, type RailItem } from "./rail-items";

const RailButton = ({ item, isCurrent, onSelect }: { item: RailItem; isCurrent: boolean; onSelect: (view: View) => void }) => (
  <button type="button" className="rail-item" data-view={item.view} aria-current={isCurrent} title={item.title} onClick={() => onSelect(item.view)}>
    {item.icon}
    <span>{item.label}</span>
  </button>
);

export const ProfileButton = () => {
  const profiles = useQuery(profilesQuery);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const profile = profiles.data?.profiles.find((candidate) => candidate.id === profiles.data.activeId);

  useEffect(() => {
    if (!isMenuOpen) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) setIsMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => event.key === "Escape" && setIsMenuOpen(false);
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isMenuOpen]);

  const tip = profile ? `${profile.name}${profile.signedIn ? ` · ${profile.signedIn.email}` : profile.account === "own" ? " · sin iniciar sesión" : ""}` : undefined;
  return (
    <div ref={containerRef} style={{ display: "contents" }}>
      <button
        type="button"
        className="rail-profile"
        id="profile-button"
        aria-haspopup="menu"
        aria-expanded={isMenuOpen}
        aria-label="Perfil"
        data-tip-side="right"
        data-tip={tip}
        style={profile ? ({ "--profile": profile.color }) : undefined}
        onClick={() => setIsMenuOpen((isOpen) => !isOpen)}
      >
        <ProfileFace profile={profile} />
      </button>
      {isMenuOpen ? <ProfileMenu onClose={() => setIsMenuOpen(false)} /> : null}
    </div>
  );
};

export const Rail = ({ currentView }: { currentView: View }) => {
  const goToView = useGoToView();
  return (
    <nav className="rail" aria-label="Secciones">
      <button type="button" className="rail-logo" title="Efectos de Mochi" onClick={() => goToView("mochi")}>
        <Mochi sizePx={32} resolutionPx={64} state="idle" />
      </button>
      {RAIL_ITEMS.map((item) => (
        <RailButton key={item.view} item={item} isCurrent={item.view === currentView} onSelect={goToView} />
      ))}
      <span className="rail-spacer" />
      <span className="rail-divider" aria-hidden="true" />
      <ProfileButton />
      <RailButton item={RAIL_SETTINGS_ITEM} isCurrent={currentView === "settings"} onSelect={goToView} />
      <button type="button" className="rail-item is-quiet" title="Efectos de Mochi" aria-current={currentView === "mochi" ? "page" : undefined} onClick={() => goToView("mochi")}>
        {MOCHI_LINK_ICON}
        <span>Mochi</span>
      </button>
      <button type="button" className="rail-item is-quiet" title="Nala" aria-current={currentView === "nala" ? "page" : undefined} onClick={() => goToView("nala")}>
        {NALA_LINK_ICON}
        <span>Nala</span>
      </button>
      <SyncDot />
    </nav>
  );
};
