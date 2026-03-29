"use client";

import { useEditor } from "@/contexts/EditorContext";
import { AlignLeft, AlignCenter, AlignRight, Bold, Italic, Underline, Type } from "lucide-react";
import { useEffect, useState } from "react";

export default function SidebarRight() {
  const { activeObject, fabricCanvas, templateImage, saveHistory } = useEditor();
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
    saveHistory();
    
    // Update local state for immediate feedback
    if (key === "fontFamily") setFontFamily(value);
    if (key === "fontSize") setFontSize(value);
    if (key === "fill") setFill(value);
    if (key === "fontWeight") setFontWeight(value);
    if (key === "fontStyle") setFontStyle(value);
    if (key === "underline") setUnderline(value);
    if (key === "textAlign") setTextAlign(value);
  };

  const handleAlignment = (align: "left" | "center" | "right") => {
    if (!activeObject || !fabricCanvas) return;
    
    const canvasWidth = fabricCanvas.width || 800;
    
    activeObject.set({
      textAlign: align,
      originX: align,
    });
    
    // Snap the text to the actual Left, Center, or Right of the canvas
    if (align === "left") {
       activeObject.set({ left: 40 }); // 40px padding from the left edge
    } else if (align === "center") {
       activeObject.set({ left: canvasWidth / 2 }); // exact center
    } else if (align === "right") {
       activeObject.set({ left: canvasWidth - 40 }); // 40px padding from the right edge
    }
    
    // Update the visual selection borders to match the new coordinates
    activeObject.setCoords();
    
    fabricCanvas.requestRenderAll();
    saveHistory();
    setTextAlign(align);
  };

  const addCustomText = () => {
    if (!fabricCanvas) return;
    const isDark = document.documentElement.classList.contains("dark");
    const fabricModule = require("fabric");
    const fabric = fabricModule.fabric || fabricModule;

    const textObj = new fabric.IText("Double-click to edit", {
      left: fabricCanvas.width ? fabricCanvas.width / 2 : 100,
      top: fabricCanvas.height ? fabricCanvas.height / 2 : 100,
      fontFamily: "Arial",
      fontSize: 40,
      fill: isDark ? "#ffffff" : "#000000",
      originX: "center",
      originY: "center",
      textAlign: "center"
    });

    fabricCanvas.add(textObj);
    fabricCanvas.setActiveObject(textObj);
    fabricCanvas.requestRenderAll();
    saveHistory();
  };

  return (
    <aside className="w-80 border-l border-border bg-card text-card-foreground shrink-0 flex flex-col h-full transition-colors">
      <div className="p-4 border-b border-border">
        <h2 className="font-semibold text-lg">Text Customization</h2>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        
        {/* ADD TEXT BUTTON */}
        {templateImage && (
          <button 
             onClick={addCustomText}
             className="w-full flex items-center justify-center gap-2 border border-border bg-card rounded-md p-2 text-sm font-medium hover:bg-primary hover:text-primary-foreground transition-colors shadow-sm"
          >
             <Type size={16} />
             Add Custom Text Block
          </button>
        )}

        {!activeObject || (activeObject.type !== "i-text" && activeObject.type !== "text") ? (
          <div className="flex items-center justify-center p-6 text-center text-sm text-muted-foreground mt-4 pt-4 border-t border-border">
            Select a text element on the canvas to customize it.
          </div>
        ) : (
          <div className="space-y-6 mt-4 pt-4 border-t border-border">
            {/* Font Family & Weight */}
            <div className="flex gap-4">
              <div className="space-y-2 flex-grow">
                <label className="text-xs font-semibold text-muted-foreground">FONT FAMILY</label>
                <select 
                  className="w-full border border-input rounded p-2 text-sm bg-background text-foreground focus:ring-1 focus:ring-ring outline-none"
                  value={fontFamily}
                  onChange={(e) => updateProperty("fontFamily", e.target.value)}
                >
                  <option value="Arial">Arial</option>
                  <option value="Times New Roman">Times New Roman</option>
                  <option value="Montserrat">Montserrat</option>
                  <option value="Poppins">Poppins</option>
                  <option value="Playfair Display">Playfair Display</option>
                  <option value="Lora">Lora</option>
                  <option value="Cinzel">Cinzel</option>
                  <option value="Great Vibes">Great Vibes</option>
                  <option value="Roboto">Roboto</option>
                </select>
              </div>

              <div className="space-y-2 w-2/5">
                <label className="text-xs font-semibold text-muted-foreground">WEIGHT</label>
                <select 
                  className="w-full border border-input rounded p-2 text-sm bg-background text-foreground focus:ring-1 focus:ring-ring outline-none"
                  value={fontWeight.toString()}
                  onChange={(e) => updateProperty("fontWeight", e.target.value)}
                >
                  <option value="normal">Normal</option>
                  <option value="500">Medium</option>
                  <option value="600">Semi Bold</option>
                  <option value="bold">Bold</option>
                  <option value="800">Extra Bold</option>
                  <option value="900">Black</option>
                </select>
              </div>
            </div>

            {/* Font Size & Color */}
            <div className="flex gap-4">
              <div className="space-y-2 flex-1">
                <label className="text-xs font-semibold text-muted-foreground">SIZE</label>
                <input 
                  type="number" 
                  className="w-full border border-input rounded p-2 text-sm bg-background text-foreground focus:ring-1 focus:ring-ring outline-none"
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
                    className="w-8 h-8 rounded shrink-0 cursor-pointer overflow-hidden p-0 border-0 bg-transparent"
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
              <div className="flex rounded-md border border-border bg-muted/30 p-1">
                <button 
                  onClick={() => updateProperty("fontWeight", fontWeight === "bold" || fontWeight > "500" ? "normal" : "bold")}
                  className={`flex-1 flex justify-center py-1.5 rounded transition-colors ${fontWeight === "bold" || parseInt(fontWeight.toString()) > 500 ? "bg-background shadow text-foreground" : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}
                >
                  <Bold size={16} />
                </button>
                <button 
                  onClick={() => updateProperty("fontStyle", fontStyle === "italic" ? "normal" : "italic")}
                  className={`flex-1 flex justify-center py-1.5 rounded transition-colors ${fontStyle === "italic" ? "bg-background shadow text-foreground" : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}
                >
                  <Italic size={16} />
                </button>
                <button 
                  onClick={() => updateProperty("underline", !underline)}
                  className={`flex-1 flex justify-center py-1.5 rounded transition-colors ${underline ? "bg-background shadow text-foreground" : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}
                >
                  <Underline size={16} />
                </button>
              </div>
            </div>

            {/* Alignment */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground">ALIGNMENT</label>
              <div className="flex rounded-md border border-border bg-muted/30 p-1">
                <button 
                  onClick={() => handleAlignment("left")}
                  className={`flex-1 flex justify-center py-1.5 rounded transition-colors ${textAlign === "left" ? "bg-background shadow text-foreground" : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}
                >
                  <AlignLeft size={16} />
                </button>
                <button 
                  onClick={() => handleAlignment("center")}
                  className={`flex-1 flex justify-center py-1.5 rounded transition-colors ${textAlign === "center" ? "bg-background shadow text-foreground" : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}
                >
                  <AlignCenter size={16} />
                </button>
                <button 
                  onClick={() => handleAlignment("right")}
                  className={`flex-1 flex justify-center py-1.5 rounded transition-colors ${textAlign === "right" ? "bg-background shadow text-foreground" : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}
                >
                  <AlignRight size={16} />
                </button>
              </div>
            </div>

          </div>
        )}
      </div>
    </aside>
  );
}
