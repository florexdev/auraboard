import { useState, useCallback } from 'react';
import type { WhiteboardElement } from '../types';

export const useHistory = (initialState: WhiteboardElement[]) => {
  const [index, setIndex] = useState(0);
  const [history, setHistory] = useState<WhiteboardElement[][]>([initialState]);

  const setElements = useCallback(
    (
      action: WhiteboardElement[] | ((prevState: WhiteboardElement[]) => WhiteboardElement[]),
      overwrite = false
    ) => {
      const currentState = history[index];
      const newState = typeof action === 'function' ? action(currentState) : action;

      if (overwrite) {
        const historyCopy = [...history];
        historyCopy[index] = newState;
        setHistory(historyCopy);
      } else {
        // Drop any redone actions
        const updatedHistory = history.slice(0, index + 1);
        setHistory([...updatedHistory, newState]);
        setIndex(updatedHistory.length);
      }
    },
    [history, index]
  );

  const undo = useCallback(() => {
    if (index > 0) {
      setIndex((prevIndex) => prevIndex - 1);
    }
  }, [index]);

  const redo = useCallback(() => {
    if (index < history.length - 1) {
      setIndex((prevIndex) => prevIndex + 1);
    }
  }, [index, history.length]);

  const reset = useCallback((newState: WhiteboardElement[]) => {
    setHistory([newState]);
    setIndex(0);
  }, []);

  const canUndo = index > 0;
  const canRedo = index < history.length - 1;

  return [history[index], setElements, undo, redo, reset, canUndo, canRedo] as const;
};
export type UseHistoryReturn = ReturnType<typeof useHistory>;
