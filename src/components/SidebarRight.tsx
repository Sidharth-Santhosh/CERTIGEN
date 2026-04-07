"use client";

import { useEditor } from "@/contexts/EditorContext";
import { AlignLeft, AlignCenter, AlignRight, Type, MousePointerClick } from "lucide-react";
import { useEffect, useState, useCallback } from "react";
import FontPicker from "./FontPicker";

export default function SidebarRight() {
  const { activeObject, fabricCanvas, templateImage, saveHistory, canvasWidth, canvasHeight, setCanvasWidth, setCanvasHeight } = useEditor();
  const [fontFamily, setFontFamily] = useState("Arial");
  const [fontSize, setFontSize] = useState(40);
  const [fill, setFill] = useState("#000000");
  const [fontWeight, setFontWeight] = useState("normal");
  const [fontStyle, setFontStyle] = useState("normal");
  const [underline, setUnderline] = useState(false);
  const [textAlign, setTextAlign] = useState("left");
  const [useGradient, setUseGradient] = useState(false);
  const [gradColor1, setGradColor1] = useState("#7c3aed");
  const [gradColor2, setGradColor2] = useState("#ec4899");
  const [gradDir, setGradDir] = useState<"h" | "v" | "d">("h");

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

  const applyGradient = useCallback(async (c1: string, c2: string, dir: "h" | "v" | "d") => {
    if (!activeObject || !fabricCanvas) return;
    const fabricModule = await import("fabric");
    const fabric = (fabricModule as any).fabric || fabricModule;
    const ao = activeObject as any;
    const w = (ao.width ?? 200) * (ao.scaleX ?? 1);
    const h = (ao.height ?? 50) * (ao.scaleY ?? 1);
    const coords =
      dir === "h" ? { x1: 0, y1: 0, x2: w, y2: 0 } :
      dir === "v" ? { x1: 0, y1: 0, x2: 0, y2: h } :
                   { x1: 0, y1: 0, x2: w, y2: h };
    const gradient = new fabric.Gradient({
      type: "linear",
      gradientUnits: "pixels",
      coords,
      colorStops: [
        { offset: 0, color: c1 },
        { offset: 1, color: c2 },
      ],
    });
    activeObject.set("fill", gradient);
    fabricCanvas.requestRenderAll();
    saveHistory();
  }, [activeObject, fabricCanvas, saveHistory]);

  const removeFill = useCallback((color: string) => {
    if (!activeObject || !fabricCanvas) return;
    activeObject.set("fill", color);
    fabricCanvas.requestRenderAll();
    saveHistory();
    setFill(color);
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
                <FontPicker
                  value={fontFamily}
                  onChange={(f) => updateProperty("fontFamily", f)}
                />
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

            {/* Color / Gradient */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className={labelClass}>Color</label>
                {/* Solid / Gradient toggle */}
                <div className="flex items-center gap-1 p-0.5 rounded-lg border border-border bg-muted/30">
                  <button
                    onClick={() => { setUseGradient(false); removeFill(fill); }}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wide transition-all ${
                      !useGradient ? "gradient-primary text-white shadow-sm" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >Solid</button>
                  <button
                    onClick={() => { setUseGradient(true); applyGradient(gradColor1, gradColor2, gradDir); }}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wide transition-all ${
                      useGradient ? "gradient-primary text-white shadow-sm" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >Gradient</button>
                </div>
              </div>

              {!useGradient ? (
                /* Solid color picker */
                <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-input bg-background">
                  <div className="relative shrink-0">
                    <div className="w-7 h-7 rounded-md border border-border shadow-sm" style={{ background: fill }} />
                    <input type="color" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      value={fill} onChange={(e) => updateProperty("fill", e.target.value)} />
                  </div>
                  <span className="text-xs font-mono uppercase text-foreground flex-1">{fill}</span>
                </div>
              ) : (
                /* Gradient builder */
                <div className="space-y-2.5 p-3 rounded-xl border border-border bg-muted/20">
                  {/* Preview bar */}
                  <div
                    className="w-full h-7 rounded-lg shadow-sm border border-border"
                    style={{
                      background:
                        gradDir === "h" ? `linear-gradient(to right, ${gradColor1}, ${gradColor2})` :
                        gradDir === "v" ? `linear-gradient(to bottom, ${gradColor1}, ${gradColor2})` :
                                         `linear-gradient(135deg, ${gradColor1}, ${gradColor2})`,
                    }}
                  />

                  {/* Color stops */}
                  <div className="flex gap-2">
                    <div className="flex-1 space-y-1">
                      <span className="text-[9px] font-bold tracking-widest uppercase text-muted-foreground">Start</span>
                      <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg border border-input bg-background">
                        <div className="relative shrink-0">
                          <div className="w-5 h-5 rounded border border-border" style={{ background: gradColor1 }} />
                          <input type="color" className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                            value={gradColor1}
                            onChange={(e) => { setGradColor1(e.target.value); applyGradient(e.target.value, gradColor2, gradDir); }} />
                        </div>
                        <span className="text-[10px] font-mono text-foreground">{gradColor1.toUpperCase()}</span>
                      </div>
                    </div>
                    <div className="flex-1 space-y-1">
                      <span className="text-[9px] font-bold tracking-widest uppercase text-muted-foreground">End</span>
                      <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg border border-input bg-background">
                        <div className="relative shrink-0">
                          <div className="w-5 h-5 rounded border border-border" style={{ background: gradColor2 }} />
                          <input type="color" className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                            value={gradColor2}
                            onChange={(e) => { setGradColor2(e.target.value); applyGradient(gradColor1, e.target.value, gradDir); }} />
                        </div>
                        <span className="text-[10px] font-mono text-foreground">{gradColor2.toUpperCase()}</span>
                      </div>
                    </div>
                  </div>

                  {/* Direction */}
                  <div className="space-y-1">
                    <span className="text-[9px] font-bold tracking-widest uppercase text-muted-foreground">Direction</span>
                    <div className="flex gap-1.5">
                      {(["h", "v", "d"] as const).map((d) => (
                        <button
                          key={d}
                          onClick={() => { setGradDir(d); applyGradient(gradColor1, gradColor2, d); }}
                          className={`flex-1 py-1 rounded-md text-[10px] font-bold tracking-wide transition-all ${
                            gradDir === d ? "gradient-primary text-white shadow-sm" : "bg-background border border-border text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {d === "h" ? "→ Horiz" : d === "v" ? "↓ Vert" : "↘ Diag"}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Preset gradients */}
                  <div className="space-y-1">
                    <span className="text-[9px] font-bold tracking-widest uppercase text-muted-foreground">Presets</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[
                        { c1: "#7c3aed", c2: "#ec4899", label: "Violet" },
                        { c1: "#f59e0b", c2: "#ef4444", label: "Flame" },
                        { c1: "#10b981", c2: "#3b82f6", label: "Ocean" },
                        { c1: "#1e293b", c2: "#475569", label: "Slate" },
                        { c1: "#d97706", c2: "#b45309", label: "Gold" },
                        { c1: "#ec4899", c2: "#f97316", label: "Sunset" },
                        { c1: "#06b6d4", c2: "#8b5cf6", label: "Sky" },
                        { c1: "#ffffff", c2: "#cbd5e1", label: "Pearl" },
                      ].map(({ c1, c2, label }) => (
                        <button
                          key={label}
                          title={label}
                          onClick={() => { setGradColor1(c1); setGradColor2(c2); applyGradient(c1, c2, gradDir); }}
                          className="h-5 rounded border border-border hover:scale-110 transition-transform shadow-sm"
                          style={{ background: `linear-gradient(to right, ${c1}, ${c2})` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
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
