import type { BoxModel } from "./types";

const SIDE_CLASSES = ["t", "r", "b", "l"];

const Sides = ({ values }: { values: Array<number> }) => (
  <>
    {values.map((value, sideIndex) => (
      <span key={SIDE_CLASSES[sideIndex]} className={`box-n ${SIDE_CLASSES[sideIndex]}`}>
        {value || "–"}
      </span>
    ))}
  </>
);

export const BoxModelDiagram = ({ box }: { box: BoxModel | null }) => {
  const emptySides = [0, 0, 0, 0];
  return (
    <div className={box ? "box m" : "box m is-empty"}>
      <span className="box-label">margin</span>
      <Sides values={box?.margin ?? emptySides} />
      <div className="box bd">
        <span className="box-label">border</span>
        <Sides values={box?.border ?? emptySides} />
        <div className="box pd">
          <span className="box-label">padding</span>
          <Sides values={box?.padding ?? emptySides} />
          <div className="box ct">{box ? `${box.width} × ${box.height}` : "– × –"}</div>
        </div>
      </div>
    </div>
  );
};
