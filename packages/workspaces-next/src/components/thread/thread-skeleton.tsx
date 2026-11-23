import { Skeleton } from "skullet/react";

// While a session's transcript is on its way: Skullet traces a sample conversation drawn with the real message classes
// (your bubble, the answer's paragraphs, a list and a code block), so the skeleton has the shape of a chat in this app
// instead of the previous session frozen on screen. Its colours come from the theme (styles: .thread-skeleton).
const SAMPLE_TURNS = [
  {
    question: "Revisa por qué no carga la lista de archivos cuando cambio de workspace",
    answer: [
      "Encontré el problema: la consulta guarda la lista con la misma clave para todos los workspaces, así que al cambiar se queda con la anterior.",
      "Lo arreglé sumando el id del workspace a la clave y limpiando la caché al cambiar.",
    ],
    list: ["Clave de la consulta con el workspace", "Limpieza al cambiar de sesión", "Prueba con dos workspaces abiertos"],
  },
  {
    question: "Dale, y súbelo",
    answer: ["Listo, quedó en main. Compila sin errores y los tipos pasan."],
    code: "git commit -m \"Lista por workspace\"\ngit push",
  },
];

export const ThreadSkeleton = () => (
  <Skeleton loading label="Cargando sesión" className="thread-skeleton">
    <div className="flex flex-col gap-[28px]">
      {SAMPLE_TURNS.map((turn) => (
        <div key={turn.question} className="flex flex-col gap-[18px]">
          <div className="message-user">
            <div className="message-user-text">{turn.question}</div>
          </div>
          <div className="message-assistant">
            {turn.answer.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {turn.list ? (
              <ul>
                {turn.list.map((entry) => (
                  <li key={entry}>{entry}</li>
                ))}
              </ul>
            ) : null}
            {turn.code ? (
              <pre skullet-block="">
                <code>{turn.code}</code>
              </pre>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  </Skeleton>
);
