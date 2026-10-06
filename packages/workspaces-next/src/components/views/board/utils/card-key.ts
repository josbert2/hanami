export const cardKey = (card: { kind: string; id: string | number }) => `${card.kind}:${card.id}`;
