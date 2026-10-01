// An iframe of the app inside itself stays without the lens, but a page framed by another origin is a host
// showing the whole app (the Lens desktop app), and there the lens has to run.
export const isFramedByAnotherOrigin = () => {
  try {
    return window.parent.location.origin !== window.location.origin;
  } catch {
    return true;
  }
};
