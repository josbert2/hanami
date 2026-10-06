import { useEffect } from "react";
import type { View } from "@/views";

// The legacy stylesheets switch whole areas with body[data-view] (body[data-view="tabs"] .main { display: none }).
export const useBodyView = (view: View) => {
  useEffect(() => {
    document.body.dataset.view = view;
  }, [view]);
};
