"use client";

import { useEditor } from "@/contexts/EditorContext";
import { AlignLeft, AlignCenter, AlignRight, Bold, Italic, Underline, Type, MousePointerClick } from "lucide-react";
import { useEffect, useState, useCallback } from "react";
import { FONT_CATEGORIES } from "@/lib/fonts";

export default function SidebarRight() {
  const { activeObject, fabricCanvas, templateImage, saveHistory, canvasWidth, canvasHeight, setCanvasWidth, setCanvasHeight } = useEditor();
  const [fontFamily, setFontFamily] = useState("Arial");
  const [fontSize, setFontSize] = useState(40);
  const [fill, setFill] = useState("#000000");
  const [fontWeight, setFontWeight] = useState("normal");
  const [fontStyle, setFontStyle] = useState("normal");
  const [underline, setUnderline] = useState(false);
  const [textAlign, setTextAlign] = useState("left");

  const isTextObj = activeObject &&
    (activeObject.type === "i-text" || activeObject.type === "text" || activeObject.type === "IText");

  useEffect(() => {
    if (isTextObj) {
      setFontFamily((activeObject.fontFamily as string) || "Arial");
      setFontSize((activeObject.fontSize as number) || 40);
      setFill((activeObject.fill as string) || "#000000");
      setFontWeight((activeObject.fontWeight as string) || "normal");
      setFontStyle((activeObject.fontStyle as string) || "normal");
      setUnderline((activeObject.underline as boolean) || false);
      setTextAlign((activeObject.textAlign as string) || "left");
    }
  }, [activeObject, isTextObj]);

  const updateProperty = useCallback((key: string, value: unknown) => {
    if (!activeObject || !fabricCanvas) return;
    activeObject.set(key, value);
    fabricCanvas.requestRenderAll();
    saveHistory();
    if (key === "fontFamily") setFontFamily(value as string);
    if (key === "fontSize") setFontSize(value as number);
    if (key === "fill") setFill(value as string);
    if (key === "fontWeight") setFontWeight(value as string);
    if (key === "fontStyle") setFontStyle(value as string);
    if (key === "underline") setUnderline(value as boolean);
    if (key === "textAlign") setTextAlign(value as string);
  }, [activeObject, fabricCanvas, saveHistory]);
  const handleAlignment = useCallback((align: "left" | "center" | "right") => {
    if (!activeObject || !fabricCanvas) return;
    const w = fabricCanvas.width ?? 800;
    activeObject.set({ textAlign: align, originX: align });
    activeObject.set({ left: align === "left" ? 40 : align === "center" ? w / 2 : w - 40 });
    activeObject.setCoords();
    fabricCanvas.requestRenderAll();
    saveHistory();
    setTextAlign(align);
  }, [activeObject, fabricCanvas, saveHistory]);

  const addCustomText = useCallback(async () => {
    if (!fabricCanvas) return;
    const isDark = document.documentElement.classList.contains("dark");
    const fabricModule = await import("fabric");
    const fabric = (fabricModule as any).fabric || fabricModule;
    const obj = new fabric.IText("Double-click to edit", {
      left: (fabricCanvas.width ?? 800) / 2, top: (fabricCanvas.height ?? 600) / 2,
      fontFamily: "Arial", fontSize: 40,
      fill: isDark ? "#ffffff" : "#000000",
      originX: "center", originY: "center", textAlign: "center",
    });
    fabricCanvas.add(obj);
    fabricCanvas.setActiveObject(obj);
    fabricCanvas.requestRenderAll();
    saveHistory();
  }, [fabricCanvas, saveHistory]);

  const isBold = fontWeight === "bold" || parseInt(fontWeight.toString()) > 500;

  const controlClass = "w-full border border-input rounded-lg p-2 text-sm bg-background text-foreground focus:ring-1 focus:ring-ring outline-none transition-shadow";
  const labelClass = "text-[10px] font-bold tracking-widest uppercase text-muted-foreground";

  return (
    <aside className="w-72 border-l border-border bg-card text-card-foreground shrink-0 flex flex-col h-full">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-border">
        <h2 className="font-bold text-sm tracking-wide">Text Customization</h2>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">

        {/* Add Custom Text */}
        {templateImage && (
          <button
            onClick={addCustomText}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl
              gradient-primary text-white text-sm font-semibold
              shadow-md shadow-violet-500/25 hover:shadow-violet-500/40
              hover:opacity-95 active:scale-95 transition-all duration-150"
          >
            <Type size={15} />
            Add Custom Text Block
          </button>
        )}

        {/* Empty selection state */}
        {!isTextObj ? (
          <div className="flex flex-col items-center justify-center gap-3 py-10 text-center animate-fade-up">
            <div className="w-12 h-12 rounded-2xl bg-muted/60 flex items-center justify-center">
              <MousePointerClick className="w-6 h-6 text-muted-foreground" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">No element selected</p>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Click a text element on the canvas to start customizing it.
              </p>
            </div>
            
            <div className="w-full mt-6 space-y-4 text-left px-2">
              <div className="space-y-1.5 focus-within:text-primary">
                <label className={labelClass}>Canvas Width</label>
                <input 
                  type="number" 
                  value={canvasWidth}
                  onChange={(e) => setCanvasWidth(parseInt(e.target.value) || 800)}
                  className={controlClass}
                />
              </div>
              <div className="space-y-1.5 focus-within:text-primary">
                <label className={labelClass}>Canvas Height</label>
                <input 
                  type="number" 
                  value={canvasHeight}
                  onChange={(e) => setCanvasHeight(parseInt(e.target.value) || 600)}
                  className={controlClass}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-5 animate-fade-up">
            <div className="h-px bg-border" />

            {/* Font Family + Weight */}
            <div className="space-y-3">
              <p className="section-label">Typography</p>
              <div className="space-y-1.5">
                <label className={labelClass}>Font Family</label>
                <select className={controlClass} value={fontFamily} onChange={(e) => updateProperty("fontFamily", e.target.value)}>
                  {FONT_CATEGORIES.map((cat) => (
                    <optgroup key={cat.label} label={cat.label}>
                      {cat.fonts.map((f) => (
                        <option key={f.value} value={f.value}>{f.label}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div className="flex gap-3">
                <div className="space-y-1.5 flex-1">
                  <label className={labelClass}>Weight</label>
                  <select className={controlClass} value={fontWeight.toString()} onChange={(e) => updateProperty("fontWeight", e.target.value)}>
                    <option value="normal">Normal</option>
                    <option value="500">Medium</option>
                    <option value="600">Semi Bold</option>
                    <option value="bold">Bold</option>
                    <option value="800">Extra Bold</option>
                    <option value="900">Black</option>
                  </select>
                </div>
                <div className="space-y-1.5 w-20">
                  <label className={labelClass}>Size</label>
                  <input type="number" className={controlClass} value={fontSize} min={8}
                    onChange={(e) => updateProperty("fontSize", parseInt(e.target.value) || 40)} />
                </div>
              </div>
            </div>

            {/* Color */}
            <div className="space-y-1.5">
              <label className={labelClass}>Color</label>
              <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-input bg-background">
                <div className="relative shrink-0">
                  <div className="w-7 h-7 rounded-md border border-border shadow-sm" style={{ background: fill }} />
                  <input type="color" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    value={fill} onChange={(e) => updateProperty("fill", e.target.value)} />
                </div>
                <span className="text-xs font-mono uppercase text-foreground flex-1">{fill}</span>
              </div>
            </div>

            {/* Style toggles */}
            <div className="space-y-1.5">
              <label className={labelClass}>Style</label>
              <div className="flex gap-1.5 p-1 rounded-lg border border-border bg-muted/30">
                {[
                  { icon: "B", active: isBold, toggle: () => updateProperty("fontWeight", isBold ? "normal" : "bold"), title: "Bold", cls: "font-black" },
                  { icon: "I", active: fontStyle === "italic", toggle: () => updateProperty("fontStyle", fontStyle === "italic" ? "normal" : "italic"), title: "Italic", cls: "italic" },
                  { icon: "U", active: underline, toggle: () => updateProperty("underline", !underline), title: "Underline", cls: "underline" },
                ].map(({ icon, active, toggle, title, cls }) => (
                  <button key={title} onClick={toggle} title={title}
                    className={`flex-1 py-1.5 rounded-md text-sm transition-all ${cls} ${active
                      ? "gradient-primary text-white shadow-sm"
                      : "text-muted-foreground hover:bg-background hover:text-foreground"}`}
                  >
                    {icon}
                  </button>
                ))}
              </div>
            </div>

            {/* Alignment */}
            <div className="space-y-1.5">
              <label className={labelClass}>Alignment</label>
              <div className="flex gap-1.5 p-1 rounded-lg border border-border bg-muted/30">
                {(["left", "center", "right"] as const).map((align) => {
                  const Icon = align === "left" ? AlignLeft : align === "center" ? AlignCenter : AlignRight;
                  return (
                    <button key={align} onClick={() => handleAlignment(align)}
                      className={`flex-1 flex justify-center py-1.5 rounded-md transition-all ${textAlign === align
                        ? "gradient-primary text-white shadow-sm"
                        : "text-muted-foreground hover:bg-background hover:text-foreground"}`}
                    >
                      <Icon size={15} />
                    </button>
                  );
                })}
              </div>
            </div>

          </div>
        )}
      </div>
    </aside>
  );
}
