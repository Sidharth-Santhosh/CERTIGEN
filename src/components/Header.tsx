"use client";

import { useState } from "react";
import { Download, Undo, Redo, ZoomIn, ZoomOut, Loader2 } from "lucide-react";
import { useEditor } from "@/contexts/EditorContext";
import JSZip from "jszip";
import { saveAs } from "file-saver";

export default function Header() {
  const { fabricCanvas, excelData, variables, templateImage } = useEditor();
  const [isExporting, setIsExporting] = useState(false);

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
    <header className="h-16 border-b bg-white flex items-center justify-between px-6 shrink-0 relative z-10 shadow-sm">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded bg-primary text-primary-foreground flex items-center justify-center font-bold">
          C
        </div>
        <h1 className="text-xl font-bold tracking-tight">CertiGen</h1>
      </div>

      {/* Toolbar / Actions */}
      <div className="flex items-center gap-4">
        <div className="flex items-center border rounded-md p-1 bg-muted/30">
          <button className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground transition-colors" title="Zoom Out">
             <ZoomOut size={18} />
          </button>
          <span className="text-xs font-medium px-2 text-muted-foreground">Adjust Panel</span>
          <button className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground transition-colors" title="Zoom In">
            <ZoomIn size={18} />
          </button>
        </div>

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
