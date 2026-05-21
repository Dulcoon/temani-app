"use client";

import { useAssistantStore } from "@/store/useAssistantStore";
import { motion } from "framer-motion";
import type { PanInfo } from "framer-motion";
import { useRef, useState } from "react";

export function FloatingPreview() {
  const { isOpen, openAssistant, setSide } = useAssistantStore();
  const constraintsRef = useRef(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const hasDragged = useRef(false);

  // Variants for visibility states
  const variants = {
    visible: (customX: number) => ({
      scale: 1,
      opacity: 1,
      x: customX,
      transition: { 
        type: "spring" as const, 
        stiffness: 300, 
        damping: 25, 
        delay: isOpen ? 0 : 0.3 
      }
    }),
    hidden: (customX: number) => ({
      scale: 0,
      opacity: 0,
      x: customX,
      transition: { duration: 0.2 }
    })
  };

  const handleDragStart = () => {
    hasDragged.current = false;
  };

  const handleDrag = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (Math.abs(info.offset.x) > 5 || Math.abs(info.offset.y) > 5) {
      hasDragged.current = true;
    }
  };

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const screenWidth = window.innerWidth;
    const dropX = info.point.x;
    
    // Tentukan side (kiri atau kanan)
    const newSide = dropX < screenWidth / 2 ? 'left' : 'right';
    setSide(newSide);

    // Titik (x=0) adalah posisi awal yaitu right: 32px.
    const targetX = newSide === 'left' ? -(screenWidth - 128) : 0;
    
    setPosition(prev => ({ ...prev, x: targetX }));
  };

  const handleClick = (e: React.MouseEvent) => {
    if (hasDragged.current) {
      e.preventDefault();
      hasDragged.current = false;
      return;
    }
    openAssistant();
  };

  return (
    <div ref={constraintsRef} className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      <motion.button 
        drag
        dragConstraints={constraintsRef}
        dragElastic={0.1}
        dragMomentum={false}
        custom={position.x}
        variants={variants}
        animate={isOpen ? "hidden" : "visible"}
        initial="hidden"
        onDragStart={handleDragStart}
        onDrag={handleDrag}
        onDragEnd={handleDragEnd}
        whileHover={{ scale: 1.1, y: -2 }}
        whileTap={{ scale: 0.9 }}
        onClick={handleClick}
        className="absolute bottom-8 right-8 w-16 h-16 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 shadow-[0_10px_30px_rgba(37,99,235,0.4)] border-[3px] border-white/90 flex flex-col items-center justify-center gap-1 pointer-events-auto cursor-grab active:cursor-grabbing group" 
        aria-label="Buka Chat AI"
        style={{ touchAction: 'none' }}
      >
        {/* Mini Face */}
        <div className="flex gap-1.5 transform translate-y-0.5">
          <div className="w-1.5 h-2.5 rounded-full bg-white shadow-[0_0_5px_white]" />
          <div className="w-1.5 h-2.5 rounded-full bg-white shadow-[0_0_5px_white]" />
        </div>
        <div className="w-4 h-1.5 border-b-[2.5px] border-white rounded-full mt-0.5" />
        
        {/* Pulse Effect */}
        <div className="absolute inset-0 rounded-full border-2 border-blue-400 animate-pulse-ring opacity-50" />
        
        {/* Label Tooltip */}
        <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[11px] px-4 py-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-all transform group-hover:-translate-y-1 shadow-xl whitespace-nowrap font-bold tracking-tight border border-white/20">
          Tarik Saya!
          <div className="absolute bottom-[-6px] left-1/2 -translate-x-1/2 w-3 h-3 bg-slate-900 rotate-45 border-r border-b border-white/20" />
        </div>
      </motion.button>
    </div>
  );
}

