import { wordDiff } from "../utils/word-diff";

export const TrackChanges = ({ before, after }: { before?: string; after: string }) => {
  if (!before) return <ins className="adoc-ins">{after}</ins>;
  return (
    <>
      {wordDiff(before, after).map((run, index) =>
        run.kind === "same" ? (
          run.text
        ) : run.kind === "ins" ? (
          <ins className="adoc-ins" key={index}>
            {run.text}
          </ins>
        ) : (
          <del className="adoc-del" key={index}>
            {run.text}
          </del>
        ),
      )}
    </>
  );
};
