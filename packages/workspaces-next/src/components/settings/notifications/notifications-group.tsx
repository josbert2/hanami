import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { notify, setNotificationPreferences } from "@/components/notify/notify";
import { NOTICE_STYLE_KEY } from "@/components/notify/notify-constants";
import type { AppearanceGroupProps } from "@/components/settings/appearance/appearance-group-props";
import { AppearancePicker } from "@/components/settings/appearance/appearance-picker";
import { appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { SettingsRowText } from "@/components/settings/appearance/settings-row-text";
import { SwitchButton } from "@/components/settings/appearance/switch-button";
import { mentorQuery } from "@/components/views/agents/agents-queries";
import { useMentorActions } from "@/components/views/agents/mentor/use-mentor-actions";
import { readStoredText } from "@/utils/read-stored-text";
import { savePref } from "@/utils/save-pref";
import { NOTICE_STYLE_DESCRIPTIONS, NOTICE_STYLE_OPTIONS, NOTIFY_SWITCHES } from "./notifications-constants";
import { NotifySwitch } from "./notify-switch";
import { useNotifySwitches } from "./use-notify-switches";
import { useShowNoticeExamples } from "./use-show-notice-examples";

const describeNoticeStyle = (value: string) => ({ description: NOTICE_STYLE_DESCRIPTIONS[value] });

const askDesktopPermission = async () => {
  if (!("Notification" in window) || Notification.permission === "granted") return true;
  const answer = await Notification.requestPermission().catch(() => "denied");
  return answer === "granted";
};

export const NotificationsGroup = ({ isSectionShown }: AppearanceGroupProps) => {
  const { desktopNotify, setAppearance } = useAppearanceStore(useShallow((state) => ({ desktopNotify: appearanceText(state.values, "desktopNotify"), setAppearance: state.setAppearance })));
  const [noticeStyle, setNoticeStyle] = useState(() => (readStoredText(NOTICE_STYLE_KEY) === "corner" ? "corner" : "composer"));
  const switches = useNotifySwitches();
  const showNoticeExamples = useShowNoticeExamples();
  const mentor = useQuery(mentorQuery);
  const { configure } = useMentorActions();

  const pickNoticeStyle = (value: string) => {
    setNoticeStyle(value);
    savePref(NOTICE_STYLE_KEY, value);
  };

  const toggleDesktop = async () => {
    const isTurningOn = desktopNotify !== "on";
    if (isTurningOn && !(await askDesktopPermission())) {
      notify({ kind: "error", title: "El navegador no dio permiso", body: "Actívalo en los permisos del sitio para recibir avisos del escritorio." });
      return;
    }
    setAppearance({ desktopNotify: isTurningOn ? "on" : "off" });
    setNotificationPreferences({ desktop: isTurningOn });
    if (!isTurningOn) return;
    try {
      new Notification("Avisos del sistema activados", { body: "Te aviso cuando algo termine o te necesite y no estés mirando." });
    } catch {}
  };

  return (
    <section className="settings-group" data-settings-section="notifications" hidden={!isSectionShown("notifications")}>
      <h2>Notificaciones</h2>
      <div className="settings-card">
        <div className="settings-row">
          <SettingsRowText label="Dónde aparecen" hint="Sobre el cuadro de mensaje (por defecto) o como tarjetas en la esquina." />
          <AppearancePicker id="notice-style" title="Avisos" srLabel="Estilo de avisos" align="start" options={NOTICE_STYLE_OPTIONS} value={noticeStyle} describe={describeNoticeStyle} onChange={pickNoticeStyle} />
        </div>
        <div className="settings-row">
          <SettingsRowText label="Ver cómo se ven" hint="Muestra por unos segundos los avisos sobre el cuadro de mensaje y uno de cada tipo arriba a la derecha." />
          <button type="button" className="settings-button" id="notice-examples" onClick={showNoticeExamples}>
            Ver ejemplos
          </button>
        </div>
        <div className="settings-row">
          <SettingsRowText label="Avisos del sistema" hint="Cuando terminó, te necesita o falló, y no estás mirando la app: un aviso del escritorio. Clic en el aviso te lleva a la sesión." />
          <SwitchButton id="pref-desktopNotify" label="Avisos del sistema" isOn={desktopNotify === "on"} onToggle={() => void toggleDesktop()} />
        </div>
        {NOTIFY_SWITCHES.map((item) => (
          <div className="settings-row" key={item.key}>
            <SettingsRowText label={item.label} hint={item.hint} />
            <NotifySwitch notifyKey={item.key} label={item.label} isOn={switches.isOn(item.key)} onToggle={() => switches.toggle(item.key)} />
          </div>
        ))}
        <div className="settings-row">
          <SettingsRowText label="Sugerir entrenamiento al terminar" hint="Si una tarea usó agentes, al terminar te pregunta si los mandas al Mentor a entrenar con esa sesión. Entrenar gasta tokens." />
          <SwitchButton
            id="pref-mentorOffer"
            label="Sugerir entrenamiento al terminar"
            isOn={Boolean(mentor.data?.config.suggestOnFinish)}
            onToggle={() => void configure({ suggestOnFinish: !mentor.data?.config.suggestOnFinish })}
          />
        </div>
        <div className="settings-row">
          <SettingsRowText label="Solo si Lens no está al frente" hint="No te avisa de lo que ya estás mirando." />
          <NotifySwitch notifyKey="onlyWhenHidden" label="Solo si Lens no está al frente" isOn={switches.isOn("onlyWhenHidden")} onToggle={() => switches.toggle("onlyWhenHidden")} />
        </div>
      </div>
    </section>
  );
};
