"use client";

import { useEditor, getObjectKey } from "@/contexts/EditorContext";
import { AlignLeft, AlignCenter, AlignRight, Type, MousePointerClick, Globe, User, RotateCcw } from "lucide-react";
import { useEffect, useState, useCallback } from "react";
import { FONT_CATEGORIES, loadFontForCanvas } from "@/lib/fonts";
import FontSelect from "@/components/FontSelect";

export default function SidebarRight() {
  const {
    activeObject,
    fabricCanvas,
    templateImage,
    saveHistory,
    updateCurrentRowField,
    editScope,
    setEditScope,
    previewRowIndex,
    rowStyles,
    updateRowStyleOverride,
    clearRowOverrides,
    hasRowOverrides,
    excelData,
    updateRowText,
    totalParticipants,
    getParticipantName,
  } = useEditor();

  const [textContent, setTextContent] = useState("");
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
    if (isTextObj && activeObject) {
      const objKey = getObjectKey(activeObject);
      const rowOverride = rowStyles[previewRowIndex]?.[objKey] || {};

      setTextContent((activeObject.text as string) || "");
      setFontFamily((rowOverride.fontFamily as string) || (activeObject.fontFamily as string) || "Arial");
      setFontSize((rowOverride.fontSize as number) || (activeObject.fontSize as number) || 40);
      setFill((rowOverride.fill as string) || (activeObject.fill as string) || "#000000");
      setFontWeight((rowOverride.fontWeight as string) || (activeObject.fontWeight as string) || "normal");
      setFontStyle((rowOverride.fontStyle as string) || (activeObject.fontStyle as string) || "normal");
      setUnderline(rowOverride.underline !== undefined ? (rowOverride.underline as boolean) : ((activeObject.underline as boolean) || false));
      setTextAlign((rowOverride.textAlign as string) || (activeObject.textAlign as string) || "left");
    }
  }, [activeObject, isTextObj, previewRowIndex, rowStyles]);

  const updateTextContent = useCallback((newText: string) => {
    if (!activeObject || !fabricCanvas) return;
    activeObject.set("text", newText);
    const objKey = getObjectKey(activeObject);
    updateRowText(previewRowIndex, objKey, newText);

    const tpl = activeObject.originalTemplate || "";
    const match = tpl.match(/{{(.*?)}}/);
    if (match && match[1]) {
      updateCurrentRowField(match[1].trim(), newText);
    } else if (previewRowIndex === 0) {
      activeObject.originalTemplate = newText;
    }
    fabricCanvas.requestRenderAll();
    saveHistory();
    setTextContent(newText);
  }, [activeObject, fabricCanvas, saveHistory, updateCurrentRowField, updateRowText, previewRowIndex]);

  const updateProperty = useCallback(async (key: string, value: unknown) => {
    if (!activeObject || !fabricCanvas) return;

    if (!activeObject.baseStyle) {
      activeObject.baseStyle = {
        fontFamily: activeObject.fontFamily || "Arial",
        fontSize: activeObject.fontSize || 40,
        fill: activeObject.fill || "#000000",
        fontWeight: activeObject.fontWeight || "normal",
        fontStyle: activeObject.fontStyle || "normal",
        underline: activeObject.underline || false,
        textAlign: activeObject.textAlign || "left",
      };
    }

    const objKey = getObjectKey(activeObject);

    if (editScope === "current") {
      updateRowStyleOverride(previewRowIndex, objKey, key, value);
      activeObject.set(key, value);
    } else {
      activeObject.baseStyle[key] = value;
      activeObject.set(key, value);
    }

    if (key === "fontFamily" || key === "fontWeight" || key === "fontStyle") {
      const family = (key === "fontFamily" ? value : activeObject.fontFamily) as string;
      const weight = (key === "fontWeight" ? value : activeObject.fontWeight) as string;
      const style = (key === "fontStyle" ? value : activeObject.fontStyle) as string;
      await loadFontForCanvas(family, weight, style);
    }

    fabricCanvas.requestRenderAll();
    saveHistory();
    if (key === "fontFamily") setFontFamily(value as string);
    if (key === "fontSize") setFontSize(value as number);
    if (key === "fill") setFill(value as string);
    if (key === "fontWeight") setFontWeight(value as string);
    if (key === "fontStyle") setFontStyle(value as string);
    if (key === "underline") setUnderline(value as boolean);
    if (key === "textAlign") setTextAlign(value as string);
  }, [activeObject, fabricCanvas, editScope, previewRowIndex, updateRowStyleOverride, saveHistory]);

  const handleAlignment = useCallback((align: "left" | "center" | "right") => {
    if (!activeObject || !fabricCanvas) return;
    const canvasWidth = fabricCanvas.width ?? 800;
    const margin = Math.max(40, canvasWidth * 0.08);

    if (align === "center") {
      activeObject.set({ textAlign: "center", originX: "center", left: canvasWidth / 2 });
    } else if (align === "left") {
      activeObject.set({ textAlign: "left", originX: "left", left: margin });
    } else if (align === "right") {
      activeObject.set({ textAlign: "right", originX: "right", left: canvasWidth - margin });
    }

    activeObject.setCoords();
    fabricCanvas.requestRenderAll();
    saveHistory();
    updateProperty("textAlign", align);
  }, [activeObject, fabricCanvas, saveHistory, updateProperty]);

  const centerHorizontally = useCallback(() => {
    if (!activeObject || !fabricCanvas) return;
    activeObject.set({ textAlign: "center", originX: "center" });
    if (typeof (fabricCanvas as any).centerObjectH === "function") {
      (fabricCanvas as any).centerObjectH(activeObject);
    } else {
      activeObject.set({ left: (fabricCanvas.width ?? 800) / 2 });
    }
    activeObject.setCoords();
    fabricCanvas.requestRenderAll();
    saveHistory();
    updateProperty("textAlign", "center");
  }, [activeObject, fabricCanvas, saveHistory, updateProperty]);

  const centerVertically = useCallback(() => {
    if (!activeObject || !fabricCanvas) return;
    if (typeof (fabricCanvas as any).centerObjectV === "function") {
      (fabricCanvas as any).centerObjectV(activeObject);
    } else {
      activeObject.set({ top: (fabricCanvas.height ?? 600) / 2 });
    }
    activeObject.setCoords();
    fabricCanvas.requestRenderAll();
    saveHistory();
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
    obj.originalTemplate = "Double-click to edit";
    obj.id = `text_${Date.now()}`;
    fabricCanvas.add(obj);
    fabricCanvas.setActiveObject(obj);
    fabricCanvas.requestRenderAll();
    saveHistory();

    setTimeout(() => {
      if (typeof (obj as any).enterEditing === "function") {
        (obj as any).enterEditing();
        if (typeof (obj as any).selectAll === "function") {
          (obj as any).selectAll();
        }
        fabricCanvas.requestRenderAll();
      }
    }, 50);
  }, [fabricCanvas, saveHistory]);

  const isBold = fontWeight === "bold" || parseInt(fontWeight.toString()) > 500;

  const controlClass = "w-full border border-input rounded-lg p-2 text-sm bg-background text-foreground focus:ring-1 focus:ring-ring outline-none transition-shadow";
  const labelClass = "text-[10px] font-bold tracking-widest uppercase text-muted-foreground";

  const currentRowName = getParticipantName(previewRowIndex);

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

        {/* Scope Selector Box (Always visible when text is selected and multiple participants exist) */}
        {(totalParticipants > 1 || excelData.length > 0) && isTextObj && (
          <div className="p-3 rounded-xl border border-border bg-muted/40 space-y-2.5 animate-fade-up">
            <div className="flex items-center justify-between">
              <span className={labelClass}>Apply Edits To</span>
              {editScope === "current" && (
                <span className="text-[10px] font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-md truncate max-w-[120px]" title={currentRowName}>
                  #{previewRowIndex + 1}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 bg-background rounded-lg border border-border">
              <button
                type="button"
                onClick={() => setEditScope("all")}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-semibold rounded-md transition-all ${
                  editScope === "all"
                    ? "gradient-primary text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                <Globe size={13} />
                <span>All Pages</span>
              </button>
              <button
                type="button"
                onClick={() => setEditScope("current")}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-semibold rounded-md transition-all ${
                  editScope === "current"
                    ? "gradient-primary text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                <User size={13} />
                <span>Current Only</span>
              </button>
            </div>

            <label className="flex items-center gap-2 cursor-pointer pt-0.5 select-none">
              <input
                type="checkbox"
                checked={editScope === "current"}
                onChange={(e) => setEditScope(e.target.checked ? "current" : "all")}
                className="w-3.5 h-3.5 rounded text-primary focus:ring-primary border-input cursor-pointer"
              />
              <span className="text-[11px] text-muted-foreground leading-tight">
                Apply changes to <strong>Page #{previewRowIndex + 1}</strong> only
              </span>
            </label>

            {hasRowOverrides(previewRowIndex) && (
              <button
                type="button"
                onClick={() => {
                  clearRowOverrides(previewRowIndex);
                  if (activeObject && activeObject.baseStyle) {
                    Object.entries(activeObject.baseStyle).forEach(([k, v]) => activeObject.set(k, v));
                    fabricCanvas?.requestRenderAll();
                    if (activeObject.fontFamily) setFontFamily(activeObject.fontFamily as string);
                    if (activeObject.fontSize) setFontSize(activeObject.fontSize as number);
                    if (activeObject.fill) setFill(activeObject.fill as string);
                    if (activeObject.fontWeight) setFontWeight(activeObject.fontWeight as string);
                    if (activeObject.fontStyle) setFontStyle(activeObject.fontStyle as string);
                    if (activeObject.textAlign) setTextAlign(activeObject.textAlign as string);
                    if (activeObject.underline !== undefined) setUnderline(activeObject.underline as boolean);
                  }
                }}
                className="text-[10px] text-destructive/85 hover:text-destructive hover:underline flex items-center justify-end w-full gap-1 pt-1 font-medium"
              >
                <RotateCcw size={11} /> Reset Person #{previewRowIndex + 1} custom styles
              </button>
            )}
          </div>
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
          </div>
        ) : (
          <div className="space-y-5 animate-fade-up">
            <div className="h-px bg-border" />

            {/* Text Content */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className={labelClass}>Text Content</label>
                <span className="text-[10px] text-muted-foreground">or edit on canvas</span>
              </div>
              <textarea
                rows={2}
                className={`${controlClass} resize-none`}
                value={textContent}
                onChange={(e) => updateTextContent(e.target.value)}
                placeholder="Type your text here..."
              />
            </div>

            {/* Font Family + Weight */}
            <div className="space-y-3">
              <p className="section-label">Typography</p>
              <div className="space-y-1.5">
                <label className={labelClass}>Font Family</label>
                <FontSelect
                  value={fontFamily}
                  onChange={(val) => updateProperty("fontFamily", val)}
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
            <div className="space-y-2">
              <label className={labelClass}>Alignment</label>
              <div className="flex gap-1.5 p-1 rounded-lg border border-border bg-muted/30">
                {(["left", "center", "right"] as const).map((align) => {
                  const Icon = align === "left" ? AlignLeft : align === "center" ? AlignCenter : AlignRight;
                  return (
                    <button
                      key={align}
                      onClick={() => handleAlignment(align)}
                      title={`Align ${align}`}
                      className={`flex-1 flex justify-center py-1.5 rounded-md transition-all ${
                        textAlign === align
                          ? "gradient-primary text-white shadow-sm"
                          : "text-muted-foreground hover:bg-background hover:text-foreground"
                      }`}
                    >
                      <Icon size={15} />
                    </button>
                  );
                })}
              </div>

              {/* Quick Center Buttons */}
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button
                  onClick={centerHorizontally}
                  title="Center text horizontally on certificate"
                  className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border border-border bg-background hover:bg-muted text-[11px] font-medium text-foreground transition-all"
                >
                  <AlignCenter size={13} className="text-primary shrink-0" />
                  <span>Center H</span>
                </button>
                <button
                  onClick={centerVertically}
                  title="Center text vertically on certificate"
                  className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border border-border bg-background hover:bg-muted text-[11px] font-medium text-foreground transition-all"
                >
                  <AlignCenter size={13} className="text-primary rotate-90 shrink-0" />
                  <span>Center V</span>
                </button>
              </div>
            </div>

          </div>
        )}
      </div>
    </aside>
  );
}
