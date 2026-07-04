import { useState, useEffect, useRef } from 'react';
import type { ToolType, WhiteboardElement, Board, AISettings } from './types';
import { useHistory } from './hooks/useHistory';
import { Canvas } from './components/Canvas';
import { Toolbar } from './components/Toolbar';
import { Properties } from './components/Properties';
import { AISidebar } from './components/AISidebar';
import { BoardList } from './components/BoardList';
import { Settings } from './components/Settings';
import { Upload, Edit3 } from 'lucide-react';
import { exportToJSON, exportToPNG, exportToSVG, importFromJSON } from './utils/export';

const DEFAULT_AI_SETTINGS: AISettings = {
  apiKey: '',
  model: 'cohere/north-mini-code:free',
  systemPrompt: 'You are an advanced visual assistant helping users build structural flowcharts and designs. Give helpful suggestions.',
};

const DEFAULT_BOARD = (): Board => ({
  id: 'board-1',
  name: 'First Whiteboard',
  elements: [],
  createdAt: Date.now(),
  updatedAt: Date.now(),
});

function App() {
  // 1. Core Boards & Settings States (loaded from LocalStorage)
  const [boards, setBoards] = useState<Board[]>(() => {
    const saved = localStorage.getItem('ai_whiteboard_boards');
    return saved ? JSON.parse(saved) : [DEFAULT_BOARD()];
  });

  const [currentBoardId, setCurrentBoardId] = useState<string>(() => {
    const saved = localStorage.getItem('ai_whiteboard_current_id');
    return saved || 'board-1';
  });

  const [aiSettings, setAiSettings] = useState<AISettings>(() => {
    const saved = localStorage.getItem('ai_whiteboard_ai_settings');
    return saved ? JSON.parse(saved) : DEFAULT_AI_SETTINGS;
  });

  // Find active board
  const activeBoard = boards.find((b) => b.id === currentBoardId) || boards[0];

  // 2. Undo/Redo History Hook
  const [elements, setElements, undo, redo, resetHistory, canUndo, canRedo] = useHistory(
    activeBoard.elements
  );

  // 3. Selection & Style States
  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [selectedElements, setSelectedElements] = useState<WhiteboardElement[]>([]);
  const [gridEnabled, setGridEnabled] = useState<boolean>(true);

  // Default drawing properties
  const [strokeColor, setStrokeColor] = useState<string>('#ffffff');
  const [fillColor, setFillColor] = useState<string>('#818cf8');
  const [strokeWidth, setStrokeWidth] = useState<number>(2);
  const [strokeStyle, setStrokeStyle] = useState<'solid' | 'dashed'>('solid');
  const [fillStyle, setFillStyle] = useState<'none' | 'solid' | 'semi'>('none');
  const [opacity, setOpacity] = useState<number>(1.0);

  // 4. Panels Overlay State
  const [isBoardsOpen, setIsBoardsOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAISidebarOpen, setIsAISidebarOpen] = useState(false);
  
  // Board Rename Mode
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(activeBoard.name);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync active board elements back to local boards state
  useEffect(() => {
    setBoards((prev) =>
      prev.map((b) =>
        b.id === currentBoardId ? { ...b, elements, updatedAt: Date.now() } : b
      )
    );
  }, [elements, currentBoardId]);

  // Persist boards state to LocalStorage
  useEffect(() => {
    localStorage.setItem('ai_whiteboard_boards', JSON.stringify(boards));
  }, [boards]);

  // Persist current board ID
  useEffect(() => {
    localStorage.setItem('ai_whiteboard_current_id', currentBoardId);
    
    // Load elements for this board into history hook
    const board = boards.find((b) => b.id === currentBoardId);
    if (board) {
      resetHistory(board.elements);
      setSelectedElements([]);
      setRenameValue(board.name);
    }
  }, [currentBoardId]);

  // Persist AI Settings
  useEffect(() => {
    localStorage.setItem('ai_whiteboard_ai_settings', JSON.stringify(aiSettings));
  }, [aiSettings]);

  // Sync selected element changes back to all elements
  const handlePropertyChange = (key: string, value: any) => {
    // If no element selected, update drawing default style
    if (selectedElements.length === 0) {
      if (key === 'strokeColor') setStrokeColor(value);
      if (key === 'fillColor') setFillColor(value);
      if (key === 'strokeWidth') setStrokeWidth(value);
      if (key === 'strokeStyle') setStrokeStyle(value);
      if (key === 'fillStyle') setFillStyle(value);
      if (key === 'opacity') setOpacity(value);
      return;
    }

    // Otherwise, edit property on selected elements and write history
    const updated = elements.map((el) => {
      const isSelected = selectedElements.some((sel) => sel.id === el.id);
      if (isSelected) {
        return { ...el, [key]: value };
      }
      return el;
    });

    setElements(updated);

    // Update active selections
    setSelectedElements((prev) =>
      prev.map((el) => {
        const found = updated.find((u) => u.id === el.id);
        return found ? found : el;
      })
    );
  };

  // Keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isInputFocused =
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement ||
        document.activeElement?.hasAttribute('contenteditable');

      if (isInputFocused) return;

      // Tool Switch keys
      if (e.key.toLowerCase() === 'v') setActiveTool('select');
      if (e.key.toLowerCase() === 'p') setActiveTool('pen');
      if (e.key.toLowerCase() === 'l') setActiveTool('line');
      if (e.key.toLowerCase() === 'r') setActiveTool('rectangle');
      if (e.key.toLowerCase() === 'o') setActiveTool('ellipse');
      if (e.key.toLowerCase() === 'a') setActiveTool('arrow');
      if (e.key.toLowerCase() === 't') setActiveTool('text');
      if (e.key.toLowerCase() === 'e') setActiveTool('eraser');

      // Undo / Redo
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      }

      // Delete elements
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedElements.length > 0) {
          const idsToDelete = selectedElements.map((sel) => sel.id);
          // Delete elements and break arrows that connect to deleted shapes
          const updated = elements
            .filter((el) => !idsToDelete.includes(el.id))
            .map((el) => {
              let updatedEl = { ...el };
              if (el.startConnectedTo && idsToDelete.includes(el.startConnectedTo)) {
                updatedEl.startConnectedTo = undefined;
                updatedEl.startOffset = undefined;
              }
              if (el.endConnectedTo && idsToDelete.includes(el.endConnectedTo)) {
                updatedEl.endConnectedTo = undefined;
                updatedEl.endOffset = undefined;
              }
              return updatedEl;
            });
          
          setElements(updated);
          setSelectedElements([]);
        }
      }

      // Esc to clear selection
      if (e.key === 'Escape') {
        setSelectedElements([]);
        setActiveTool('select');
      }

      // Ctrl + G toggles grid
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setGridEnabled((g) => !g);
      }

      // Ctrl + Space toggles AI Sidebar
      if ((e.ctrlKey || e.metaKey) && e.code === 'Space') {
        e.preventDefault();
        setIsAISidebarOpen((s) => !s);
      }

      // Ctrl + O toggles boards list
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        setIsBoardsOpen((b) => !b);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [elements, selectedElements, undo, redo]);

  // Board management callbacks
  const handleCreateBoard = (name: string) => {
    const id = `board-${Date.now()}`;
    const newBoard: Board = {
      id,
      name,
      elements: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setBoards((prev) => [...prev, newBoard]);
    setCurrentBoardId(id);
  };

  const handleDeleteBoard = (id: string) => {
    if (boards.length <= 1) return;
    const remaining = boards.filter((b) => b.id !== id);
    setBoards(remaining);
    // Switch to another board
    if (currentBoardId === id) {
      setCurrentBoardId(remaining[0].id);
    }
  };

  const handleRenameBoard = () => {
    if (renameValue.trim()) {
      setBoards((prev) =>
        prev.map((b) => (b.id === currentBoardId ? { ...b, name: renameValue.trim() } : b))
      );
      setIsRenaming(false);
    }
  };

  // Add items returned by the AI directly to canvas
  const handleAddAIElements = (newElements: WhiteboardElement[]) => {
    // If elements are replacements (overlapping IDs), map them
    const newIds = newElements.map(n => n.id);
    const filtered = elements.filter(el => !newIds.includes(el.id));
    setElements([...filtered, ...newElements]);
  };

  // Import JSON configuration
  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      const imported = await importFromJSON(files[0]);
      setElements(imported);
      setSelectedElements([]);
      alert('Board imported successfully.');
    } catch (err: any) {
      alert(`Import failed: ${err.message}`);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="app-container" style={{ display: 'flex', width: '100%', height: '100%', position: 'relative' }}>
      
      {/* 1. Header Toolbar Overlay */}
      <div className="canvas-header-container" style={{ position: 'absolute', top: '16px', left: '16px', right: '16px', display: 'flex', flexDirection: 'column', gap: '8px', zIndex: 100, pointerEvents: 'none' }}>
        
        {/* Title and File Operations */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pointerEvents: 'auto' }}>
          
          <div className="board-title-card glass-panel" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 16px' }}>
            {isRenaming ? (
              <input
                type="text"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onBlur={handleRenameBoard}
                onKeyDown={(e) => e.key === 'Enter' && handleRenameBoard()}
                autoFocus
                style={{ width: '150px', background: 'rgba(0,0,0,0.2)', border: 'none', padding: '2px 4px' }}
              />
            ) : (
              <div
                style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
                onDoubleClick={() => setIsRenaming(true)}
                title="Double click to rename"
              >
                <span style={{ fontWeight: 600, fontSize: '15px' }}>{activeBoard.name}</span>
                <Edit3 size={13} className="text-muted" />
              </div>
            )}
            
            <div className="toolbar-divider" style={{ margin: '0 4px', height: '16px' }} />
            
            {/* Import / Export tools */}
            <div style={{ display: 'flex', gap: '4px' }}>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="tool-btn"
                title="Import Board JSON"
                style={{ padding: '6px' }}
              >
                <Upload size={14} />
              </button>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImportJSON}
                accept=".json"
                style={{ display: 'none' }}
              />
              <button
                onClick={() => exportToJSON(elements, activeBoard.name)}
                className="tool-btn"
                title="Export as JSON"
                style={{ padding: '6px' }}
              >
                JSON
              </button>
              <button
                onClick={() => exportToSVG(elements, activeBoard.name)}
                className="tool-btn"
                title="Export as SVG"
                style={{ padding: '6px' }}
              >
                SVG
              </button>
              <button
                onClick={() => exportToPNG(elements, activeBoard.name)}
                className="tool-btn"
                title="Export as PNG"
                style={{ padding: '6px' }}
              >
                PNG
              </button>
            </div>
          </div>

          <div style={{ pointerEvents: 'none' }} />
        </div>

        {/* Action Toolbar */}
        <div style={{ pointerEvents: 'auto', alignSelf: 'center' }}>
          <Toolbar
            activeTool={activeTool}
            onChangeTool={setActiveTool}
            onUndo={undo}
            onRedo={redo}
            canUndo={canUndo}
            canRedo={canRedo}
            onOpenBoards={() => setIsBoardsOpen(true)}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onToggleAISidebar={() => setIsAISidebarOpen(!isAISidebarOpen)}
            isAISidebarOpen={isAISidebarOpen}
            hasAPIKey={!!aiSettings.apiKey}
          />
        </div>
      </div>

      {/* 2. Left Styles Sidebar Overlay */}
      <div style={{ position: 'absolute', left: '16px', top: '120px', bottom: '16px', zIndex: 90, display: 'flex', flexDirection: 'column', pointerEvents: 'none' }}>
        <div style={{ pointerEvents: 'auto' }}>
          <Properties
            selectedElement={selectedElements.length === 1 ? selectedElements[0] : null}
            strokeColor={strokeColor}
            fillColor={fillColor}
            strokeWidth={strokeWidth}
            strokeStyle={strokeStyle}
            fillStyle={fillStyle}
            opacity={opacity}
            onChangeProperty={handlePropertyChange}
          />
        </div>
      </div>

      {/* 3. Main Interactive Canvas */}
      <div style={{ flexGrow: 1, height: '100%' }}>
        <Canvas
          elements={elements}
          setElements={setElements}
          activeTool={activeTool}
          selectedElements={selectedElements}
          setSelectedElements={setSelectedElements}
          strokeColor={strokeColor}
          fillColor={fillColor}
          strokeWidth={strokeWidth}
          strokeStyle={strokeStyle}
          fillStyle={fillStyle}
          opacity={opacity}
          gridEnabled={gridEnabled}
          setGridEnabled={setGridEnabled}
        />
      </div>

      {/* 4. Right AI Sidebar Overlay */}
      {isAISidebarOpen && (
        <div style={{ position: 'absolute', right: '16px', top: '120px', bottom: '16px', zIndex: 95, pointerEvents: 'auto' }}>
          <AISidebar
            isOpen={isAISidebarOpen}
            settings={aiSettings}
            elements={elements}
            selectedElements={selectedElements}
            onAddElements={handleAddAIElements}
            onClearSelection={() => setSelectedElements([])}
          />
        </div>
      )}

      {/* 5. Modals / Sidebars (Boards Dashboard & Settings Configuration) */}
      <BoardList
        boards={boards}
        currentBoardId={currentBoardId}
        onSelectBoard={setCurrentBoardId}
        onCreateBoard={handleCreateBoard}
        onDeleteBoard={handleDeleteBoard}
        isOpen={isBoardsOpen}
        onClose={() => setIsBoardsOpen(false)}
      />

      <Settings
        settings={aiSettings}
        onChangeSettings={setAiSettings}
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
}

export default App;
