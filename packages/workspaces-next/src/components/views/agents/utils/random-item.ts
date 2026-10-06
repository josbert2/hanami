export const randomItem = <Item>(items: Item[]): Item | undefined =>
  items[Math.floor(Math.random() * items.length)];
