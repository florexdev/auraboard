export type ToolType = 'select' | 'pen' | 'line' | 'rectangle' | 'ellipse' | 'arrow' | 'text' | 'eraser';

export type ElementType = 'pen' | 'line' | 'rectangle' | 'ellipse' | 'arrow' | 'text';

export interface Point {
  x: number;
  y: number;
}

export interface WhiteboardElement {
  id: string;
  type: ElementType;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  points?: Point[]; // for freehand pen drawing
  text?: string;    // for text element
  
  // Styling properties
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  strokeStyle: 'solid' | 'dashed';
  fillStyle: 'none' | 'solid' | 'semi';
  opacity: number;
  
  // Connection arrows
  startConnectedTo?: string; // ID of shape at the start
  endConnectedTo?: string;   // ID of shape at the end
  startOffset?: Point;       // Relative offset from shape center for start connection
  endOffset?: Point;         // Relative offset from shape center for end connection
}

export interface Board {
  id: string;
  name: string;
  elements: WhiteboardElement[];
  createdAt: number;
  updatedAt: number;
}

export interface AISettings {
  apiKey: string;
  model: string;
  systemPrompt: string;
}

export interface HistoryState {
  past: WhiteboardElement[][];
  present: WhiteboardElement[];
  future: WhiteboardElement[][];
}
