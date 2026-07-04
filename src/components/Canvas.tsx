import React, { useRef, useEffect, useState, useLayoutEffect } from 'react';
import type { Point, ToolType, WhiteboardElement } from '../types';
import {
  getElementAtPosition,
  getSelectedElementsInMarquee,
  snapToGrid,
  getElementAbsoluteCoords,
} from '../utils/geometry';
import { drawElement } from '../utils/renderer';
import { Maximize2, Minimize2, Grid } from 'lucide-react';

interface CanvasProps {
  elements: WhiteboardElement[];
  setElements: (
    action: WhiteboardElement[] | ((prevState: WhiteboardElement[]) => WhiteboardElement[]),
    overwrite?: boolean
  ) => void;
  activeTool: ToolType;
  selectedElements: WhiteboardElement[];
  setSelectedElements: (elements: WhiteboardElement[]) => void;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  strokeStyle: 'solid' | 'dashed';
  fillStyle: 'none' | 'solid' | 'semi';
  opacity: number;
  gridEnabled: boolean;
  setGridEnabled: (enabled: boolean) => void;
}

type ActionType = 'drawing' | 'moving' | 'resizing' | 'panning' | 'marquee' | 'none';

export const Canvas: React.FC<CanvasProps> = ({
  elements,
  setElements,
  activeTool,
  selectedElements,
  setSelectedElements,
  strokeColor,
  fillColor,
  strokeWidth,
  strokeStyle,
  fillStyle,
  opacity,
  gridEnabled,
  setGridEnabled,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Camera state
  const [panOffset, setPanOffset] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState<number>(1);
  const [isSpacePressed, setIsSpacePressed] = useState<boolean>(false);

  // Interaction tracking state
  const [action, setAction] = useState<ActionType>('none');
  const [startPanMousePosition, setStartPanMousePosition] = useState<Point>({ x: 0, y: 0 });
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [selectedElementPosition, setSelectedElementPosition] = useState<string | null>(null);
  
  // Marquee selection bounds
  const [marqueeStart, setMarqueeStart] = useState<Point>({ x: 0, y: 0 });
  const [marqueeEnd, setMarqueeEnd] = useState<Point>({ x: 0, y: 0 });

  // Floating text editor state
  const [textEditor, setTextEditor] = useState<{
    id: string;
    x: number;
    y: number;
    value: string;
    isEditingExisting?: boolean;
  } | null>(null);

  // Create a tracking ref for elements so canvas render loop has latest state without rebuild
  const elementsRef = useRef<WhiteboardElement[]>(elements);
  elementsRef.current = elements;

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Focus textarea when text editor opens (using small delay to settle browser focus)
  useEffect(() => {
    if (textEditor && textareaRef.current) {
      const timer = setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
          if (textEditor.isEditingExisting) {
            const len = textareaRef.current.value.length;
            textareaRef.current.setSelectionRange(len, len);
          }
        }
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [textEditor]);

  // Key press listeners for panning spacebar and shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpacePressed(true);
        if (e.target === document.body) {
          e.preventDefault();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpacePressed(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Set canvas bounds dynamically
  const [dimensions, setDimensions] = useState({ width: window.innerWidth, height: window.innerHeight });
  
  useEffect(() => {
    const handleResize = () => {
      setDimensions({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Screen coordinate to Canvas space coordinate conversion
  const getCanvasCoordinates = (clientX: number, clientY: number): Point => {
    if (!canvasRef.current) return { x: 0, y: 0 };
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: (clientX - rect.left - panOffset.x) / zoom,
      y: (clientY - rect.top - panOffset.y) / zoom,
    };
  };

  // Generate unique IDs
  const generateId = () => Math.random().toString(36).substring(2, 9);

  // Redraw canvas
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    // Apply pan & zoom
    ctx.translate(panOffset.x, panOffset.y);
    ctx.scale(zoom, zoom);

    // Draw Grid if enabled
    if (gridEnabled) {
      drawGrid(ctx, canvas.width, canvas.height, panOffset, zoom);
    }

    // Render whiteboard elements
    elements.forEach((el) => {
      drawElement(ctx, el, elements);
    });

    // Draw selection outlines and resize handles
    selectedElements.forEach((el) => {
      drawSelectionOutline(ctx, el, elements, zoom);
    });

    // Draw current marquee bounds
    if (action === 'marquee') {
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.4)';
      ctx.lineWidth = 1 / zoom;
      ctx.fillStyle = 'rgba(129, 140, 248, 0.05)';
      ctx.setLineDash([6, 3]);
      
      const x = Math.min(marqueeStart.x, marqueeEnd.x);
      const y = Math.min(marqueeStart.y, marqueeEnd.y);
      const w = Math.abs(marqueeStart.x - marqueeEnd.x);
      const h = Math.abs(marqueeStart.y - marqueeEnd.y);
      
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }, [elements, panOffset, zoom, selectedElements, action, marqueeStart, marqueeEnd, gridEnabled]);

  const drawGrid = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    offset: Point,
    zoomFactor: number
  ) => {
    const size = 30; // Grid spacing
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 1 / zoomFactor;

    const startX = -offset.x / zoomFactor;
    const endX = (width - offset.x) / zoomFactor;
    const startY = -offset.y / zoomFactor;
    const endY = (height - offset.y) / zoomFactor;

    // Adjust grid offsets to make it infinite
    const firstGridX = Math.floor(startX / size) * size;
    const firstGridY = Math.floor(startY / size) * size;

    ctx.beginPath();
    for (let x = firstGridX; x <= endX; x += size) {
      ctx.moveTo(x, startY);
      ctx.lineTo(x, endY);
    }
    for (let y = firstGridY; y <= endY; y += size) {
      ctx.moveTo(startX, y);
      ctx.lineTo(endX, y);
    }
    ctx.stroke();
  };

  const drawSelectionOutline = (
    ctx: CanvasRenderingContext2D,
    element: WhiteboardElement,
    elementsList: WhiteboardElement[],
    zoomFactor: number
  ) => {
    const { x1, y1, x2, y2 } = getElementAbsoluteCoords(element, elementsList);
    ctx.save();
    ctx.strokeStyle = '#818cf8'; // Neon violet-blue
    ctx.lineWidth = 1.5 / zoomFactor;
    ctx.setLineDash([5 / zoomFactor, 3 / zoomFactor]);

    const handleSize = 8 / zoomFactor;

    if (element.type === 'rectangle' || element.type === 'ellipse' || element.type === 'text') {
      const minX = Math.min(x1, x2);
      const maxX = Math.max(x1, x2);
      const minY = Math.min(y1, y2);
      const maxY = Math.max(y1, y2);

      // Outline rectangle bounding box
      ctx.strokeRect(minX, minY, maxX - minX, maxY - minY);

      // Draw Corner Handles
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 1.5 / zoomFactor;
      ctx.setLineDash([]);

      const handleCoords = [
        [minX, minY], // tl
        [maxX, minY], // tr
        [minX, maxY], // bl
        [maxX, maxY], // br
      ];

      handleCoords.forEach(([hx, hy]) => {
        ctx.fillRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
        ctx.strokeRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
      });
    } else if (element.type === 'line' || element.type === 'arrow') {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 1.5 / zoomFactor;
      ctx.setLineDash([]);

      // Start handle
      ctx.fillRect(x1 - handleSize / 2, y1 - handleSize / 2, handleSize, handleSize);
      ctx.strokeRect(x1 - handleSize / 2, y1 - handleSize / 2, handleSize, handleSize);

      // End handle
      ctx.fillRect(x2 - handleSize / 2, y2 - handleSize / 2, handleSize, handleSize);
      ctx.strokeRect(x2 - handleSize / 2, y2 - handleSize / 2, handleSize, handleSize);
    }

    ctx.restore();
  };

  // Interaction handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Left click only
    if (e.button !== 0 && e.button !== 1) return;

    // Trigger pan on middle click or Space + click
    if (e.button === 1 || isSpacePressed) {
      setAction('panning');
      setStartPanMousePosition({ x: e.clientX, y: e.clientY });
      return;
    }

    const { x, y } = getCanvasCoordinates(e.clientX, e.clientY);

    // ERASER Mode
    if (activeTool === 'eraser') {
      const hit = getElementAtPosition(x, y, elements);
      if (hit) {
        setElements((prev) => prev.filter((el) => el.id !== hit.element.id));
      }
      setAction('drawing'); // Treat drawing as eraser trail
      return;
    }

    // SELECT Mode
    if (activeTool === 'select') {
      const hit = getElementAtPosition(x, y, elements);

      if (hit) {
        setSelectedElementId(hit.element.id);
        setSelectedElementPosition(hit.position);

        const isAlreadySelected = selectedElements.some((el) => el.id === hit.element.id);

        if (hit.position === 'inside') {
          setAction('moving');
          // If shift key is held, add to selection, else replace selection
          if (e.shiftKey) {
            if (isAlreadySelected) {
              setSelectedElements(selectedElements.filter((el) => el.id !== hit.element.id));
            } else {
              setSelectedElements([...selectedElements, hit.element]);
            }
          } else {
            if (!isAlreadySelected) {
              setSelectedElements([hit.element]);
            }
          }
        } else {
          // Handle click
          setAction('resizing');
          setSelectedElements([hit.element]);
        }
      } else {
        // Selection marquee
        setAction('marquee');
        setMarqueeStart({ x, y });
        setMarqueeEnd({ x, y });
        setSelectedElements([]);
      }
      return;
    }

    // TEXT Tool
    if (activeTool === 'text') {
      e.preventDefault();
      const id = generateId();
      setTextEditor({
        id,
        x: e.clientX,
        y: e.clientY,
        value: '',
      });
      return;
    }

    // DRAWING shapes/pen/lines
    const id = generateId();
    const snapX = gridEnabled ? snapToGrid(x) : x;
    const snapY = gridEnabled ? snapToGrid(y) : y;

    const newElement: WhiteboardElement = {
      id,
      type: activeTool as any,
      x1: snapX,
      y1: snapY,
      x2: snapX,
      y2: snapY,
      strokeColor,
      fillColor,
      strokeWidth,
      strokeStyle,
      fillStyle,
      opacity,
      points: activeTool === 'pen' ? [{ x, y }] : undefined,
    };

    // Smart arrow connectors down phase
    if (activeTool === 'arrow') {
      const startHit = getElementAtPosition(x, y, elements.filter((el) => el.type !== 'arrow' && el.type !== 'line'));
      if (startHit && startHit.position === 'inside') {
        newElement.startConnectedTo = startHit.element.id;
        const cx = (startHit.element.x1 + startHit.element.x2) / 2;
        const cy = (startHit.element.y1 + startHit.element.y2) / 2;
        newElement.startOffset = { x: snapX - cx, y: snapY - cy };
      }
    }

    setAction('drawing');
    setSelectedElementId(id);
    setSelectedElementPosition(null);
    setElements((prev) => [...prev, newElement]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = getCanvasCoordinates(e.clientX, e.clientY);

    // 1. Panning the canvas
    if (action === 'panning') {
      const dx = e.clientX - startPanMousePosition.x;
      const dy = e.clientY - startPanMousePosition.y;
      setPanOffset((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
      setStartPanMousePosition({ x: e.clientX, y: e.clientY });
      return;
    }

    // 2. Eraser active pointer trail
    if (activeTool === 'eraser' && action === 'drawing') {
      const hit = getElementAtPosition(x, y, elements);
      if (hit) {
        setElements((prev) => prev.filter((el) => el.id !== hit.element.id));
        setSelectedElements([]);
      }
      return;
    }

    // 3. Selection Marquee
    if (action === 'marquee') {
      setMarqueeEnd({ x, y });
      const matches = getSelectedElementsInMarquee(marqueeStart.x, marqueeStart.y, x, y, elements);
      setSelectedElements(matches);
      return;
    }

    // 4. Drawing element updates
    if (action === 'drawing' && selectedElementId) {
      const index = elements.findIndex((el) => el.id === selectedElementId);
      if (index === -1) return;

      const element = elements[index];
      const updatedElements = [...elements];

      const snapX = gridEnabled ? snapToGrid(x) : x;
      const snapY = gridEnabled ? snapToGrid(y) : y;

      if (element.type === 'pen') {
        const points = element.points ? [...element.points, { x, y }] : [{ x, y }];
        updatedElements[index] = {
          ...element,
          points,
        };
      } else {
        updatedElements[index] = {
          ...element,
          x2: snapX,
          y2: snapY,
        };
      }

      setElements(updatedElements, true);
      return;
    }

    // 5. Moving element updates
    if (action === 'moving' && selectedElements.length > 0) {
      // Calculate delta displacement in canvas coordinate space
      const dx = e.movementX / zoom;
      const dy = e.movementY / zoom;

      setElements((prev) => {
        return prev.map((el) => {
          const isSelected = selectedElements.some((sel) => sel.id === el.id);
          if (!isSelected) return el;

          // If it is a pen element, shift all points smoothly
          if (el.type === 'pen' && el.points) {
            return {
              ...el,
              points: el.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
            };
          }

          let snapDx = dx;
          let snapDy = dy;
          if (gridEnabled) {
            // Apply grid snapping relative to displacement
            snapDx = Math.round(dx / 15) * 15;
            snapDy = Math.round(dy / 15) * 15;
          }

          return {
            ...el,
            x1: el.x1 + snapDx,
            y1: el.y1 + snapDy,
            x2: el.x2 + snapDx,
            y2: el.y2 + snapDy,
          };
        });
      }, true);
      return;
    }

    // 6. Resizing element updates
    if (action === 'resizing' && selectedElements.length === 1 && selectedElementId && selectedElementPosition) {
      const index = elements.findIndex((el) => el.id === selectedElementId);
      if (index === -1) return;

      const element = elements[index];
      const updatedElements = [...elements];

      const snapX = gridEnabled ? snapToGrid(x) : x;
      const snapY = gridEnabled ? snapToGrid(y) : y;

      // Handle arrow/line connection handles
      if (element.type === 'line' || element.type === 'arrow') {
        if (selectedElementPosition === 'start') {
          updatedElements[index] = {
            ...element,
            x1: snapX,
            y1: snapY,
            startConnectedTo: undefined, // Break connection on drag
            startOffset: undefined,
          };
        } else if (selectedElementPosition === 'end') {
          updatedElements[index] = {
            ...element,
            x2: snapX,
            y2: snapY,
            endConnectedTo: undefined, // Break connection on drag
            endOffset: undefined,
          };
        }
      } else {
        // Resize rectangular shapes (rectangle, ellipse, text bounding boxes)
        if (selectedElementPosition === 'tl') {
          updatedElements[index] = { ...element, x1: snapX, y1: snapY };
        } else if (selectedElementPosition === 'tr') {
          updatedElements[index] = { ...element, x2: snapX, y1: snapY };
        } else if (selectedElementPosition === 'bl') {
          updatedElements[index] = { ...element, x1: snapX, y2: snapY };
        } else if (selectedElementPosition === 'br') {
          updatedElements[index] = { ...element, x2: snapX, y2: snapY };
        }
      }

      setElements(updatedElements, true);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = getCanvasCoordinates(e.clientX, e.clientY);

    // Snap to grid end positions
    const snapX = gridEnabled ? snapToGrid(x) : x;
    const snapY = gridEnabled ? snapToGrid(y) : y;

    // Arrow connection snapping on PointerUp
    if (action === 'drawing' && selectedElementId) {
      const index = elements.findIndex((el) => el.id === selectedElementId);
      if (index !== -1 && elements[index].type === 'arrow') {
        const arrow = elements[index];
        const endHit = getElementAtPosition(x, y, elements.filter((el) => el.id !== arrow.id && el.type !== 'arrow' && el.type !== 'line'));
        
        if (endHit && endHit.position === 'inside') {
          const updated = [...elements];
          updated[index] = {
            ...arrow,
            endConnectedTo: endHit.element.id,
            endOffset: {
              x: snapX - (endHit.element.x1 + endHit.element.x2) / 2,
              y: snapY - (endHit.element.y1 + endHit.element.y2) / 2,
            },
          };
          setElements(updated, true);
        }
      }
    }

    // Resizing connection attachment on PointerUp
    if (action === 'resizing' && selectedElementId && selectedElementPosition) {
      const index = elements.findIndex((el) => el.id === selectedElementId);
      if (index !== -1 && elements[index].type === 'arrow') {
        const arrow = elements[index];
        const hit = getElementAtPosition(x, y, elements.filter((el) => el.id !== arrow.id && el.type !== 'arrow' && el.type !== 'line'));
        
        if (hit && hit.position === 'inside') {
          const updated = [...elements];
          const cx = (hit.element.x1 + hit.element.x2) / 2;
          const cy = (hit.element.y1 + hit.element.y2) / 2;
          const offset = { x: snapX - cx, y: snapY - cy };

          if (selectedElementPosition === 'start') {
            updated[index] = {
              ...arrow,
              startConnectedTo: hit.element.id,
              startOffset: offset,
            };
          } else if (selectedElementPosition === 'end') {
            updated[index] = {
              ...arrow,
              endConnectedTo: hit.element.id,
              endOffset: offset,
            };
          }
          setElements(updated, true);
        }
      }
    }

    // Commit state history by doing a final write with overwrite = false
    if (action === 'drawing' || action === 'moving' || action === 'resizing') {
      // Re-trigger layout sync write to finalize history state entry
      setElements((prev) => [...prev]);
    }

    setAction('none');
    setSelectedElementId(null);
    setSelectedElementPosition(null);
  };

  // Zoom logic
  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const zoomIntensity = 0.08;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const mouseX = e.clientX - canvas.getBoundingClientRect().left;
    const mouseY = e.clientY - canvas.getBoundingClientRect().top;

    // Zoom math relative to cursor coordinates
    const wheel = e.deltaY < 0 ? 1 : -1;
    const zoomFactor = Math.exp(wheel * zoomIntensity);

    const newZoom = Math.min(Math.max(zoom * zoomFactor, 0.15), 6);

    // Adjust camera panOffset to zoom centered on cursor pointer
    const canvasX = (mouseX - panOffset.x) / zoom;
    const canvasY = (mouseY - panOffset.y) / zoom;

    setZoom(newZoom);
    setPanOffset({
      x: mouseX - canvasX * newZoom,
      y: mouseY - canvasY * newZoom,
    });
  };

  // Text editor submission
  const handleTextSubmit = () => {
    if (!textEditor) return;
    const { id, x, y, value, isEditingExisting } = textEditor;
    setTextEditor(null);

    // If editing existing shape element
    if (isEditingExisting) {
      const trimmed = value.trim();
      setElements((prev) => {
        // If it's a pure text box and has been cleared, delete it
        if (!trimmed) {
          const el = prev.find((item) => item.id === id);
          if (el && el.type === 'text') {
            return prev.filter((item) => item.id !== id);
          }
        }
        return prev.map((el) => {
          if (el.id === id) {
            return { ...el, text: trimmed };
          }
          return el;
        });
      });
      return;
    }

    if (!value.trim()) return;

    const coords = getCanvasCoordinates(x, y);
    const snapX = gridEnabled ? snapToGrid(coords.x) : coords.x;
    const snapY = gridEnabled ? snapToGrid(coords.y) : coords.y;

    const textLength = value.trim().length;
    // Rough estimate of box size
    const boxW = Math.max(120, textLength * 9);
    const boxH = 40;

    const newElement: WhiteboardElement = {
      id,
      type: 'text',
      x1: snapX,
      y1: snapY,
      x2: snapX + boxW,
      y2: snapY + boxH,
      text: value.trim(),
      strokeColor,
      fillColor,
      strokeWidth,
      strokeStyle,
      fillStyle,
      opacity,
    };

    setElements((prev) => [...prev, newElement]);
  };

  // Double click shape to edit text inside it
  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x, y } = getCanvasCoordinates(e.clientX, e.clientY);
    const hit = getElementAtPosition(x, y, elements);
    
    if (hit && (hit.element.type === 'rectangle' || hit.element.type === 'ellipse' || hit.element.type === 'text')) {
      const el = hit.element;
      setTextEditor({
        id: el.id,
        x: e.clientX,
        y: e.clientY,
        value: el.text || '',
        isEditingExisting: true,
      });
    }
  };

  // Determine cursor styles based on hover location
  const getCursorStyle = (): string => {
    if (isSpacePressed || action === 'panning') return 'grab';
    if (activeTool === 'eraser') return 'crosshair';
    if (activeTool === 'text') return 'text';
    if (activeTool === 'select') {
      // Return custom cursors based on handle hover. Since PointerMove handles it, 
      // we'll apply cursors dynamically or standard cursors.
      return 'default';
    }
    return 'crosshair';
  };

  return (
    <div
      ref={containerRef}
      className="canvas-container"
      style={{ width: '100%', height: '100%', position: 'relative' }}
    >
      <canvas
        ref={canvasRef}
        width={dimensions.width}
        height={dimensions.height}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
        style={{
          display: 'block',
          cursor: getCursorStyle(),
        }}
      />

      {/* Floating Canvas Camera Actions */}
      <div className="camera-controls-bar glass-panel">
        <button onClick={() => setZoom((prev) => Math.min(prev + 0.1, 5))} title="Zoom In">
          <Maximize2 size={15} />
        </button>
        <span className="zoom-text">{Math.round(zoom * 100)}%</span>
        <button onClick={() => setZoom((prev) => Math.max(prev - 0.1, 0.2))} title="Zoom Out">
          <Minimize2 size={15} />
        </button>
        <div className="toolbar-divider" />
        <button
          onClick={() => setGridEnabled(!gridEnabled)}
          className={`grid-btn ${gridEnabled ? 'active' : ''}`}
          title="Toggle Grid (Ctrl+G)"
        >
          <Grid size={15} />
        </button>
      </div>

      {/* Dynamic Text Editor Overlay */}
      {(() => {
        if (!textEditor) return null;
        const canvasRect = canvasRef.current?.getBoundingClientRect() || { left: 0, top: 0 };
        const editorLeft = textEditor.x - canvasRect.left;
        const editorTop = textEditor.y - canvasRect.top;

        return (
          <textarea
            ref={textareaRef}
            value={textEditor.value}
            onChange={(e) => setTextEditor({ ...textEditor, value: e.target.value })}
            onBlur={handleTextSubmit}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleTextSubmit();
              } else if (e.key === 'Escape') {
                setTextEditor(null);
              }
            }}
            style={{
              position: 'absolute',
              left: `${editorLeft}px`,
              top: `${editorTop}px`,
              font: '20px "Outfit", "Inter", sans-serif',
              color: '#ffffff', // Guarantee visibility on dark background
              background: '#1a1a24',
              border: '1px solid #818cf8',
              borderRadius: '6px',
              outline: 'none',
              padding: '8px',
              resize: 'both',
              zIndex: 1000,
              whiteSpace: 'pre-wrap',
              width: '220px',    // Override global width: 100%
              height: 'auto',
              minWidth: '150px',
              minHeight: '40px',
              transition: 'none', // Prevent layout transition delays when typing
            }}
          />
        );
      })()}
    </div>
  );
};
