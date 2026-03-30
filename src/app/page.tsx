import Header from "@/components/Header";
import SidebarLeft from "@/components/SidebarLeft";
import SidebarRight from "@/components/SidebarRight";
import CanvasEditor from "@/components/CanvasEditor";
import { EditorProvider } from "@/contexts/EditorContext";

export default function Page() {
  return (
    <EditorProvider>
      <div className="flex flex-col h-screen overflow-hidden bg-background">
        {/* Gradient accent bar at the very top */}
        <div className="h-[3px] w-full gradient-primary shrink-0" />

        <Header />

        <main className="flex-1 flex overflow-hidden">
          <SidebarLeft />

          {/* Canvas workspace — dot-grid background */}
          <section className="flex-1 relative overflow-hidden flex items-center justify-center canvas-workspace shadow-inner">
            <CanvasEditor />
          </section>

          <SidebarRight />
        </main>
      </div>
    </EditorProvider>
  );
}
