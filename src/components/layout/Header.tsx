import { HelpCircle, Bot } from "lucide-react";

export function Header() {
  return (
    <header className="flex items-center justify-between px-8 lg:px-16 xl:px-24 py-6 lg:py-8 z-10">
      {/* Logo */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-600 to-blue-400 shadow-glow flex items-center justify-center relative overflow-hidden">
          <div className="absolute inset-0 bg-white/20 backdrop-blur-sm" />
          <Bot className="w-6 h-6 text-white relative z-10" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 leading-none">TEMANI</h1>
          <p className="text-xs text-slate-500 font-medium">AI Companion</p>
        </div>
      </div>
      
      {/* Navigation */}
      <nav className="hidden md:flex bg-slate-100/80 rounded-full p-1 border border-white/80 shadow-sm">
        <button className="px-6 py-2 rounded-full bg-blue-50 text-blue-600 font-semibold text-sm shadow-sm transition-colors">
          Beranda
        </button>
        <button className="px-6 py-2 rounded-full text-slate-500 font-medium text-sm hover:text-slate-800 transition-colors">
          Riwayat
        </button>
        <button className="px-6 py-2 rounded-full text-slate-500 font-medium text-sm hover:text-slate-800 transition-colors">
          Pengaturan
        </button>
      </nav>
      
      {/* Actions */}
      <div className="flex items-center gap-4 text-slate-400">
        <button className="hover:text-slate-700 transition-colors" aria-label="Bantuan">
          <HelpCircle className="w-6 h-6" />
        </button>
        <button className="font-semibold text-lg hover:text-slate-700 transition-colors" aria-label="Aksesibilitas Teks">
          Aa
        </button>
      </div>
    </header>
  );
}
