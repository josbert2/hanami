let collapse: (() => void) | null = null;

// Opening a run from anywhere (a notice, the globe) folds the island's panel back, as the legacy openRunSession does.
export const registerIslandCollapse = (onCollapse: (() => void) | null) => {
  collapse = onCollapse;
};

export const collapseIsland = () => collapse?.();
