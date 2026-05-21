import { Header } from "@/components/layout/Header";
import { FooterFeatures } from "@/components/layout/FooterFeatures";
import { ActionButtons } from "@/features/assistant/components/ActionButtons";
import { OrbVisual } from "@/features/assistant/components/OrbVisual";
import { FloatingPreview } from "@/features/assistant/components/FloatingPreview";
import { AssistantPanel } from "@/features/assistant/components/AssistantPanel";

export default function Home() {
  return (
    <>
      <div className="w-full max-w-[1600px] h-full min-h-[90vh] bg-white/70 backdrop-blur-[20px] rounded-[2rem] lg:rounded-[3rem] flex flex-col relative overflow-hidden shadow-2xl border border-white/50 mx-auto">
        <Header />
        
        <main className="flex-1 flex flex-col lg:flex-row relative z-10">
          <ActionButtons />
          <OrbVisual />
        </main>
        
        <FooterFeatures />
      </div>
      
      <FloatingPreview />
      <AssistantPanel />
    </>
  );
}
