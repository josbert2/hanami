import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { StudioPicker, type StudioPickerOption } from "@/components/views/studio/studio-picker";

const DESIGN_SKILL = /design|ui|frontend|motion|baseline|accessib|huashu|mobile|tailwind|css|mockup/i;

// The installed skills, the design ones first, to load several with a request (same list as the Estudio's).
export const SkillsPicker = ({ value, onChange }: { value: string[]; onChange: (skills: string[]) => void }) => {
  const skills = useQuery({ queryKey: ["agents", "skills"], queryFn: ({ signal }) => apiRequest<{ name: string; description?: string }[]>("/agents/skills", { signal }).catch(() => []), staleTime: 5 * 60_000 }).data ?? [];
  const options: StudioPickerOption[] = [...skills]
    .sort((first, second) => Number(DESIGN_SKILL.test(second.name)) - Number(DESIGN_SKILL.test(first.name)) || first.name.localeCompare(second.name))
    .map((skill) => ({ id: skill.name, label: skill.name, description: skill.description, group: DESIGN_SKILL.test(skill.name) ? "De diseño" : "Otras" }));
  return (
    <StudioPicker
      label="Skills"
      title="Skills para este mockup"
      options={options}
      value={value}
      onChange={(next) => onChange(Array.isArray(next) ? next : [next].filter(Boolean))}
      placeholder="Elegir skills"
      isMultiple
      searchable
    />
  );
};
