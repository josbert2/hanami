import { type ReactNode, Suspense, useState } from "react";

// A lazy dialog's code loads the first time it opens and then stays mounted, so closing it still animates.
export const OnceOpened = ({ open, children }: { open: boolean; children: ReactNode }) => {
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  return opened || open ? <Suspense fallback={null}>{children}</Suspense> : null;
};
