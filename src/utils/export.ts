import type { WhiteboardElement } from '../types';
import { getElementAbsoluteCoords } from './geometry';
import { drawElement } from './renderer';

// Helper to trigger file download
const downloadFile = (content: string, contentType: string, fileName: string) => {
  const blob = new Blob([content], { type: contentType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
};

export const exportToJSON = (elements: WhiteboardElement[], boardName: string) => {
  const jsonString = JSON.stringify(elements, null, 2);
  downloadFile(jsonString, 'application/json', `${boardName.toLowerCase().replace(/\s+/g, '_')}_board.json`);
};

export const importFromJSON = (file: File): Promise<WhiteboardElement[]> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const elements = JSON.parse(e.target?.result as string) as WhiteboardElement[];
        if (Array.isArray(elements)) {
          resolve(elements);
        } else {
          reject(new Error('Invalid file format: Top-level is not an array.'));
        }
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Error reading file.'));
    reader.readAsText(file);
  });
};

export const exportToSVG = (elements: WhiteboardElement[], boardName: string) => {
  if (elements.length === 0) return;

  // Compute bounding box
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  elements.forEach((el) => {
    const { x1, y1, x2, y2 } = getElementAbsoluteCoords(el, elements);
    if (el.type === 'pen' && el.points) {
      el.points.forEach((p) => {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      });
    } else {
      minX = Math.min(minX, x1, x2);
      minY = Math.min(minY, y1, y2);
      maxX = Math.max(maxX, x1, x2);
      maxY = Math.max(maxY, y1, y2);
    }
  });

  const padding = 20;
  minX -= padding;
  minY -= padding;
  maxX += padding;
  maxY += padding;

  const width = maxX - minX;
  const height = maxY - minY;

  let svgContent = `<svg width="${width}" height="${height}" viewBox="${minX} ${minY} ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="background-color: #121214;">\n`;

  elements.forEach((el) => {
    const { x1, y1, x2, y2 } = getElementAbsoluteCoords(el, elements);
    const stroke = el.strokeColor;
    const strokeWidth = el.strokeWidth;
    const opacity = el.opacity;
    const strokeDash = el.strokeStyle === 'dashed' ? 'stroke-dasharray="12,6"' : '';
    
    let fill = 'none';
    if (el.fillStyle === 'solid') {
      fill = el.fillColor;
    } else if (el.fillStyle === 'semi') {
      fill = el.fillColor + '4D'; // ~30% opacity
    }

    switch (el.type) {
      case 'rectangle': {
        const x = Math.min(x1, x2);
        const y = Math.min(y1, y2);
        const w = Math.abs(x1 - x2);
        const h = Math.abs(y1 - y2);
        svgContent += `  <rect x="${x}" y="${y}" width="${w}" height="${h}" stroke="${stroke}" fill="${fill}" stroke-width="${strokeWidth}" opacity="${opacity}" ${strokeDash} />\n`;
        if (el.text) {
          svgContent += `  <text x="${x + w / 2}" y="${y + h / 2}" fill="${stroke}" font-size="16" font-family="'Outfit', sans-serif" text-anchor="middle" dominant-baseline="middle" opacity="${opacity}">${el.text}</text>\n`;
        }
        break;
      }
      case 'ellipse': {
        const cx = (x1 + x2) / 2;
        const cy = (y1 + y2) / 2;
        const rx = Math.abs(x1 - x2) / 2;
        const ry = Math.abs(y1 - y2) / 2;
        svgContent += `  <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" stroke="${stroke}" fill="${fill}" stroke-width="${strokeWidth}" opacity="${opacity}" ${strokeDash} />\n`;
        if (el.text) {
          svgContent += `  <text x="${cx}" y="${cy}" fill="${stroke}" font-size="16" font-family="'Outfit', sans-serif" text-anchor="middle" dominant-baseline="middle" opacity="${opacity}">${el.text}</text>\n`;
        }
        break;
      }
      case 'line': {
        svgContent += `  <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${strokeWidth}" opacity="${opacity}" ${strokeDash} />\n`;
        break;
      }
      case 'arrow': {
        svgContent += `  <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${strokeWidth}" opacity="${opacity}" ${strokeDash} />\n`;
        // Arrow head
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const size = Math.max(10, strokeWidth * 3);
        const ax1 = x2 - size * Math.cos(angle - Math.PI / 6);
        const ay1 = y2 - size * Math.sin(angle - Math.PI / 6);
        const ax2 = x2 - size * Math.cos(angle + Math.PI / 6);
        const ay2 = y2 - size * Math.sin(angle + Math.PI / 6);
        svgContent += `  <polygon points="${x2},${y2} ${ax1},${ay1} ${ax2},${ay2}" fill="${stroke}" opacity="${opacity}" />\n`;
        break;
      }
      case 'text': {
        if (el.text) {
          const lines = el.text.split('\n');
          const lineHeight = 26;
          lines.forEach((line, idx) => {
            svgContent += `  <text x="${x1}" y="${y1 + idx * lineHeight}" fill="${stroke}" font-size="20" font-family="'Outfit', sans-serif" alignment-baseline="hanging" opacity="${opacity}">${line}</text>\n`;
          });
        }
        break;
      }
      case 'pen': {
        if (el.points && el.points.length > 0) {
          let pathD = `M ${el.points[0].x} ${el.points[0].y}`;
          for (let i = 1; i < el.points.length; i++) {
            pathD += ` L ${el.points[i].x} ${el.points[i].y}`;
          }
          svgContent += `  <path d="${pathD}" stroke="${stroke}" fill="none" stroke-width="${strokeWidth}" opacity="${opacity}" />\n`;
        }
        break;
      }
    }
  });

  svgContent += '</svg>';
  downloadFile(svgContent, 'image/svg+xml', `${boardName.toLowerCase().replace(/\s+/g, '_')}_board.svg`);
};

