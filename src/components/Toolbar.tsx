import React from 'react';
import type { ToolType } from '../types';
import {
  MousePointer,
  Edit2,
  Minus,
  Square,
  Circle,
  ArrowRight,
  Type,
  Eraser,
  Undo2,
  Redo2,
  Sparkles,
  Settings as SettingsIcon,
  FolderOpen,
} from 'lucide-react';

interface ToolbarProps {
  activeTool: ToolType;
  onChangeTool: (tool: ToolType) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onOpenBoards: () => void;
  onOpenSettings: () => void;
  onToggleAISidebar: () => void;
  isAISidebarOpen: boolean;
  hasAPIKey: boolean;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  activeTool,
  onChangeTool,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onOpenBoards,
  onOpenSettings,
  onToggleAISidebar,
  isAISidebarOpen,
  hasAPIKey,
}) => {
  const tools = [
    { type: 'select' as ToolType, icon: <MousePointer size={18} />, label: 'Selection', key: 'V' },
    { type: 'pen' as ToolType, icon: <Edit2 size={18} />, label: 'Brush/Pen', key: 'P' },
    { type: 'line' as ToolType, icon: <Minus size={18} />, label: 'Line', key: 'L' },
    { type: 'rectangle' as ToolType, icon: <Square size={18} />, label: 'Rectangle', key: 'R' },
    { type: 'ellipse' as ToolType, icon: <Circle size={18} />, label: 'Ellipse', key: 'O' },
    { type: 'arrow' as ToolType, icon: <ArrowRight size={18} />, label: 'Arrow', key: 'A' },
    { type: 'text' as ToolType, icon: <Type size={18} />, label: 'Text', key: 'T' },
    { type: 'eraser' as ToolType, icon: <Eraser size={18} />, label: 'Eraser', key: 'E' },
  ];

  return (
    <div className="canvas-header-panel">
      {/* File & Dashboard Management */}
      <div className="header-left-group glass-panel">
        <button onClick={onOpenBoards} title="My Boards (Ctrl+O)" className="tool-btn">
          <FolderOpen size={18} />
        </button>
      </div>

      {/* Main Drawing Tools */}
      <div className="header-center-group glass-panel">
        {tools.map((tool) => (
          <button
            key={tool.type}
            className={`tool-btn ${activeTool === tool.type ? 'active' : ''}`}
            onClick={() => onChangeTool(tool.type)}
            title={`${tool.label} (${tool.key})`}
          >
            {tool.icon}
          </button>
        ))}

        <div className="toolbar-divider" />

        <button onClick={onUndo} disabled={!canUndo} title="Undo (Ctrl+Z)" className="tool-btn">
          <Undo2 size={18} />
        </button>
        <button onClick={onRedo} disabled={!canRedo} title="Redo (Ctrl+Y)" className="tool-btn">
          <Redo2 size={18} />
        </button>
      </div>

      {/* Settings & AI Sidebar Toggle */}
      <div className="header-right-group glass-panel">
        <button
          onClick={onToggleAISidebar}
          title="AI Assistant (Ctrl+Space)"
          className={`tool-btn ${isAISidebarOpen ? 'active' : ''} ${hasAPIKey ? 'ai-glow' : ''}`}
          style={{ position: 'relative' }}
        >
          <Sparkles size={18} className={isAISidebarOpen ? 'icon-purple' : ''} />
        </button>
        <button onClick={onOpenSettings} title="AI Settings" className="tool-btn">
          <SettingsIcon size={18} />
        </button>
      </div>
    </div>
  );
};
