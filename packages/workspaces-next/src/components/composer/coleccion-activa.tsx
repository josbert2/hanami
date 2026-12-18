import { useQuery } from "@tanstack/react-query";
import { ColourfulText } from "../ui/colourful-text/colourful-text";
import { slashCommandsQuery } from "./composer-queries";
import { esColeccion } from "./use-composer-menu";
import "./coleccion-activa.css";

// When the draft starts with a design collection (/dashboard-ui…), the box says so in its colours: that message
// runs the whole set of design skills, not a single one.
export const ColeccionActiva = ({ workspaceId, text }: { workspaceId: string; text: string }) => {
  const { data: commands = [] } = useQuery(slashCommandsQuery(workspaceId));
  const name = /^\s*\/([\w-]+)(?:\s|$)/.exec(text)?.[1];
  const command = name ? commands.find((candidate) => candidate.name === name) : undefined;
  if (!command || !esColeccion(command)) return null;
  return (
    <div className="coleccion-activa" role="status">
      <ColourfulText text={`/${command.name}`} />
      <span>colección de diseño</span>
    </div>
  );
};
