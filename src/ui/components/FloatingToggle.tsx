import React, { useRef, useState } from 'react';
import { PanelRightOpen } from 'lucide-react';

interface FloatingToggleProps {
  topY: number;
  primaryColor: string;
  onOpen: () => void;
  onChangeY: (nextY: number) => void;
}

export const FloatingToggle: React.FC<FloatingToggleProps> = ({
  topY,
  primaryColor,
  onOpen,
  onChangeY,
}) => {
  const [dragging, setDragging] = useState(false);
  const startYRef = useRef(0);
  const startTopRef = useRef(topY);
  const movedRef = useRef(false);
  const [currentY, setCurrentY] = useState(topY);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    movedRef.current = false;
    startYRef.current = e.clientY;
    startTopRef.current = currentY;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragging) return;
    const delta = e.clientY - startYRef.current;
    if (Math.abs(delta) > 4) {
      movedRef.current = true;
    }
    const maxY = Math.max(120, window.innerHeight - 96);
    const clamped = Math.max(48, Math.min(maxY, startTopRef.current + delta));
    setCurrentY(clamped);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragging) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    setDragging(false);
    if (movedRef.current) {
      onChangeY(Math.round(currentY));
    } else {
      onOpen();
    }
  };

  return (
    <button
      type="button"
      title="打开公众号轻量排版助手（可上下拖动）"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      style={{
        top: `${currentY}px`,
        backgroundColor: primaryColor,
      }}
      className="fixed right-0 z-[2147483001] flex items-center gap-1.5 rounded-l-full py-2.5 pl-3 pr-2.5 text-white shadow-lg transition-transform hover:pr-3.5 focus:outline-none select-none cursor-pointer"
    >
      <PanelRightOpen className="h-4 w-4 shrink-0" />
      <span className="text-xs font-medium tracking-wide">排版</span>
    </button>
  );
};
