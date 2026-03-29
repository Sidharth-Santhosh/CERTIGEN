"use client";

import { useEditor } from "@/contexts/EditorContext";
import { AlignLeft, AlignCenter, AlignRight, Bold, Italic, Underline } from "lucide-react";
import { useEffect, useState } from "react";

export default function SidebarRight() {
  const { activeObject, fabricCanvas } = useEditor();
  const [fontFamily, setFontFamily] = useState("Arial");
  const [fontSize, setFontSize] = useState(40);
  const [fill, setFill] = useState("#000000");
  const [fontWeight, setFontWeight] = useState("normal");
  const [fontStyle, setFontStyle] = useState("normal");
  const [underline, setUnderline] = useState(false);
  const [textAlign, setTextAlign] = useState("left");

  // Sync state with selected fabric object
  useEffect(() => {
    if (activeObject && (activeObject.type === "i-text" || activeObject.type === "text" || activeObject.type === "IText")) {
      const textObj = activeObject as any;
      setFontFamily(textObj.fontFamily || "Arial");
      setFontSize(textObj.fontSize || 40);
      setFill((textObj.fill as string) || "#000000");
      setFontWeight((textObj.fontWeight as string) || "normal");
      setFontStyle(textObj.fontStyle || "normal");
      setUnderline(textObj.underline || false);
      setTextAlign(textObj.textAlign || "left");
    }
  }, [activeObject]);

  const updateProperty = (key: string, value: any) => {
    if (!activeObject || !fabricCanvas) return;
    activeObject.set(key, value);
    fabricCanvas.requestRenderAll();
    
    // Update local state for immediate feedback
    if (key === "fontFamily") setFontFamily(value);
    if (key === "fontSize") setFontSize(value);
    if (key === "fill") setFill(value);
    if (key === "fontWeight") setFontWeight(value);
    if (key === "fontStyle") setFontStyle(value);
    if (key === "underline") setUnderline(value);
    if (key === "textAlign") setTextAlign(value);
  };

  if (!activeObject || (activeObject.type !== "i-text" && activeObject.type !== "text")) {
    return (
      <aside className="w-80 border-l bg-white shrink-0 flex flex-col h-full">
        <div className="p-4 border-b">
          <h2 className="font-semibold text-lg">Design</h2>
        </div>
        <div className="flex-1 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">
          Select a text element on the canvas to customize it.
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-80 border-l bg-white shrink-0 flex flex-col h-full">
      <div className="p-4 border-b">
        <h2 className="font-semibold text-lg">Text Customization</h2>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        
        {/* Font Family */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-muted-foreground">FONT FAMILY</label>
          <select 
            className="w-full border rounded p-2 text-sm bg-background focus:ring-1 focus:ring-ring outline-none"
            value={fontFamily}
            onChange={(e) => updateProperty("fontFamily", e.target.value)}
          >
            <option value="Arial">Arial</option>
            <option value="Times New Roman">Times New Roman</option>
            <option value="Courier New">Courier New</option>
            <option value="Georgia">Georgia</option>
            <option value="Verdana">Verdana</option>
            <option value="Inter">Inter (System)</option>
          </select>
        </div>

        {/* Font Size & Color */}
        <div className="flex gap-4">
          <div className="space-y-2 flex-1">
            <label className="text-xs font-semibold text-muted-foreground">SIZE</label>
            <input 
              type="number" 
              className="w-full border rounded p-2 text-sm focus:ring-1 focus:ring-ring outline-none"
              value={fontSize}
              onChange={(e) => updateProperty("fontSize", parseInt(e.target.value) || 40)}
              min={8}
            />
          </div>
          <div className="space-y-2 flex-1">
            <label className="text-xs font-semibold text-muted-foreground">COLOR</label>
            <div className="flex items-center gap-2">
              <input 
                type="color" 
                className="w-8 h-8 rounded shrink-0 cursor-pointer overflow-hidden p-0 border-0"
                value={fill}
                onChange={(e) => updateProperty("fill", e.target.value)}
              />
              <span className="text-xs uppercase font-mono">{fill}</span>
            </div>
          </div>
        </div>

        {/* Text Style */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-muted-foreground">STYLE</label>
          <div className="flex rounded-md border bg-muted/30 p-1">
            <button 
              onClick={() => updateProperty("fontWeight", fontWeight === "bold" ? "normal" : "bold")}
              className={`flex-1 flex justify-center py-1.5 rounded transition-colors ${fontWeight === "bold" ? "bg-white shadow" : "hover:bg-muted"}`}
            >
              <Bold size={16} />
            </button>
            <button 
              onClick={() => updateProperty("fontStyle", fontStyle === "italic" ? "normal" : "italic")}
              className={`flex-1 flex justify-center py-1.5 rounded transition-colors ${fontStyle === "italic" ? "bg-white shadow" : "hover:bg-muted"}`}
            >
              <Italic size={16} />
            </button>
            <button 
              onClick={() => updateProperty("underline", !underline)}
              className={`flex-1 flex justify-center py-1.5 rounded transition-colors ${underline ? "bg-white shadow" : "hover:bg-muted"}`}
            >
              <Underline size={16} />
            </button>
          </div>
        </div>

        {/* Alignment */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-muted-foreground">ALIGNMENT</label>
          <div className="flex rounded-md border bg-muted/30 p-1">
            <button 
              onClick={() => updateProperty("textAlign", "left")}
              className={`flex-1 flex justify-center py-1.5 rounded transition-colors ${textAlign === "left" ? "bg-white shadow" : "hover:bg-muted"}`}
            >
              <AlignLeft size={16} />
            </button>
            <button 
              onClick={() => updateProperty("textAlign", "center")}
              className={`flex-1 flex justify-center py-1.5 rounded transition-colors ${textAlign === "center" ? "bg-white shadow" : "hover:bg-muted"}`}
            >
              <AlignCenter size={16} />
            </button>
            <button 
              onClick={() => updateProperty("textAlign", "right")}
              className={`flex-1 flex justify-center py-1.5 rounded transition-colors ${textAlign === "right" ? "bg-white shadow" : "hover:bg-muted"}`}
            >
              <AlignRight size={16} />
            </button>
          </div>
        </div>

      </div>
    </aside>
  );
}
