import { useLayoutEffect, useRef } from "react";

// beUI's sliding pill: sits behind the selected option of its parent (aria-selected / aria-checked / aria-pressed)
// and springs to the new one. Drop it as the first child of any segmented control.
export const SegIndicator = () => {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const pill = ref.current;
    const parent = pill?.parentElement;
    if (!pill || !parent) return;
    const place = () => {
      const active = parent.querySelector<HTMLElement>(':scope > [aria-selected="true"], :scope > [aria-checked="true"]');
      if (!active) return pill.setAttribute("data-hidden", "");
      pill.removeAttribute("data-hidden");
      pill.style.width = `${active.offsetWidth}px`;
      pill.style.height = `${active.offsetHeight}px`;
      pill.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
    };
    place();
    const mutations = new MutationObserver(place);
    mutations.observe(parent, { subtree: true, attributes: true, attributeFilter: ["aria-selected", "aria-checked"], childList: true });
    const sizes = new ResizeObserver(place);
    sizes.observe(parent);
    return () => {
      mutations.disconnect();
      sizes.disconnect();
    };
  }, []);
  return <span ref={ref} className="seg-indicator" aria-hidden="true" data-hidden="" />;
};
