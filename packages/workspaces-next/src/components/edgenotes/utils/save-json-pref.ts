import { savePref } from "@/utils/save-pref";

// The legacy reads these keys with JSON.parse, so even plain strings ("manual") go in as JSON.
export const saveJsonPref = (key: string, value: unknown) => savePref(key, JSON.stringify(value));
