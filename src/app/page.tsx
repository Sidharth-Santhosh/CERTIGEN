import Header from "@/components/Header";
import SidebarLeft from "@/components/SidebarLeft";
import SidebarRight from "@/components/SidebarRight";
import CanvasEditor from "@/components/CanvasEditor";
import { EditorProvider } from "@/contexts/EditorContext";

export default function Page() {
  return (
    <EditorProvider>
      <div className="flex flex-col h-screen overflow-hidden bg-background">
        <Header />
        
        <main className="flex-1 flex overflow-hidden">
          <SidebarLeft />
          
          <section className="flex-1 relative overflow-hidden flex items-center justify-center bg-[#F1F5F9] shadow-inner">
            <CanvasEditor />
          </section>

          <SidebarRight />
        </main>
      </div>
    </EditorProvider>
  );
}
