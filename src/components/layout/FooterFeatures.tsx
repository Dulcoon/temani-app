import { ShieldCheck, Volume2, Smile } from "lucide-react";

export function FooterFeatures() {
  return (
    <div className="px-8 lg:px-16 xl:px-24 pb-8 lg:pb-12 z-20">
      <div className="bg-white/70 backdrop-blur-xl p-6 lg:p-8 flex flex-col md:flex-row items-center justify-between gap-6 border border-white shadow-xl rounded-[2.5rem]">
        
        {/* Feature 1 */}
        <div className="flex items-center gap-4 flex-1">
          <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-800">Aman & Terpercaya</h4>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Saya di sini untuk menjaga Anda dari penipuan digital.
            </p>
          </div>
        </div>
        
        {/* Divider */}
        <div className="hidden md:block w-px h-12 bg-slate-200" />
        
        {/* Feature 2 */}
        <div className="flex items-center gap-4 flex-1">
          <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0">
            <Volume2 className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-800">Dibacakan dengan Suara</h4>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Semua hasil akan saya bacakan untuk Anda.
            </p>
          </div>
        </div>
        
        {/* Divider */}
        <div className="hidden md:block w-px h-12 bg-slate-200" />
        
        {/* Feature 3 */}
        <div className="flex items-center gap-4 flex-1">
          <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0">
            <Smile className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-800">Mudah Dipahami</h4>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Saya jelaskan dengan bahasa sederhana, seperti keluarga.
            </p>
          </div>
        </div>
        
      </div>
      
      {/* Footer Text */}
      <div className="text-center mt-6 text-xs text-slate-400 font-medium">
        TEMANI AI Companion • Dibuat untuk membantu orang tua Indonesia <span className="text-pink-300">♥</span>
      </div>
    </div>
  );
}
