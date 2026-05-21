"use client";

import { useAssistantStore } from "@/store/useAssistantStore";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { 
  Volume2, 
  X, 
  Mic, 
  Image as ImageIcon, 
  FileText, 
  Link2,
  MessageCircle,
  Gift,
  Send,
  Loader2,
  Trash2,
  AlertCircle,
  AudioLines
} from "lucide-react";
import { analyzeScamMessage } from "@/services/ai/gemini.service";
import { startListening, stopListening, speakText, stopSpeaking } from "@/services/voice/speech.service";

type Message = {
  role: "user" | "ai";
  text: string;
  image?: string;
  mimeType?: string;
};

export function AssistantPanel() {
  const { isOpen, closeAssistant, setStatus, side, initialAction, clearInitialAction } = useAssistantStore();
  
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{base64: string, mime: string} | null>(null);
  
  const [isLiveMode, setIsLiveMode] = useState(false);
  const isLiveModeRef = useRef(false);
  
  const [streamingText, setStreamingText] = useState<string | null>(null);
  const cancelRef = useRef<AbortController | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleCancel = () => {
    cancelRef.current?.abort();
    cancelRef.current = null;
    stopSpeaking();
    setIsLoading(false);
    setStreamingText(null);
    setStatus('idle');
  };

  const handleSend = async (text: string) => {
    if ((!text.trim() && !selectedImage) || isLoading) return;
    
    const userMsg: Message = { role: "user", text: text.trim() };
    if (selectedImage) {
      userMsg.image = selectedImage.base64;
      userMsg.mimeType = selectedImage.mime;
    }
    
    setMessages(prev => [...prev, userMsg]);
    setInputValue("");
    const currentImage = selectedImage;
    setSelectedImage(null);
    setIsLoading(true);
    setStreamingText(null);
    setStatus('thinking');

    const controller = new AbortController();
    cancelRef.current = controller;
    let fullResponse = "";

    try {
      const result = await analyzeScamMessage(
        text,
        currentImage?.base64,
        currentImage?.mime,
        messages,
        controller.signal,
        (fullText) => {
          setStreamingText(fullText);
          fullResponse = fullText;
          setStatus('speaking');
        }
      );

      if (result.blockedBy) {
        setMessages(prev => [...prev, { role: "ai", text: result.text }]);
        setStreamingText(null);
        setIsLoading(false);
        setStatus('idle');
        return;
      }

      setMessages(prev => [...prev, { role: "ai", text: result.text || fullResponse }]);
      setStreamingText(null);
      setIsLoading(false);
      setStatus('speaking');

      speakText(result.text || fullResponse, {
        onEnd: () => {
          setStatus('idle');
          if (isLiveModeRef.current) {
            startLiveCycle();
          }
        }
      });
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        if (fullResponse) {
          setMessages(prev => [...prev, { role: "ai", text: fullResponse }]);
        }
      } else {
        setMessages(prev => [...prev, { role: "ai", text: "Maaf, saya mengalami kendala. Coba lagi ya." }]);
      }
      setStreamingText(null);
      setIsLoading(false);
      setStatus('idle');
    }

    cancelRef.current = null;
  };

  const handleMicClick = () => {
    // If Live Mode is active, turn it off first
    if (isLiveMode) {
      setIsLiveMode(false);
      isLiveModeRef.current = false;
    }

    if (isListening) {
      stopListening();
      setIsListening(false);
      setStatus('idle');
    } else {
      setIsListening(true);
      setStatus('listening');
      startListening({
        onResult: (text) => setInputValue(text),
        onEnd: (finalText) => {
          setIsListening(false);
          setStatus('idle');
          if (finalText) {
             setInputValue(finalText);
          }
        },
        onError: (err) => {
          console.error(err);
          setIsListening(false);
          setStatus('idle');
        }
      });
    }
  };

  const startLiveCycle = () => {
    if (!isLiveModeRef.current) return;
    
    setIsListening(true);
    setStatus('listening');
    setInputValue("");
    
    startListening({
      onResult: (text) => setInputValue(text),
      onEnd: (finalText) => {
        setIsListening(false);
        setStatus('idle');
        
        if (!isLiveModeRef.current) return;

        if (finalText && finalText.trim().length > 0) {
           // We have text, send it!
           handleSend(finalText);
        } else {
           // No text (maybe silence), just restart listening after a brief pause
           setTimeout(() => {
             if (isLiveModeRef.current) startLiveCycle();
           }, 500);
        }
      },
      onError: (err) => {
        console.error("Live Mode Error:", err);
        setIsListening(false);
        setStatus('idle');
        // Restart on error (e.g., no speech detected)
        setTimeout(() => {
           if (isLiveModeRef.current) startLiveCycle();
        }, 1000);
      }
    });
  };

  const toggleLiveMode = () => {
    if (isLiveMode) {
      // Turn OFF
      setIsLiveMode(false);
      isLiveModeRef.current = false;
      stopSpeaking();
      stopListening();
      setIsListening(false);
      setStatus('idle');
    } else {
      // Turn ON
      setIsLiveMode(true);
      isLiveModeRef.current = true;
      startLiveCycle();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (readerEvent) => {
        const base64 = readerEvent.target?.result?.toString().split(',')[1];
        if (base64) {
          setSelectedImage({ base64, mime: file.type });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSuggestionClick = (text: string) => {
    handleSend(text);
  };

  const handleActionClick = (type: 'upload' | 'paste' | 'link') => {
    if (type === 'upload') {
      fileInputRef.current?.click();
    } else if (type === 'paste') {
      setInputValue("Tolong cek teks ini: ");
    } else if (type === 'link') {
      setInputValue("Tolong cek link ini aman tidak ya: ");
    }
  };

  const handleClose = () => {
    setIsLiveMode(false);
    isLiveModeRef.current = false;
    stopSpeaking();
    stopListening();
    setIsListening(false);
    closeAssistant();
  };

  // Keep latest handlers in ref to avoid stale closures in the timeout
  const handlersRef = useRef({
    mic: () => {},
    upload: () => {},
    paste: () => {},
    link: () => {},
  });

  useEffect(() => {
    handlersRef.current = {
      mic: handleMicClick,
      upload: () => fileInputRef.current?.click(),
      paste: () => setInputValue("Tolong cek teks ini: "),
      link: () => setInputValue("Tolong cek link ini aman tidak ya: "),
    };
  });

  // Handle initial action triggered from landing page buttons
  useEffect(() => {
    if (!initialAction || !isOpen) return;
    const action = initialAction;
    clearInitialAction();

    const timer = setTimeout(() => {
      handlersRef.current[action]?.();
    }, 400);

    return () => clearTimeout(timer);
  }, [initialAction, isOpen, clearInitialAction]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          initial={{ x: side === 'right' ? "100%" : "-100%", opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: side === 'right' ? "100%" : "-100%", opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className={`w-full max-w-[420px] h-[100dvh] fixed ${side === 'right' ? 'right-0' : 'left-0'} top-0 p-4 z-50 flex flex-col pointer-events-none`}
        >
          {/* Hidden File Input */}
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            accept="image/*" 
            className="hidden" 
          />

          {/* Panel Container */}
          <div className="glass-panel h-full w-full rounded-[32px] flex flex-col overflow-hidden pointer-events-auto relative shadow-[0_20px_50px_rgba(0,0,0,0.12)] bg-white/85 border border-white/60">
            
            {/* Panel Header */}
            <div className="flex items-center justify-between p-6 border-b border-blue-50/50 shrink-0 bg-white/40">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-blue-700 shadow-[0_0_15px_rgba(37,99,235,0.4)] flex items-center justify-center shrink-0 scale-75 transform origin-left">
                  <span className="text-white text-[10px] font-bold">: )</span>
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-800 tracking-tight">TEMANI AI Assistant</h3>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                    <span className="text-xs text-slate-500 font-medium">Siap Membantu</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => stopSpeaking()}
                  className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center hover:bg-blue-100 transition-colors" 
                  title="Berhenti Bicara"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
                <button 
                  onClick={handleClose}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center transition-colors text-slate-400"
                  aria-label="Tutup"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Panel Content Scrollable Area */}
            <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6 scroll-smooth">
              
              {messages.length === 0 ? (
                <>
                  {/* Greeting */}
                  <div className="text-center space-y-3 mt-4">
                    <h2 className="text-3xl font-extrabold text-blue-900 tracking-tight">Tenang saja. 👋</h2>
                    <p className="text-slate-600 text-lg font-medium leading-relaxed">Saya di sini menemani Anda.<br />Ada yang bisa saya bantu cek?</p>
                  </div>

                  {/* Action Grid - Large Touch Areas */}
                  <div className="grid grid-cols-2 gap-4 mt-2">
                    <button 
                      onClick={handleMicClick}
                      className={`${isListening ? 'bg-red-500 animate-pulse' : 'bg-blue-600'} text-white rounded-[2rem] p-5 flex flex-col items-center justify-center gap-3 shadow-[0_10px_20px_rgba(37,99,235,0.25)] transition-all active:scale-95`}
                    >
                      <Mic className="w-8 h-8" />
                      <span className="text-sm font-bold tracking-wide">{isListening ? 'Mendengarkan...' : 'Ajak Bicara'}</span>
                    </button>
                    <button 
                      onClick={() => handleActionClick('upload')}
                      className="bg-white border-2 border-blue-50 shadow-[0_8px_15px_rgba(0,0,0,0.03)] hover:border-blue-200 text-blue-700 rounded-[2rem] p-5 flex flex-col items-center justify-center gap-3 transition-all active:scale-95"
                    >
                      <ImageIcon className="w-8 h-8" />
                      <span className="text-sm font-bold">Kirim Foto</span>
                    </button>
                    <button 
                      onClick={() => handleActionClick('paste')}
                      className="bg-white border-2 border-blue-50 shadow-[0_8px_15px_rgba(0,0,0,0.03)] hover:border-blue-200 text-slate-700 rounded-[2rem] p-5 flex flex-col items-center justify-center gap-3 transition-all active:scale-95"
                    >
                      <FileText className="w-8 h-8 text-slate-400" />
                      <span className="text-sm font-bold">Tempel Teks</span>
                    </button>
                    <button 
                      onClick={() => handleActionClick('link')}
                      className="bg-white border-2 border-blue-50 shadow-[0_8px_15px_rgba(0,0,0,0.03)] hover:border-blue-200 text-slate-700 rounded-[2rem] p-5 flex flex-col items-center justify-center gap-3 transition-all active:scale-95"
                    >
                      <Link2 className="w-8 h-8 text-slate-400" />
                      <span className="text-sm font-bold">Periksa Link</span>
                    </button>
                  </div>

                  {/* Suggestions Box */}
                  <div className="bg-gradient-to-br from-blue-50/80 to-indigo-50/50 rounded-[2.5rem] p-6 border border-blue-100/50 mt-2">
                    <p className="text-xs font-bold text-blue-800 uppercase tracking-widest mb-4 opacity-70">Saran untuk Anda:</p>
                    <div className="space-y-3">
                      <button onClick={() => handleSuggestionClick("Apakah pesan ini penipuan?")} className="w-full bg-white hover:bg-blue-50 text-left px-5 py-4 rounded-2xl shadow-sm border border-blue-50 flex items-center gap-4 text-sm font-semibold transition-all text-slate-700 group">
                        <MessageCircle className="w-5 h-5 text-green-500 shrink-0 group-hover:scale-110 transition-transform" />
                        Apakah pesan ini penipuan?
                      </button>
                      <button onClick={() => handleSuggestionClick("Hadiah ini benar atau bohong ya?")} className="w-full bg-white hover:bg-blue-50 text-left px-5 py-4 rounded-2xl shadow-sm border border-blue-50 flex items-center gap-4 text-sm font-semibold transition-all text-slate-700 group">
                        <Gift className="w-5 h-5 text-red-400 shrink-0 group-hover:scale-110 transition-transform" />
                        Hadiah ini benar atau bohong ya?
                      </button>
                      <button onClick={() => handleSuggestionClick("Tolong cek link ini aman tidak?")} className="w-full bg-white hover:bg-blue-50 text-left px-5 py-4 rounded-2xl shadow-sm border border-blue-50 flex items-center gap-4 text-sm font-semibold transition-all text-slate-700 group">
                        <Link2 className="w-5 h-5 text-blue-500 shrink-0 group-hover:scale-110 transition-transform" />
                        Tolong cek link ini aman tidak?
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex flex-col gap-5 pt-2">
                  {messages.map((msg, index) => (
                    <motion.div 
                      key={index}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`max-w-[88%] p-5 rounded-[2rem] shadow-sm ${
                        msg.role === "user" 
                        ? "bg-slate-100/80 text-slate-800 rounded-tr-md self-end border border-slate-200/50 backdrop-blur-sm" 
                        : "bg-blue-600 text-white rounded-tl-md self-start shadow-blue-500/20 shadow-xl"
                      }`}
                    >
                      {msg.image && (
                        <div className="mb-3 rounded-xl overflow-hidden border border-black/5 bg-black/5">
                          <Image src={`data:image/png;base64,${msg.image}`} alt="Uploaded content" width={400} height={300} className="w-full max-h-[300px] object-contain" unoptimized />
                        </div>
                      )}
                      <div className="text-[16px] leading-relaxed whitespace-pre-wrap font-medium">
                        {msg.text.split(/(\*\*.*?\*\*)/).map((part, i) => {
                          if (part.startsWith('**') && part.endsWith('**')) {
                            return (
                              <strong key={i} className={`font-extrabold underline decoration-current/30 underline-offset-4 ${msg.role === 'ai' ? 'text-white' : 'text-blue-700'}`}>
                                {part.slice(2, -2)}
                              </strong>
                            );
                          }
                          return part;
                        })}
                      </div>
                    </motion.div>
                  ))}
                  
                  {isLoading && (
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="max-w-[88%] p-5 rounded-[2rem] bg-blue-600 text-white rounded-tl-md self-start shadow-blue-500/20 shadow-xl relative"
                    >
                      {streamingText ? (
                        <div className="text-[16px] leading-relaxed whitespace-pre-wrap font-medium">
                          {streamingText}
                          <span className="inline-block w-1.5 h-4 bg-white/80 animate-pulse ml-0.5 rounded-full" />
                        </div>
                      ) : (
                        <div className="flex items-center gap-3">
                          <div className="relative">
                            <Loader2 className="w-5 h-5 animate-spin" />
                            <div className="absolute inset-0 animate-ping bg-white/20 rounded-full" />
                          </div>
                          <p className="text-[15px] font-bold tracking-tight">TEMANI sedang memeriksa...</p>
                        </div>
                      )}
                      <button
                        onClick={handleCancel}
                        className="mt-3 text-[11px] text-white/70 hover:text-white font-semibold flex items-center gap-1 transition-colors"
                      >
                        <X className="w-3 h-3" /> Batalkan
                      </button>
                    </motion.div>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Input Area */}
            <div className="p-5 bg-white/95 border-t border-blue-50/50 backdrop-blur-xl shrink-0">
              
              {/* Image Preview */}
              <AnimatePresence>
                {selectedImage && (
                  <motion.div 
                    initial={{ height: 0, opacity: 0, marginBottom: 0 }}
                    animate={{ height: "auto", opacity: 1, marginBottom: 16 }}
                    exit={{ height: 0, opacity: 0, marginBottom: 0 }}
                    className="relative"
                  >
                    <div className="relative w-24 h-24 rounded-2xl overflow-hidden border-2 border-blue-400 shadow-lg">
                      <Image src={`data:image/png;base64,${selectedImage.base64}`} alt="Preview" width={96} height={96} className="w-full h-full object-cover" unoptimized />
                      <button 
                        onClick={() => setSelectedImage(null)}
                        className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 shadow-md hover:bg-red-600 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="bg-slate-100/60 rounded-[2.5rem] p-2 border-2 border-transparent focus-within:border-blue-200 focus-within:bg-white transition-all shadow-inner relative">
                <input 
                  className="w-full bg-transparent border-none focus:ring-0 focus:outline-none text-[16px] py-4 px-5 text-slate-800 placeholder:text-slate-400 font-medium" 
                  placeholder={isLiveMode ? "Ngobrol langsung dengan saya..." : isListening ? "Sedang mendengarkan..." : "Ketik atau tanya langsung..."}
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSend(inputValue);
                  }}
                  disabled={isLiveMode}
                />
                <div className="flex items-center justify-between px-3 pb-2 mt-1">
                  <div className="flex items-center gap-1">
                    <button 
                      onClick={() => handleActionClick('upload')}
                      className="p-3 hover:bg-blue-50 hover:text-blue-600 rounded-full transition-all text-slate-400" 
                      title="Kirim Foto"
                      disabled={isLiveMode}
                    >
                      <ImageIcon className="w-6 h-6" />
                    </button>
                    <button 
                      onClick={() => handleActionClick('link')}
                      className="p-3 hover:bg-blue-50 hover:text-blue-600 rounded-full transition-all text-slate-400" 
                      title="Cek Link"
                      disabled={isLiveMode}
                    >
                      <Link2 className="w-6 h-6" />
                    </button>
                  </div>
                  <div className="flex items-center gap-3">
                    {inputValue.trim() || selectedImage ? (
                      <button 
                        onClick={() => handleSend(inputValue)}
                        disabled={isLoading || isLiveMode}
                        className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white w-12 h-12 rounded-full flex items-center justify-center shadow-[0_8px_15px_rgba(37,99,235,0.3)] transition-transform active:scale-90"
                      >
                        <Send className="w-5 h-5 ml-0.5" />
                      </button>
                    ) : (
                      <div className="flex items-center gap-1 bg-slate-800 rounded-[2rem] p-1 shadow-md">
                        <button 
                          onClick={handleMicClick}
                          disabled={isLoading}
                          className={`p-2.5 rounded-full transition-all active:scale-90 ${isListening && !isLiveMode ? 'text-red-400 animate-pulse' : 'text-slate-300 hover:text-white'}`}
                          title="Sekali Bicara"
                        >
                          <Mic className="w-5 h-5" />
                        </button>
                        <button 
                          onClick={toggleLiveMode}
                          disabled={isLoading}
                          className={`w-10 h-10 rounded-full flex items-center justify-center transition-all active:scale-90 ${isLiveMode ? 'bg-red-500 text-white shadow-[0_0_15px_rgba(239,68,68,0.5)] animate-pulse' : 'bg-white text-slate-800 shadow-sm hover:bg-blue-50'}`}
                          title="Mode Live Conversation"
                        >
                          <AudioLines className="w-5 h-5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Safety Banner - Soft Amber/Blue */}
              <div className="mt-4 bg-orange-50/60 text-orange-800 text-[12px] leading-relaxed p-4 rounded-[1.5rem] flex items-start gap-3 border border-orange-100/50 backdrop-blur-sm">
                <AlertCircle className="w-5 h-5 text-orange-500 shrink-0 mt-0.5" />
                <p className="font-semibold">Tenang, TEMANI tidak akan meminta kode rahasia atau data ATM Anda. Jika ada yang meminta, itu pasti penipu ya! 💙</p>
              </div>
            </div>

          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
