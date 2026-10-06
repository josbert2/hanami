import { useQuery } from "@tanstack/react-query";
import { skillsQuery } from "../agents-queries";
import { useAgentsStore } from "../agents-store";
import type { Agent } from "../agents-types";
import { useSaveAgent } from "../use-save-agent";
import { DocIcon } from "./doc-icon";

export const DocSkills = ({ agent }: { agent: Agent }) => {
  const isAddingSkill = useAgentsStore((state) => state.isAddingSkill);
  const skills = useQuery(skillsQuery);
  const saveAgent = useSaveAgent();
  const enabled = agent.skills ?? [];
  const disabled = (agent.skillsOff ?? []).filter((skill) => !enabled.includes(skill));
  const known = skills.data;
  const infoOf = (name: string) =>
    known?.find((skill) => skill.name === name || skill.folder === name);
  const available = (known ?? []).filter(
    (skill) => !enabled.includes(skill.name) && !disabled.includes(skill.name),
  );
  const rows = [
    ...enabled.map((name) => ({ name, isOn: true })),
    ...disabled.map((name) => ({ name, isOn: false })),
  ];

  const toggle = (name: string, isOn: boolean) => {
    const nextSkills = enabled.filter((skill) => skill !== name);
    const nextOff = (agent.skillsOff ?? []).filter((skill) => skill !== name);
    void saveAgent(
      agent.id,
      isOn
        ? { skills: [...nextSkills, name], skillsOff: nextOff }
        : { skills: nextSkills, skillsOff: [...nextOff, name] },
    );
  };

  const picker = isAddingSkill ? (
    <div className="adoc-skill-add">
      <select
        className="adoc-select"
        data-skill-add=""
        aria-label="Elegir skill"
        autoFocus
        defaultValue=""
        onChange={(event) => {
          const value = event.currentTarget.value;
          if (!value) return;
          useAgentsStore.setState({ isAddingSkill: false });
          void saveAgent(agent.id, { skills: [...enabled, value] });
        }}
      >
        <option value="">Elige una skill…</option>
        {available.map((skill) => (
          <option value={skill.name} key={skill.name}>
            {skill.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="gh-fix is-quiet"
        data-skill-cancel=""
        onClick={() => useAgentsStore.setState({ isAddingSkill: false })}
      >
        Cancelar
      </button>
    </div>
  ) : null;

  return (
    <section className="adoc-section" aria-labelledby="adoc-h-skills">
      <div className="adoc-section-head">
        <h2 id="adoc-h-skills">Skills</h2>
        <span className="adoc-meta">
          {enabled.length + disabled.length
            ? `${enabled.length} de ${enabled.length + disabled.length} activas`
            : "Ninguna todavía"}
        </span>
        <span className="adoc-right">
          <button
            type="button"
            className="gh-fix is-quiet"
            data-skill-adding=""
            onClick={() => useAgentsStore.setState({ isAddingSkill: true })}
          >
            <DocIcon name="add" extra="sm" />
            Agregar skill
          </button>
        </span>
      </div>
      {picker}
      {rows.length ? (
        rows.map(({ name, isOn }) => {
          const skill = infoOf(name);
          const description =
            skill?.description ||
            (name.includes(":")
              ? "Skill de un plugin."
              : known
                ? "No la encontré en ~/.claude/skills."
                : "");
          return (
            <div className={isOn ? "adoc-skill" : "adoc-skill is-off"} key={name}>
              <label className="adoc-switch">
                <input
                  type="checkbox"
                  role="switch"
                  data-skill-toggle={name}
                  checked={isOn}
                  aria-label={`Usar ${name}`}
                  onChange={(event) => toggle(name, event.currentTarget.checked)}
                />
                <span />
              </label>
              <div className="adoc-skill-text">
                <b>{name}</b>
                <p>{description}</p>
              </div>
              {skill ? (
                <span className="adoc-skill-path">
                  <DocIcon name="link" extra="sm" />
                  {skill.path}
                </span>
              ) : null}
              <button
                type="button"
                className="adoc-icon is-danger"
                data-skill-remove={name}
                aria-label={`Quitar ${name}`}
                title="Quitar"
                onClick={() =>
                  void saveAgent(agent.id, {
                    skills: enabled.filter((skill) => skill !== name),
                    skillsOff: (agent.skillsOff ?? []).filter((skill) => skill !== name),
                  })
                }
              >
                <DocIcon name="close" />
              </button>
            </div>
          );
        })
      ) : picker ? null : (
        <p className="adoc-dim adoc-pad">
          Las skills le dan a este agente un método ya escrito. Agrega una de las que tienes en
          ~/.claude/skills.
        </p>
      )}
    </section>
  );
};
