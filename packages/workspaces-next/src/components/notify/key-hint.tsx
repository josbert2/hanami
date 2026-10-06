import { MAX_KEY_HINTS } from "./notify-constants";

interface KeyHintProps {
  isShown: boolean;
  actionIndex: number;
}

export const KeyHint = ({ isShown, actionIndex }: KeyHintProps) =>
  isShown && actionIndex < MAX_KEY_HINTS ? (
    <>
      {" "}
      <kbd>{actionIndex + 1}</kbd>
    </>
  ) : null;
