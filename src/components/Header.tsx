"use client";

import { useState, useEffect } from "react";
import { Download, Undo, Redo, Loader2, Moon, Sun } from "lucide-react";
import Image from "next/image";
import { useEditor } from "@/contexts/EditorContext";
import JSZip from "jszip";
import { saveAs } from "file-saver";

export default function Header() {
  const { fabricCanvas, excelData, variables, templateImage } = useEditor();
  const [isExporting, setIsExporting] = useState(false);
  const [theme, setTheme] = useState("light");

  useEffect(() => {
    // Check initial theme or system preference
    const isDark = document.documentElement.classList.contains("dark") || 
                   (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (isDark) {
      document.documentElement.classList.add("dark");
      setTheme("dark");
    }
  }, []);

  const toggleTheme = () => {
    if (theme === "light") {
      document.documentElement.classList.add("dark");
      localStorage.theme = "dark";
      setTheme("dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.theme = "light";
      setTheme("light");
    }
  };

  const handleExport = async () => {
    if (!fabricCanvas || !templateImage || excelData.length === 0) {
      alert("Please upload a template and standard Excel data first.");
      return;
    }

    setIsExporting(true);
    
    try {
      const zip = new JSZip();
      
      const objects = fabricCanvas.getObjects();
      
      for (let i = 0; i < excelData.length; i++) {
        const rowData = excelData[i];
        
        // Update variables on the canvas
        objects.forEach((obj: any) => {
          if (obj.type === "i-text" || obj.type === "text" || obj.type === "IText") {
            const textObj = obj as any;
            if (!textObj.originalTemplate) {
              (textObj as any).originalTemplate = textObj.text;
            }
            
            let newText = (textObj as any).originalTemplate;
            variables.forEach(v => {
              const val = rowData[v] !== undefined ? String(rowData[v]) : "";
              newText = newText.replace(new RegExp(`{{${v}}}`, "g"), val);
            });
            textObj.set({ text: newText });
          }
        });

        // Ensure canvas renders the updated text before converting to data URL
        fabricCanvas.renderAll();
        
        // Convert to dataurl
        const dataURL = fabricCanvas.toDataURL({
          format: "png",
          quality: 1,
          multiplier: 2 // High resolution export
        });

        const base64Data = dataURL.replace(/^data:image\/png;base64,/, "");
        const fileName = rowData["Name"] || rowData["name"] || `Certificate_${i + 1}`;
        zip.file(`${fileName}.png`, base64Data, { base64: true });
      }

      // Revert canvas to row 0 for preview
      const rowData = excelData[0];
      objects.forEach((obj: any) => {
        if (obj.type === "i-text" || obj.type === "text" || obj.type === "IText") {
          const textObj = obj as any;
          let newText = textObj.originalTemplate;
          variables.forEach(v => {
            const val = rowData[v] !== undefined ? String(rowData[v]) : "";
            newText = newText.replace(new RegExp(`{{${v}}}`, "g"), val);
          });
          textObj.set({ text: newText });
        }
      });
      fabricCanvas.renderAll();

      const content = await zip.generateAsync({ type: "blob" });
      saveAs(content, "CertiGen_Export.zip");

    } catch (e) {
      console.error(e);
      alert("An error occurred during export.");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <header className="h-20 border-b border-border bg-card text-card-foreground flex items-center justify-between px-6 shrink-0 relative z-10 shadow-sm transition-colors">
      <div className="flex items-center gap-6">
        <div className="flex items-center mr-2">
          <div className="relative h-16 w-56">
            <Image src="/logo.png" fill alt="CertiGen Logo" priority className="object-contain object-left scale-110 origin-left" />
          </div>
        </div>

        {/* Undo / Redo */}
        <div className="flex items-center border border-border rounded-md bg-muted/30 p-1">
           <button 
             onClick={useEditor().undo}
             disabled={!useEditor().canUndo}
             className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground transition-colors disabled:opacity-30" 
             title="Undo"
           >
             <Undo size={16} />
           </button>
           <button 
             onClick={useEditor().redo}
             disabled={!useEditor().canRedo}
             className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground transition-colors disabled:opacity-30" 
             title="Redo"
           >
             <Redo size={16} />
           </button>
        </div>
      </div>

      {/* Toolbar / Actions */}
      <div className="flex items-center gap-4">

        {/* Theme Toggle */}
        <button 
          onClick={toggleTheme}
          className="p-2 border border-border bg-card rounded-md hover:bg-muted transition-colors shadow-sm"
          title="Toggle Theme"
        >
          {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
        </button>

        <button  
          onClick={handleExport}
          disabled={isExporting || excelData.length === 0}
          className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-md font-medium text-sm hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isExporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
          {isExporting ? "Generating..." : "Export All (ZIP)"}
        </button>
      </div>
    </header>
  );
}
