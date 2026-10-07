const NAME_LIST = new Intl.ListFormat("es", { type: "conjunction" });

export const listNames = (names: string[]) => NAME_LIST.format(names);
