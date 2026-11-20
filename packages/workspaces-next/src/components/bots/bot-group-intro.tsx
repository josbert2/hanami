import { GroupFaces } from "./bot-group-dialog";
import { useBotGroup } from "./bots-query";

// Arriba de la sala de un grupo: sus mascotas, su nombre, quiénes están y cómo se reparten la respuesta.
export const BotGroupIntro = ({ groupRef }: { groupRef: string }) => {
  const group = useBotGroup(groupRef);
  if (!group) return null;
  const names = group.bots.map((bot) => bot.name);
  return (
    <div className="bot-intro is-group">
      <header className="bot-intro-card">
        <GroupFaces bots={group.bots} size="md" />
        <span className="bot-intro-text">
          <strong>{group.name}</strong>
          <em>Sala de {names.join(", ")}</em>
        </span>
      </header>
      <div className="bot-intro-hello">
        <p>Esta es la sala de {names.length > 1 ? `${names.slice(0, -1).join(", ")} y ${names.at(-1)}` : names[0]}. Lo que escribas aquí lo leen todos.</p>
        <p>Responde el que sepa del tema; si quieres a uno en particular, nómbralo con @.</p>
      </div>
    </div>
  );
};
