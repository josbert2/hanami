// The composer keeps its pickers' values in hidden native <select>s (#model, #effort, #access), like the legacy.
export const composerSetting = (id: "model" | "effort" | "access") => {
  const element = document.getElementById(id);
  return element instanceof HTMLSelectElement ? element.value : "";
};
