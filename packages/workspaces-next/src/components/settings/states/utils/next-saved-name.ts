// "Mi paleta 3": the first number after the count that no saved one uses.
export const nextSavedName = (base: string, names: string[]) => {
  const used = new Set(names);
  let number = names.length + 1;
  while (used.has(`${base} ${number}`)) number += 1;
  return `${base} ${number}`;
};
