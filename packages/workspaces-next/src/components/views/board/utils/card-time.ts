import type { BoardCard } from "../board-types";

export const cardTime = (card: BoardCard) => card.updatedAt ?? card.createdAt ?? 0;
