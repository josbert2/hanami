import { BranchChipIcon } from "./composer-icons";
import type { ComposerWorkspace } from "./composer-types";

// Branch name plus how many files have uncommitted changes.
export const BranchChip = ({ git }: { git: ComposerWorkspace["git"] }) => (
  <span className="branch-chip" id="branch-chip" title="Rama actual del proyecto" hidden={!git}>
    <BranchChipIcon />
    <span id="branch-name">{git?.branch ?? ""}</span>
    <span className="branch-dirty" id="branch-dirty" hidden={!git?.dirtyFiles}>
      {git?.dirtyFiles ? `${git.dirtyFiles} sin commit` : ""}
    </span>
    <span className="branch-behind" id="branch-behind" hidden></span>
  </span>
);
