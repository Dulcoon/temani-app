"use client";

import { Mic, Image as ImageIcon, Link2 } from "lucide-react";
import { useAssistantStore } from "@/store/useAssistantStore";

export function ActionButtons() {
  const { openAssistant, setInitialAction } = useAssistantStore();

  const handleMic = () => {
    openAssistant();
    setInitialAction('mic');
  };

  const handleUpload = () => {
    openAssistant();
    setInitialAction('upload');
  };

  const handlePaste = () => {
    openAssistant();
    setInitialAction('paste');
  };

  return (
    <div className="flex-1 px-8 lg:px-16 xl:px-24 pt-12 lg:pt-24 pb-8 flex flex-col justify-center max-w-[700px] z-20">
      <div className="mb-10">
        <h2 className="text-4xl lg:text-[42px] font-bold text-slate-800 leading-[1.2] mb-4">
          Tenang saja.<br />
          Saya di sini untuk membantu. <span className="text-blue-400">♡</span>
        </h2>
        <p className="text-slate-500 text-lg leading-relaxed max-w-md">
          Tanyakan apa saja tentang pesan, link, atau hal yang membuat Anda ragu. Saya akan jelaskan dengan sederhana.
        </p>
      </div>

      {/* Action Buttons */}
      <div className="space-y-4 w-full max-w-[360px]">
        <button
          onClick={handleMic}
          className="w-full bg-blue-500 hover:bg-blue-600 text-white py-4 px-6 flex items-center justify-center gap-3 font-semibold text-lg shadow-lg shadow-blue-500/30 transition-all transform hover:-translate-y-0.5 rounded-3xl"
        >
          <Mic className="w-6 h-6" />
          Ajak TEMANI Bicara
        </button>

        <div className="flex items-center justify-center gap-4 py-2">
          <hr className="flex-1 border-slate-200" />
          <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">atau</span>
          <hr className="flex-1 border-slate-200" />
        </div>

        <button
          onClick={handleUpload}
          className="w-full bg-white/80 hover:bg-white border border-white shadow-soft p-4 flex items-center gap-4 transition-all hover:shadow-md group rounded-3xl"
        >
          <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-500 flex items-center justify-center group-hover:bg-blue-100 transition-colors">
            <ImageIcon className="w-5 h-5" />
          </div>
          <div className="text-left">
            <div className="font-semibold text-slate-800 text-sm">Upload Screenshot / Gambar</div>
            <div className="text-xs text-slate-400 mt-0.5">(WhatsApp, SMS, Email, dll)</div>
          </div>
        </button>

        <button
          onClick={handlePaste}
          className="w-full bg-white/80 hover:bg-white border border-white shadow-soft p-4 flex items-center gap-4 transition-all hover:shadow-md group rounded-3xl"
        >
          <div className="w-10 h-10 rounded-full bg-slate-50 text-slate-500 flex items-center justify-center group-hover:bg-slate-100 transition-colors">
            <Link2 className="w-5 h-5" />
          </div>
          <div className="text-left">
            <div className="font-semibold text-slate-800 text-sm">Tempel Pesan atau Link</div>
            <div className="text-xs text-slate-400 mt-0.5">Saya bantu cek, aman atau tidak</div>
          </div>
        </button>
      </div>
    </div>
  );
}
