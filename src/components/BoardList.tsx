import React, { useState } from 'react';
import type { Board } from '../types';
import { Plus, Trash2, Folder, X } from 'lucide-react';

interface BoardListProps {
  boards: Board[];
  currentBoardId: string;
  onSelectBoard: (id: string) => void;
  onCreateBoard: (name: string) => void;
  onDeleteBoard: (id: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export const BoardList: React.FC<BoardListProps> = ({
  boards,
  currentBoardId,
  onSelectBoard,
  onCreateBoard,
  onDeleteBoard,
  isOpen,
  onClose,
}) => {
  const [newBoardName, setNewBoardName] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newBoardName.trim()) {
      onCreateBoard(newBoardName.trim());
      setNewBoardName('');
    }
  };

  return (
    <div className="board-sidebar-overlay">
      <div className="board-sidebar glass-panel">
        <div className="sidebar-header">
          <div className="header-title">
            <Folder size={20} className="icon-purple" />
            <h3>Your Whiteboards</h3>
          </div>
          <button onClick={onClose} className="close-btn">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="new-board-form">
          <input
            type="text"
            placeholder="New board name..."
            value={newBoardName}
            onChange={(e) => setNewBoardName(e.target.value)}
          />
          <button type="submit" className="add-board-btn active">
            <Plus size={18} />
          </button>
        </form>

        <div className="board-items-list">
          {boards.map((board) => (
            <div
              key={board.id}
              className={`board-item ${board.id === currentBoardId ? 'active-board' : ''}`}
            >
              <div
                className="board-info"
                onClick={() => {
                  onSelectBoard(board.id);
                  onClose();
                }}
              >
                <div className="board-name">{board.name}</div>
                <div className="board-date">
                  Updated {new Date(board.updatedAt).toLocaleDateString()}
                </div>
              </div>
              {boards.length > 1 && (
                <button
                  className="delete-board-btn"
                  onClick={() => {
                    if (confirm(`Are you sure you want to delete "${board.name}"?`)) {
                      onDeleteBoard(board.id);
                    }
                  }}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
