"use client";

import { useRef, useState } from "react";
import { Upload, FileImage, FileSpreadsheet, Plus } from "lucide-react";
import * as XLSX from "xlsx";
import { useEditor } from "@/contexts/EditorContext";

export default function SidebarLeft() {
  const { templateImage, setTemplateImage, excelData, setExcelData, variables, fabricCanvas, previewRowIndex, setPreviewRowIndex, saveHistory } = useEditor();
  const imageInputRef = useRef<HTMLInputElement>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const [excelFileName, setExcelFileName] = useState<string | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setTemplateImage(url);
    }
  };

  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setExcelFileName(file.name);
    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target?.result;
      const wb = XLSX.read(bstr, { type: "binary" });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data = XLSX.utils.sheet_to_json(ws);
      
      if (data.length > 0) {
        const headers = Object.keys(data[0] as object);
        setExcelData(data, headers);
      }
    };
    reader.readAsBinaryString(file);
  };

  const addTextToCanvas = (text: string) => {
    if (!fabricCanvas) return;
    
    // Dynamically import fabric to avoid SSR issues
    const fabricModule = require("fabric");
    const fabric = fabricModule.fabric || fabricModule;
    
    const textObj = new fabric.IText(`{{${text}}}`, {
        left: fabricCanvas.width ? fabricCanvas.width / 2 : 100,
        top: fabricCanvas.height ? fabricCanvas.height / 2 : 100,
        fontFamily: "Arial",
        fontSize: 40,
        fill: "#000000",
        originX: "center",
        originY: "center"
      });
      
      fabricCanvas.add(textObj);
      fabricCanvas.setActiveObject(textObj);
      fabricCanvas.renderAll();
      saveHistory();
  };
  return (
    <aside className="w-80 border-r border-border bg-card text-card-foreground shrink-0 flex flex-col h-full transition-colors">
      <div className="p-4 border-b border-border">
        <h2 className="font-semibold text-lg">Assets & Data</h2>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Template Upload */}
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Template</h3>
          <button 
            onClick={() => imageInputRef.current?.click()}
            className="w-full h-32 border-2 border-dashed rounded-lg flex flex-col items-center justify-center gap-2 hover:bg-muted/50 transition-colors text-muted-foreground hover:text-foreground relative overflow-hidden"
          >
            {templateImage ? (
               <>
                 <img src={templateImage} className="absolute inset-0 w-full h-full object-cover opacity-30" alt="Preview" />
                 <FileImage className="w-8 h-8 opacity-80 relative z-10 text-primary" />
                 <span className="text-sm font-medium relative z-10 text-foreground">Change Template</span>
               </>
            ) : (
               <>
                 <FileImage className="w-8 h-8 opacity-50" />
                 <span className="text-sm font-medium">Upload Certificate Image</span>
               </>
            )}
          </button>
          <input 
            type="file" 
            ref={imageInputRef} 
            onChange={handleImageUpload} 
            accept="image/*" 
            className="hidden" 
          />
        </div>

        <div className="h-px bg-border w-full" />

        {/* Excel Upload & Variables */}
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Data Source</h3>
          
          <button 
            onClick={() => excelInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 border border-border bg-card rounded-md p-2 text-sm font-medium hover:bg-muted transition-colors shadow-sm"
          >
            <FileSpreadsheet className="w-4 h-4 text-green-600" />
            {excelFileName ? excelFileName : "Upload Excel (.xlsx)"}
          </button>
          <input 
            type="file" 
            ref={excelInputRef} 
            onChange={handleExcelUpload} 
            accept=".xlsx, .xls, .csv" 
            className="hidden" 
          />

          {variables.length > 0 && (
            <div className="mt-4 pt-2 border-t border-border">
              <h4 className="text-xs font-semibold text-muted-foreground mb-2">AVAILABLE VARIABLES</h4>
              <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
                Click a variable to add it to the certificate.
              </p>
              <div className="flex flex-col gap-2">
                {variables.map((v) => (
                  <button
                    key={v}
                    onClick={() => addTextToCanvas(v)}
                    className="flex justify-between items-center w-full text-left px-3 py-2 text-sm border rounded hover:border-primary hover:bg-muted/30 transition-colors group"
                  >
                    <span className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded text-foreground">
                      {`{{${v}}}`}
                    </span>
                    <Plus className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                  </button>
                ))}
              </div>
              
              <div className="mt-4 pt-4 border-t border-border flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">PREVIEW ROW</span>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => setPreviewRowIndex(Math.max(0, previewRowIndex - 1))}
                    disabled={previewRowIndex === 0}
                    className="w-6 h-6 flex items-center justify-center border rounded bg-muted/50 hover:bg-muted disabled:opacity-50"
                  >
                    -
                  </button>
                  <span className="text-xs font-mono">{previewRowIndex + 1} / {excelData.length}</span>
                  <button 
                    onClick={() => setPreviewRowIndex(Math.min(excelData.length - 1, previewRowIndex + 1))}
                    disabled={previewRowIndex === excelData.length - 1}
                    className="w-6 h-6 flex items-center justify-center border rounded bg-muted/50 hover:bg-muted disabled:opacity-50"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
