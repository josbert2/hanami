import { useCallback } from "react";
import type { ComposerConfig, ComposerOption, ComposerSettingKey } from "@/components/composer/composer-types";
import { EFFORT_LABELS } from "./general-constants";

const NO_OPTIONS: ComposerOption[] = [];

export const useSettingOptions = (config: ComposerConfig | undefined) =>
  useCallback(
    (key: ComposerSettingKey): ComposerOption[] => {
      if (!config) return NO_OPTIONS;
      if (key === "effort") return config.efforts.map((effort) => ({ id: effort, label: EFFORT_LABELS[effort] ?? effort }));
      return key === "model" ? config.models : config.access;
    },
    [config],
  );
