import { createContext, useContext, useCallback, useState, useEffect } from "react";

const ModalStackContext = createContext(undefined);
const BASE_Z_INDEX = 1000;
const Z_INDEX_INCREMENT = 100;
const MAX_DEPTH = 3;

export function ModalStackProvider({ children }) {
  const [stack, setStack] = useState([]);

  const pushModal = useCallback((id, onClose) => {
    setStack(prev => {
      if (prev.length >= MAX_DEPTH) return prev;
      if (prev.some(m => m.id === id)) return prev;
      return [...prev, { id, onClose, zIndex: BASE_Z_INDEX + prev.length * Z_INDEX_INCREMENT }];
    });
  }, []);

  const popModal = useCallback((id) => {
    setStack(prev => prev.filter(m => m.id !== id));
  }, []);

  const getZIndex = useCallback((id) => {
    const modal = stack.find(m => m.id === id);
    return modal?.zIndex || BASE_Z_INDEX;
  }, [stack]);

  useEffect(() => {
    if (stack.length === 0) return;
    const handleEscape = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        const top = stack[stack.length - 1];
        if (top?.onClose) top.onClose();
      }
    };
    document.addEventListener("keydown", handleEscape, true);
    return () => document.removeEventListener("keydown", handleEscape, true);
  }, [stack]);

  return (
    <ModalStackContext.Provider value={{ pushModal, popModal, getZIndex, depth: stack.length }}>
      {children}
    </ModalStackContext.Provider>
  );
}

export function useModalStack() {
  const ctx = useContext(ModalStackContext);
  if (!ctx) throw new Error("useModalStack must be within ModalStackProvider");
  return ctx;
}
