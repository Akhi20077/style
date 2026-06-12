import { CollageSlot } from '../types/feed';

// Horizontal gap as fraction of container width (~0.36%)
const GAP_RATIO = 0.0036;

type RowRecipe = { cols: number; weight: number };

const recipes: Record<number, RowRecipe[][]> = {
  4: [[{ cols: 2, weight: 1 }, { cols: 2, weight: 1 }]],
  5: [[{ cols: 2, weight: 49.64 }, { cols: 3, weight: 50 }]],
  6: [
    [
      { cols: 2, weight: 41.64 },
      { cols: 3, weight: 28.64 },
      { cols: 1, weight: 29 },
    ],
  ],
  7: [
    [
      { cols: 2, weight: 37.64 },
      { cols: 3, weight: 29.64 },
      { cols: 2, weight: 32 },
    ],
  ],
  8: [
    [
      { cols: 2, weight: 35.64 },
      { cols: 3, weight: 28.14 },
      { cols: 3, weight: 35.5 },
    ],
  ],
};

function toSlot(
  top: number,
  left: number,
  width: number,
  height: number,
  containerWidth: number,
  containerHeight: number,
  zIndex: number,
): CollageSlot {
  return {
    top: (top / containerHeight) * 100,
    left: (left / containerWidth) * 100,
    width: (width / containerWidth) * 100,
    height: (height / containerHeight) * 100,
    rotate: 0,
    zIndex,
  };
}

export function getCollageLayout(
  productCount: number,
  boardIndex: number,
  containerWidth: number,
  containerHeight: number,
): CollageSlot[] {
  const count = Math.min(Math.max(productCount, 4), 8);
  const template = recipes[count] ?? recipes[6];
  const rows = template[boardIndex % template.length];

  const gap = containerWidth * GAP_RATIO;
  const totalWeight = rows.reduce((sum, row) => sum + row.weight, 0);
  const totalVerticalGaps = gap * (rows.length - 1);
  const availableHeight = containerHeight - totalVerticalGaps;

  const slots: CollageSlot[] = [];
  let top = 0;
  let zIndex = 1;

  for (const row of rows) {
    const rowHeight = availableHeight * (row.weight / totalWeight);
    const totalHorizontalGaps = gap * (row.cols - 1);
    const tileWidth = (containerWidth - totalHorizontalGaps) / row.cols;

    for (let col = 0; col < row.cols; col++) {
      const left = col * (tileWidth + gap);
      slots.push(
        toSlot(top, left, tileWidth, rowHeight, containerWidth, containerHeight, zIndex++),
      );
    }

    top += rowHeight + gap;
  }

  return slots;
}
