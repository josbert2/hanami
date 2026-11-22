import { useQuery } from "@tanstack/react-query";
import "@/styles/settings-skills.css";
import { skillsQuery } from "@/components/views/agents/agents-queries";

// Ajustes → Skills: every skill installed in ~/.claude/skills, as a plain list.
export const SkillsList = () => {
  const skills = useQuery(skillsQuery);

  if (skills.isPending) return <div className="settings-card"><div className="settings-row"><span className="settings-hint">Cargando skills…</span></div></div>;
  if (!skills.data?.length) {
    return (
      <div className="settings-card">
        <div className="settings-row">
          <span className="settings-hint">No hay skills en ~/.claude/skills.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="settings-card" id="settings-skills">
      {skills.data.map((skill) => (
        <div className="settings-row settings-skill" key={skill.path}>
          <div>
            <div className="settings-label">{skill.name}</div>
            {skill.description ? <div className="settings-hint settings-skill-desc">{skill.description}</div> : null}
          </div>
          <code className="settings-hint settings-skill-path">{skill.path.replace(/\/SKILL\.md$/, "")}</code>
        </div>
      ))}
    </div>
  );
};
