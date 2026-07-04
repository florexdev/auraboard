import type { WhiteboardElement } from '../types';
import { getElementAbsoluteCoords } from './geometry';

export const drawElement = (
  ctx: CanvasRenderingContext2D,
  element: WhiteboardElement,
  elements: WhiteboardElement[]
) => {
  const { x1, y1, x2, y2 } = getElementAbsoluteCoords(element, elements);
  
  ctx.save();
  ctx.globalAlpha = element.opacity;
  ctx.lineWidth = element.strokeWidth;
  ctx.strokeStyle = element.strokeColor;
  
  // Set line dash
  if (element.strokeStyle === 'dashed') {
    ctx.setLineDash([12, 6]);
  } else {
    ctx.setLineDash([]);
  }

  // Set fill color
  let fillCol = 'transparent';
  if (element.fillStyle === 'solid') {
    fillCol = element.fillColor;
  } else if (element.fillStyle === 'semi') {
    // Add alpha if it is a hex code
    if (element.fillColor.startsWith('#')) {
      fillCol = element.fillColor + '4D'; // ~30% opacity in hex
    } else {
      fillCol = 'rgba(255, 255, 255, 0.2)';
    }
  }
  ctx.fillStyle = fillCol;

  switch (element.type) {
    case 'rectangle': {
      const x = Math.min(x1, x2);
      const y = Math.min(y1, y2);
      const w = Math.abs(x1 - x2);
      const h = Math.abs(y1 - y2);
      
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      if (element.fillStyle !== 'none') {
        ctx.fill();
      }
      ctx.stroke();

      // Render shape text
      if (element.text) {
        drawCenteredText(ctx, element.text, x + w / 2, y + h / 2, w - 20, h - 20);
      }
      break;
    }
    case 'ellipse': {
      const cx = (x1 + x2) / 2;
      const cy = (y1 + y2) / 2;
      const rx = Math.abs(x1 - x2) / 2;
      const ry = Math.abs(y1 - y2) / 2;
      
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, 2 * Math.PI);
      if (element.fillStyle !== 'none') {
        ctx.fill();
      }
      ctx.stroke();

      // Render shape text
      if (element.text) {
        drawCenteredText(ctx, element.text, cx, cy, rx * 1.5 - 10, ry * 1.5 - 10);
      }
      break;
    }
    case 'line': {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      break;
    }
    case 'arrow': {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Draw arrowhead at (x2, y2)
      ctx.fillStyle = element.strokeColor;
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const arrowSize = Math.max(10, element.strokeWidth * 3);
      
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(
        x2 - arrowSize * Math.cos(angle - Math.PI / 6),
        y2 - arrowSize * Math.sin(angle - Math.PI / 6)
      );
      ctx.lineTo(
        x2 - arrowSize * Math.cos(angle + Math.PI / 6),
        y2 - arrowSize * Math.sin(angle + Math.PI / 6)
      );
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'text': {
      ctx.font = '20px "Outfit", "Inter", sans-serif';
      ctx.fillStyle = element.strokeColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';

      if (element.text) {
        const lines = element.text.split('\n');
        const lineHeight = 26;
        lines.forEach((line, idx) => {
          ctx.fillText(line, x1, y1 + idx * lineHeight);
        });
      }
      break;
    }
    case 'pen': {
      if (element.points && element.points.length > 0) {
        ctx.beginPath();
        ctx.moveTo(element.points[0].x, element.points[0].y);
        for (let i = 1; i < element.points.length; i++) {
          ctx.lineTo(element.points[i].x, element.points[i].y);
        }
        ctx.stroke();
      }
      break;
    }
  }

  ctx.restore();
};

const drawCenteredText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxWidth: number,
  maxHeight: number
) => {
  ctx.save();
  ctx.font = '16px "Outfit", "Inter", sans-serif';
  ctx.fillStyle = ctx.strokeStyle; // Use same color as stroke
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const lines = text.split('\n');
  const lineHeight = 22;
  const totalHeight = lines.length * lineHeight;

  // Simple clipping or adjust starting point
  let startY = cy - totalHeight / 2 + lineHeight / 2;
  
  lines.forEach((line, idx) => {
    // Truncate if line exceeds maxWidth
    let renderedLine = line;
    const metrics = ctx.measureText(renderedLine);
    if (metrics.width > maxWidth) {
      while (renderedLine.length > 0 && ctx.measureText(renderedLine + '...').width > maxWidth) {
        renderedLine = renderedLine.slice(0, -1);
      }
      renderedLine += '...';
    }
    
    const y = startY + idx * lineHeight;
    // Don't draw outside vertical boundary
    if (y >= cy - maxHeight / 2 - 5 && y <= cy + maxHeight / 2 + 5) {
      ctx.fillText(renderedLine, cx, y);
    }
  });

  ctx.restore();
};
