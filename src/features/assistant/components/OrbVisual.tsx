"use client";

import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAssistantStore } from "@/store/useAssistantStore";

export function OrbVisual() {
  const { status } = useAssistantStore();
  const orbRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const leftEyeRef = useRef<HTMLDivElement>(null);
  const rightEyeRef = useRef<HTMLDivElement>(null);

  const target = useRef({ x: 0, y: 0 });
  const current = useRef({ x: 0, y: 0 });
  const requestRef = useRef<number>(null);

  const MAX_TILT = 22;
  const LERP_FACTOR = 0.12;

  useEffect(() => {
    const handleMove = (clientX: number, clientY: number) => {
      const centerX = window.innerWidth / 2;
      const centerY = window.innerHeight / 2;
      
      target.current.x = (clientX - centerX) / centerX;
      target.current.y = (clientY - centerY) / centerY;
    };

    const onMouseMove = (e: MouseEvent) => handleMove(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => handleMove(e.touches[0].clientX, e.touches[0].clientY);

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("touchmove", onTouchMove);

    const lerp = (start: number, end: number, amt: number) => {
      return (1 - amt) * start + amt * end;
    };

    const animate = () => {
      current.current.x = lerp(current.current.x, target.current.x, LERP_FACTOR);
      current.current.y = lerp(current.current.y, target.current.y, LERP_FACTOR);

      const rotateY = current.current.x * MAX_TILT;
      const rotateX = -current.current.y * MAX_TILT;

      if (orbRef.current) {
        orbRef.current.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
      }

      if (shadowRef.current) {
        const shadowX = -current.current.x * 20;
        const shadowY = -current.current.y * 10;
        shadowRef.current.style.transform = `translate(${shadowX}px, ${shadowY}px)`;
      }

      const pupilX = 50 + current.current.x * 30;
      const pupilY = 50 + current.current.y * 30;
      
      const pupilStyle = `radial-gradient(circle at ${pupilX}% ${pupilY}%, #0f172a 35%, white 38%)`;

      if (leftEyeRef.current) leftEyeRef.current.style.background = pupilStyle;
      if (rightEyeRef.current) rightEyeRef.current.style.background = pupilStyle;

      requestRef.current = requestAnimationFrame(animate);
    };

    requestRef.current = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("touchmove", onTouchMove);
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  // Map status to visual styles
  const getOrbGradient = () => {
    switch (status) {
      case 'listening': return "radial-gradient(circle at 30% 30%, #22d3ee, #0891b2, #164e63)";
      case 'thinking': return "radial-gradient(circle at 30% 30%, #818cf8, #4f46e5, #312e81)";
      case 'speaking': return "radial-gradient(circle at 30% 30%, #60a5fa, #2563eb, #1e3a8a)";
      default: return "radial-gradient(circle at 30% 30%, #60a5fa, #2563eb, #1e3a8a)";
    }
  };

  const getOrbShadow = () => {
    switch (status) {
      case 'listening': return "0 0 80px rgba(34,211,238,0.6), inset -20px -20px 40px rgba(0,0,0,0.3), inset 10px 10px 30px rgba(255,255,255,0.4)";
      case 'thinking': return "0 0 80px rgba(129,140,248,0.6), inset -20px -20px 40px rgba(0,0,0,0.3), inset 10px 10px 30px rgba(255,255,255,0.4)";
      case 'speaking': return "0 0 100px rgba(37,99,235,0.6), inset -20px -20px 40px rgba(0,0,0,0.3), inset 10px 10px 30px rgba(255,255,255,0.4)";
      default: return "0 0 60px rgba(37,99,235,0.5), inset -20px -20px 40px rgba(0,0,0,0.3), inset 10px 10px 30px rgba(255,255,255,0.4)";
    }
  };

  return (
    <div className="flex-1 relative flex items-center justify-center min-h-[400px] lg:min-h-full">
      {/* Glowing Background Elements */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="w-[500px] h-[500px] rounded-full bg-gradient-radial from-white/80 via-blue-100/20 to-transparent blur-xl" />
        
        {/* Animated Rings */}
        <AnimatePresence>
          {status === 'listening' && (
            <motion.div 
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1.5, opacity: [0, 0.5, 0] }}
              transition={{ duration: 2, repeat: Infinity }}
              className="absolute w-[400px] h-[400px] rounded-full border-4 border-cyan-400/30"
            />
          )}
        </AnimatePresence>
        
        <div className={`absolute w-[400px] h-[400px] rounded-full border border-white/40 ${status === 'thinking' ? 'animate-[spin_10s_linear_infinite]' : 'animate-pulse-ring'}`} />
        <div 
          className="absolute w-[300px] h-[300px] rounded-full border border-blue-200/40 animate-pulse-ring" 
          style={{ animationDelay: "-1.5s" }} 
        />
      </div>

      {/* Chat Bubble */}
      <motion.div 
        initial={{ opacity: 0, y: 10, rotate: 0 }}
        animate={{ 
          opacity: 1, 
          y: status === 'speaking' ? [0, -10, 0] : [0, -5, 0],
          rotate: status === 'speaking' ? [2, -2, 2] : 2
        }}
        transition={{ duration: status === 'speaking' ? 0.5 : 3, repeat: Infinity, ease: "easeInOut" }}
        className="absolute top-1/4 right-[5%] lg:right-[15%] bg-white rounded-2xl rounded-bl-none p-5 shadow-xl shadow-blue-900/10 max-w-[240px] z-30 border border-blue-50/50 backdrop-blur-sm"
      >
        <p className="text-sm text-slate-700 leading-relaxed font-bold tracking-tight">
          {status === 'listening' ? "Saya mendengarkan... \uD83D\uDC42" :
           status === 'thinking' ? "Tunggu sebentar ya, saya cek dulu... \uD83D\uDD0D" :
           status === 'speaking' ? "Sini saya jelaskan... \uD83D\uDC99" :
           "Tenang saja, mari kita pastikan semuanya aman. \uD83D\uDE0A"}
        </p>
      </motion.div>

      {/* Central Interactive Orb Area (Floating) */}
      <div className={`relative z-20 flex flex-col items-center justify-center ${status === 'speaking' ? 'animate-bounce-subtle' : 'animate-float'}`}>
        
        {/* The 3D Orb Body */}
        <div 
          ref={orbRef}
          className={`w-48 h-48 lg:w-64 lg:h-64 rounded-full relative overflow-hidden transition-all duration-700 ease-in-out ${status === 'thinking' ? 'animate-pulse' : ''}`}
          style={{
            background: getOrbGradient(),
            boxShadow: getOrbShadow(),
            transformStyle: "preserve-3d"
          }}
        >
          {/* Specular Highlight */}
          <div 
            className="absolute inset-0 rounded-full"
            style={{
              background: "radial-gradient(circle at 25% 25%, rgba(255,255,255,0.8) 0%, transparent 40%)",
              pointerEvents: "none"
            }}
          />

          {/* Container Wajah */}
          <div className="absolute inset-0 flex flex-col items-center justify-center transform translate-y-3 z-10 pointer-events-none">
            {/* Mata */}
            <div className="flex gap-6 mb-2">
              <motion.div 
                ref={leftEyeRef}
                animate={status === 'listening' ? { scaleY: [1, 0.2, 1] } : {}}
                transition={{ duration: 2, repeat: Infinity }}
                className="w-7 h-9 lg:w-9 lg:h-12 rounded-full shadow-[0_0_10px_rgba(255,255,255,0.5)]"
                style={{ background: "white" }}
              />
              <motion.div 
                ref={rightEyeRef}
                animate={status === 'listening' ? { scaleY: [1, 0.2, 1] } : {}}
                transition={{ duration: 2, repeat: Infinity }}
                className="w-7 h-9 lg:w-9 lg:h-12 rounded-full shadow-[0_0_10px_rgba(255,255,255,0.5)]"
                style={{ background: "white" }}
              />
            </div>
            {/* Mulut */}
            <motion.div 
              animate={status === 'speaking' ? { scaleX: [1, 1.2, 1], height: [5, 10, 5] } : {}}
              transition={{ duration: 0.2, repeat: Infinity }}
              className="w-10 h-5 lg:w-12 lg:h-6 border-b-[5px] border-white rounded-full" 
            />
          </div>
        </div>

        {/* Pedestal & Shadows */}
        <div className="mt-8 relative flex items-center justify-center">
          <div className="w-64 h-16 bg-gradient-to-b from-white/90 to-blue-50/80 rounded-[100%] shadow-[inset_0_-2px_10px_rgba(0,0,0,0.05),_0_10px_20px_rgba(37,99,235,0.1)] border border-white relative z-10" />
          <div className="absolute top-4 w-72 h-16 bg-blue-100/50 rounded-[100%] z-0 border border-white/50 backdrop-blur-md" />
          <div className="absolute top-8 w-80 h-16 bg-indigo-50/40 rounded-[100%] -z-10 border border-white/30 backdrop-blur-sm" />
          
          {/* Dynamic Ground Shadow */}
          <div 
            ref={shadowRef}
            className="absolute top-16 w-96 h-12 bg-black/10 rounded-[100%] blur-xl -z-20 transition-transform duration-75" 
          />
        </div>
      </div>
    </div>
  );
}
