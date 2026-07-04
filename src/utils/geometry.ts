import type { Point, WhiteboardElement } from '../types';

export const distance = (a: Point, b: Point): number => {
  return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
};

export const lineDistance = (x: number, y: number, x1: number, y1: number, x2: number, y2: number): number => {
  const A = x - x1;
  const B = y - y1;
  const C = x2 - x1;
  const D = y2 - y1;

  const dot = A * C + B * D;
  const lenSq = C * C + D * D;
  let param = -1;
  if (lenSq !== 0) {
    param = dot / lenSq;
  }

  let xx, yy;

  if (param < 0) {
    xx = x1;
    yy = y1;
  } else if (param > 1) {
    xx = x2;
    yy = y2;
  } else {
    xx = x1 + param * C;
    yy = y1 + param * D;
  }

  const dx = x - xx;
  const dy = y - yy;
  return Math.sqrt(dx * dx + dy * dy);
};

export const getElementAbsoluteCoords = (element: WhiteboardElement, elements: WhiteboardElement[]) => {
  let { x1, y1, x2, y2 } = element;

  // Resolve start connections
  if (element.type === 'arrow' && element.startConnectedTo) {
    const parent = elements.find((el) => el.id === element.startConnectedTo);
    if (parent) {
      const pcx = (parent.x1 + parent.x2) / 2;
      const pcy = (parent.y1 + parent.y2) / 2;
      const offset = element.startOffset || { x: 0, y: 0 };
      x1 = pcx + offset.x;
      y1 = pcy + offset.y;
    }
  }

  // Resolve end connections
  if (element.type === 'arrow' && element.endConnectedTo) {
    const parent = elements.find((el) => el.id === element.endConnectedTo);
    if (parent) {
      const pcx = (parent.x1 + parent.x2) / 2;
      const pcy = (parent.y1 + parent.y2) / 2;
      const offset = element.endOffset || { x: 0, y: 0 };
      x2 = pcx + offset.x;
      y2 = pcy + offset.y;
    }
  }

  return { x1, y1, x2, y2 };
};

const isNearPoint = (x: number, y: number, px: number, py: number, name: string, threshold = 8): string | null => {
  return Math.abs(x - px) < threshold && Math.abs(y - py) < threshold ? name : null;
};

export const getPositionAtElement = (
  x: number,
  y: number,
  element: WhiteboardElement,
  elements: WhiteboardElement[]
): { position: string; id: string } | null => {
  const { x1, y1, x2, y2 } = getElementAbsoluteCoords(element, elements);

  if (element.type === 'rectangle' || element.type === 'ellipse') {
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);

    const tl = isNearPoint(x, y, minX, minY, 'tl');
    const tr = isNearPoint(x, y, maxX, minY, 'tr');
    const bl = isNearPoint(x, y, minX, maxY, 'bl');
    const br = isNearPoint(x, y, maxX, maxY, 'br');

    if (tl || tr || bl || br) {
      return { position: (tl || tr || bl || br)!, id: element.id };
    }

    // Inside check
    if (element.type === 'rectangle') {
      if (x >= minX && x <= maxX && y >= minY && y <= maxY) {
        return { position: 'inside', id: element.id };
      }
    } else {
      // Ellipse check
      const cx = (x1 + x2) / 2;
      const cy = (y1 + y2) / 2;
      const rx = Math.abs(x1 - x2) / 2;
      const ry = Math.abs(y1 - y2) / 2;
      if (rx > 0 && ry > 0) {
        const val = Math.pow(x - cx, 2) / Math.pow(rx, 2) + Math.pow(y - cy, 2) / Math.pow(ry, 2);
        if (val <= 1.1) { // 1.1 allows clicking slightly outside the boundary
          return { position: 'inside', id: element.id };
        }
      }
    }
  } else if (element.type === 'line' || element.type === 'arrow') {
    const start = isNearPoint(x, y, x1, y1, 'start');
    const end = isNearPoint(x, y, x2, y2, 'end');

    if (start || end) {
      return { position: (start || end)!, id: element.id };
    }

    const dist = lineDistance(x, y, x1, y1, x2, y2);
    if (dist < 8) {
      return { position: 'inside', id: element.id };
    }
  } else if (element.type === 'text') {
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);

    if (x >= minX && x <= maxX && y >= minY && y <= maxY) {
      return { position: 'inside', id: element.id };
    }
  } else if (element.type === 'pen' && element.points) {
    // Check if clicked close to any line segment of the path
    for (let i = 0; i < element.points.length - 1; i++) {
      const p1 = element.points[i];
      const p2 = element.points[i + 1];
      if (lineDistance(x, y, p1.x, p1.y, p2.x, p2.y) < 10) {
        return { position: 'inside', id: element.id };
      }
    }
  }

  return null;
};

export const getElementAtPosition = (
  x: number,
  y: number,
  elements: WhiteboardElement[]
): { element: WhiteboardElement; position: string } | null => {
  // Check in reverse order so newer elements (drawn on top) are selected first
  for (let i = elements.length - 1; i >= 0; i--) {
    const res = getPositionAtElement(x, y, elements[i], elements);
    if (res) {
      return { element: elements[i], position: res.position };
    }
  }
  return null;
};

export const getSelectedElementsInMarquee = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  elements: WhiteboardElement[]
): WhiteboardElement[] => {
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);

  return elements.filter((el) => {
    const coords = getElementAbsoluteCoords(el, elements);
    const elMinX = Math.min(coords.x1, coords.x2);
    const elMaxX = Math.max(coords.x1, coords.x2);
    const elMinY = Math.min(coords.y1, coords.y2);
    const elMaxY = Math.max(coords.y1, coords.y2);

    return elMinX >= minX && elMaxX <= maxX && elMinY >= minY && elMaxY <= maxY;
  });
};

export const snapToGrid = (val: number, gridSize = 15): number => {
  return Math.round(val / gridSize) * gridSize;
};
