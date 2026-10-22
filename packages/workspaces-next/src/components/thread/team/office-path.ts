// A* over a grid of points "Tú" can stand on, so a double click walks around furniture instead of stopping at it.
const STEP_PX = 16;
const MAX_EXPANDED = 80_000;
const DIAGONAL = Math.SQRT2;
const MOVES: readonly (readonly [number, number, number])[] = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, DIAGONAL], [1, -1, DIAGONAL], [-1, 1, DIAGONAL], [-1, -1, DIAGONAL],
];

interface Point {
  x: number;
  y: number;
}

// A binary heap of node indexes by their estimated total cost.
const createHeap = () => {
  const items: number[] = [];
  const costs: number[] = [];
  const swap = (first: number, second: number) => {
    [items[first], items[second]] = [items[second] ?? 0, items[first] ?? 0];
    [costs[first], costs[second]] = [costs[second] ?? 0, costs[first] ?? 0];
  };
  return {
    get size() {
      return items.length;
    },
    push: (item: number, cost: number) => {
      items.push(item);
      costs.push(cost);
      let index = items.length - 1;
      while (index > 0) {
        const parent = (index - 1) >> 1;
        if ((costs[parent] ?? 0) <= (costs[index] ?? 0)) break;
        swap(index, parent);
        index = parent;
      }
    },
    pop: () => {
      const top = items[0] ?? 0;
      const lastItem = items.pop() ?? 0;
      const lastCost = costs.pop() ?? 0;
      if (items.length) {
        items[0] = lastItem;
        costs[0] = lastCost;
        let index = 0;
        for (;;) {
          const left = index * 2 + 1;
          const right = left + 1;
          let smallest = index;
          if (left < items.length && (costs[left] ?? 0) < (costs[smallest] ?? 0)) smallest = left;
          if (right < items.length && (costs[right] ?? 0) < (costs[smallest] ?? 0)) smallest = right;
          if (smallest === index) break;
          swap(index, smallest);
          index = smallest;
        }
      }
      return top;
    },
  };
};

// Waypoints (avatar positions) from start to the reachable spot nearest the goal, or null when it can't get closer.
export const findPath = (start: Point, goal: Point, isFree: (x: number, y: number) => boolean, width: number, height: number): Point[] | null => {
  const columns = Math.floor(width / STEP_PX);
  const rows = Math.floor(height / STEP_PX);
  const toIndex = (column: number, row: number) => row * columns + column;
  const startColumn = Math.round(start.x / STEP_PX);
  const startRow = Math.round(start.y / STEP_PX);
  const goalColumn = Math.round(goal.x / STEP_PX);
  const goalRow = Math.round(goal.y / STEP_PX);
  const freeCache = new Map<number, boolean>();
  const free = (column: number, row: number) => {
    if (column < 0 || row < 0 || column >= columns || row >= rows) return false;
    const index = toIndex(column, row);
    let known = freeCache.get(index);
    if (known === undefined) {
      known = isFree(column * STEP_PX, row * STEP_PX);
      freeCache.set(index, known);
    }
    return known;
  };
  const heuristic = (column: number, row: number) => Math.hypot(column - goalColumn, row - goalRow);
  const cameFrom = new Map<number, number>();
  const cost = new Map<number, number>();
  const heap = createHeap();
  const startIndex = toIndex(startColumn, startRow);
  cost.set(startIndex, 0);
  heap.push(startIndex, heuristic(startColumn, startRow));
  let best = startIndex;
  let bestDistance = heuristic(startColumn, startRow);
  let expanded = 0;
  while (heap.size && expanded < MAX_EXPANDED) {
    const current = heap.pop();
    expanded++;
    const column = current % columns;
    const row = Math.floor(current / columns);
    const distance = heuristic(column, row);
    if (distance < bestDistance) {
      best = current;
      bestDistance = distance;
    }
    if (distance === 0) break;
    for (const [deltaColumn, deltaRow, stepCost] of MOVES) {
      const nextColumn = column + deltaColumn;
      const nextRow = row + deltaRow;
      if (!free(nextColumn, nextRow)) continue;
      // No cutting corners between two blocked cells.
      if (deltaColumn && deltaRow && (!free(column + deltaColumn, row) || !free(column, row + deltaRow))) continue;
      // Thin walls can sit between two grid points: the halfway point must be free too.
      if (!isFree(column * STEP_PX + (deltaColumn * STEP_PX) / 2, row * STEP_PX + (deltaRow * STEP_PX) / 2)) continue;
      const next = toIndex(nextColumn, nextRow);
      const nextCost = (cost.get(current) ?? 0) + stepCost;
      if (nextCost >= (cost.get(next) ?? Number.POSITIVE_INFINITY)) continue;
      cost.set(next, nextCost);
      cameFrom.set(next, current);
      heap.push(next, nextCost + heuristic(nextColumn, nextRow));
    }
  }
  if (best === startIndex) return null;
  const cells: number[] = [];
  for (let node: number | undefined = best; node !== undefined && node !== startIndex; node = cameFrom.get(node)) cells.push(node);
  cells.reverse();
  // Keep only the turns: straight runs become one waypoint.
  const points = cells.map((index) => ({ x: (index % columns) * STEP_PX, y: Math.floor(index / columns) * STEP_PX }));
  return points.filter((point, index) => {
    const before = points[index - 1] ?? { x: startColumn * STEP_PX, y: startRow * STEP_PX };
    const after = points[index + 1];
    if (!after) return true;
    return Math.sign(point.x - before.x) !== Math.sign(after.x - point.x) || Math.sign(point.y - before.y) !== Math.sign(after.y - point.y);
  });
};
