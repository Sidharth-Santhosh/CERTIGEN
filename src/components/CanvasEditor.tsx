"use client";

import { useEffect, useRef, useMemo, useState } from "react";
import { useEditor } from "@/contexts/EditorContext";
import { type FabricObject } from "@/contexts/EditorContext";
import { Trash2, AlignLeft, AlignCenter, AlignRight, Award } from "lucide-react";
import { FONT_CATEGORIES } from "@/lib/fonts";

function isTextObject(obj: FabricObject): boolean {
  return obj.type === "i-text" || obj.type === "text" || obj.type === "IText";
}

export default function CanvasEditor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    templateImage, setFabricCanvas, fabricCanvas,
    setActiveObject, excelData, previewRowIndex,
    variables, saveHistory, deleteActiveObject,
    canvasWidth, canvasHeight
  } = useEditor();

  const [contextMenu, setContextMenu] = useState<{
    x: number; y: number; visible: boolean; target: FabricObject;
  } | null>(null);

  const saveHistoryRef = useRef(saveHistory);
  useEffect(() => { saveHistoryRef.current = saveHistory; }, [saveHistory]);

  const varRegexMap = useMemo(
    () => new Map(variables.map((v) => [v, new RegExp(`{{${v}}}`, "g")])),
    [variables]
  );

  const fillTemplate = (tpl: string, row: Record<string, unknown>) => {
    let text = tpl;
    varRegexMap.forEach((re, v) => {
      re.lastIndex = 0;
      text = text.replace(re, row[v] !== undefined ? String(row[v]) : "");
    });
    return text;
  };

  // ── Canvas init ───────────────────────────────────────────
  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;
    let canvas: any;
    let isDisposed = false;

    import("fabric").then((fabricModule: any) => {
      if (isDisposed) return;
      const fabric = fabricModule.fabric || fabricModule;
      canvas = new fabric.Canvas(canvasRef.current, {
        width: canvasWidth,
        height: canvasHeight,
        preserveObjectStacking: true, fireRightClick: true, stopContextMenu: true,
      });
      setFabricCanvas(canvas);

      canvas.on("selection:created",  (e: any) => setActiveObject(e.selected?.[0] ?? null));
      canvas.on("selection:updated",  (e: any) => setActiveObject(e.selected?.[0] ?? null));
      canvas.on("selection:cleared",  ()        => { setActiveObject(null); setContextMenu(null); });
      canvas.on("object:modified",    ()        => { saveHistoryRef.current(); canvas.renderAll(); });
      canvas.on("mouse:down", (e: any) => {
        if (e.e.button === 2 || e.button === 3) {
          e.e.preventDefault();
          if (e.target && isTextObject(e.target)) {
            canvas.setActiveObject(e.target);
            setActiveObject(e.target);
            setContextMenu({ x: e.e.clientX, y: e.e.clientY, visible: true, target: e.target });
          } else { setContextMenu(null); }
        } else { setContextMenu(null); }
      });
    });
    return () => { isDisposed = true; canvas?.dispose(); };
  }, [setFabricCanvas, setActiveObject]);

  // ── Background image ──────────────────────────────────────
  useEffect(() => {
    if (!fabricCanvas || !templateImage) return;

    import("fabric").then((fabricModule: any) => {
      const fabric = fabricModule.fabric || fabricModule;
      fabric.Image.fromURL(templateImage).then((img: any) => {
        if (!fabricCanvas) return;
        
        const scale = Math.max(
          canvasWidth / (img.width || 1), 
          canvasHeight / (img.height || 1)
        );

        fabricCanvas.setDimensions({ width: canvasWidth, height: canvasHeight });

        img.set({
          scaleX: scale,
          scaleY: scale,
          originX: "left",
          originY: "top",
        });
        fabricCanvas.backgroundImage = img;
        fabricCanvas.renderAll();
      });
    });
  }, [templateImage, fabricCanvas, canvasWidth, canvasHeight]);

  // ── Preview row ───────────────────────────────────────────
  useEffect(() => {
    if (!fabricCanvas || excelData.length === 0) return;
    const row = excelData[previewRowIndex] as Record<string, unknown>;
    if (!row) return;
    fabricCanvas.getObjects().forEach((obj) => {
      if (isTextObject(obj)) {
        if (!obj.originalTemplate) obj.originalTemplate = obj.text;
        obj.set("text", fillTemplate(obj.originalTemplate ?? "", row));
      }
    });
    fabricCanvas.renderAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewRowIndex, excelData, fabricCanvas, varRegexMap]);

  const updateContextProperty = (key: string, value: unknown) => {
    if (!contextMenu?.target || !fabricCanvas) return;
    contextMenu.target.set(key, value);
    fabricCanvas.requestRenderAll();
    saveHistory();
    setContextMenu({ ...contextMenu });
  };

  const handleContextAlignment = (align: "left" | "center" | "right") => {
    if (!contextMenu?.target || !fabricCanvas) return;
    const center = contextMenu.target.getCenterPoint();
    contextMenu.target.set({ textAlign: align, originX: align });
    contextMenu.target.setPositionByOrigin(center, "center", "center");
    contextMenu.target.setCoords();
    fabricCanvas.requestRenderAll();
    saveHistory();
    setContextMenu({ ...contextMenu });
  };

  // ── Empty state steps ─────────────────────────────────────
  const steps = [
    { n: "1", label: "Upload a certificate template" },
    { n: "2", label: "Load your Excel / CSV data" },
    { n: "3", label: "Place variable fields & export" },
  ];

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-6 relative overflow-auto" ref={containerRef}>

      {/* Beautiful empty state */}
      {!templateImage && (
        <div className="flex flex-col items-center gap-6 animate-fade-up select-none">
          {/* Floating icon */}
          <div className="w-20 h-20 rounded-3xl gradient-primary shadow-2xl shadow-violet-500/30 flex items-center justify-center animate-float">
            <Award className="w-10 h-10 text-white" />
          </div>

          <div className="text-center space-y-1.5">
             <h2 className="text-xl font-bold gradient-text">Start Creating Certificates</h2>
            <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
              Upload a template image from the left panel and follow the steps below.
            </p>
          </div>

          {/* Step cards */}
          <div className="flex items-start gap-3 mt-2">
            {steps.map(({ n, label }, i) => (
               <div key={n} className="flex items-start gap-2">
                 <div className="flex flex-col items-center gap-1.5">
                   <div className="w-7 h-7 rounded-full gradient-primary flex items-center justify-center shadow-md shadow-violet-500/25 text-white text-xs font-bold shrink-0">
                     {n}
                   </div>
                   <p className="text-[11px] text-muted-foreground text-center max-w-[88px] leading-tight">{label}</p>
                 </div>
                 {i < steps.length - 1 && (
                   <svg className="w-5 h-5 mt-1 text-muted-foreground/40 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                   </svg>
                 )}
               </div>
            ))}
          </div>
        </div>
      )}

      {/* Canvas */}
       <div 
        className={`shadow-2xl ring-1 ring-border/60 rounded-sm bg-white overflow-hidden ${!templateImage ? "hidden" : ""}`}
        style={{ width: canvasWidth, height: canvasHeight, minWidth: canvasWidth, minHeight: canvasHeight, transform: 'scale(1)', transformOrigin: 'center' }}
      >
        <canvas ref={canvasRef} />
      </div>

      {/* Right-click context menu */}
      {contextMenu?.visible && (
        <div
          className="fixed z-50 bg-card border border-border rounded-xl shadow-2xl shadow-black/10 flex flex-col p-3 min-w-52 text-card-foreground space-y-3 animate-fade-up"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Font Family</label>
            <select
              className="w-full border border-input rounded-lg p-1.5 text-xs bg-background text-foreground outline-none focus:ring-1 focus:ring-ring"
              value={(contextMenu.target.fontFamily as string) || "Arial"}
              onChange={(e) => updateContextProperty("fontFamily", e.target.value)}
            >
              {FONT_CATEGORIES.map((cat) => (
                <optgroup key={cat.label} label={cat.label}>
                  {cat.fonts.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 justify-between">
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Size</label>
            <input type="number"
              className="w-16 border border-input rounded-lg p-1 text-xs bg-background text-right outline-none focus:ring-1 focus:ring-ring"
              value={(contextMenu.target.fontSize as number) || 40}
              onChange={(e) => updateContextProperty("fontSize", parseInt(e.target.value) || 40)}
            />
          </div>

          <div className="flex border border-border rounded-lg items-center bg-muted/30 overflow-hidden">
            {(["left", "center", "right"] as const).map((a, i) => {
              const Icon = a === "left" ? AlignLeft : a === "center" ? AlignCenter : AlignRight;
              return (
                <button key={a} onClick={() => handleContextAlignment(a)}
                  className={`flex-1 p-1.5 hover:bg-muted transition-colors ${i === 1 ? "border-x border-border" : ""}`}>
                  <Icon size={13} className="mx-auto" />
                </button>
              );
            })}
          </div>

          <div className="h-px bg-border" />

          <button
            onClick={() => { deleteActiveObject(); setContextMenu(null); }}
            className="flex items-center gap-2 px-2 py-1.5 text-sm text-destructive hover:bg-destructive/10 rounded-lg w-full text-left transition-colors font-semibold"
          >
            <Trash2 size={13} />
            Delete Element
          </button>
        </div>
      )}
    </div>
  );
}