export const exportToPNG = (elements: WhiteboardElement[], boardName: string) => {
  if (elements.length === 0) return;

  // Compute bounding box
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  elements.forEach((el) => {
    const { x1, y1, x2, y2 } = getElementAbsoluteCoords(el, elements);
    if (el.type === 'pen' && el.points) {
      el.points.forEach((p) => {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      });
    } else {
      minX = Math.min(minX, x1, x2);
      minY = Math.min(minY, y1, y2);
      maxX = Math.max(maxX, x1, x2);
      maxY = Math.max(maxY, x1, x2); // Wait, maxY should be math.max of y1, y2!
      // Typo here: let's fix it
    }
  });
  
  // Wait, let's fix the minY, maxY logic for general elements:
  minX = Infinity;
  minY = Infinity;
  maxX = -Infinity;
  maxY = -Infinity;
  elements.forEach((el) => {
    const { x1, y1, x2, y2 } = getElementAbsoluteCoords(el, elements);
    if (el.type === 'pen' && el.points) {
      el.points.forEach((p) => {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      });
    } else {
      minX = Math.min(minX, x1, x2);
      minY = Math.min(minY, y1, y2);
      maxX = Math.max(maxX, x1, x2);
      maxY = Math.max(maxY, y1, y2);
    }
  });

  const padding = 30;
  minX -= padding;
  minY -= padding;
  maxX += padding;
  maxY += padding;

  const width = maxX - minX;
  const height = maxY - minY;

  const canvas = document.createElement('canvas');
  // High res export (scale by 2 for Retina quality)
  const dpr = 2;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(dpr, dpr);
  
  // Fill background
  ctx.fillStyle = '#121214';
  ctx.fillRect(0, 0, width, height);

  // Translate offset
  ctx.translate(-minX, -minY);

  elements.forEach((el) => {
    drawElement(ctx, el, elements);
  });

  canvas.toBlob((blob) => {
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${boardName.toLowerCase().replace(/\s+/g, '_')}_board.png`;
      a.click();
      URL.revokeObjectURL(url);
    }
  }, 'image/png');
};
