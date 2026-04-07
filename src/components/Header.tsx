"use client";

import { useState, useEffect, useCallback } from "react";
import { Download, Undo, Redo, Loader2, Moon, Sun } from "lucide-react";
import Image from "next/image";
import { useEditor } from "@/contexts/EditorContext";
import JSZip from "jszip";
import { saveAs } from "file-saver";

export default function Header() {
  const {
    fabricCanvas, excelData, variables, templateImage,
    undo, redo, canUndo, canRedo, history, redoStack,
  } = useEditor();

  // ── Global keyboard shortcuts ────────────────────────────────────────────
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      // Don't intercept when typing inside an input / contenteditable
      if (tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement).isContentEditable) return;
      if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (canUndo) undo();
      }
      if (
        (e.ctrlKey && e.key.toLowerCase() === "y") ||
        (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "z")
      ) {
        e.preventDefault();
        if (canRedo) redo();
      }
    },
    [undo, redo, canUndo, canRedo]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  const [isExporting, setIsExporting] = useState(false);
  const [theme, setTheme] = useState("light");

  useEffect(() => {
    const isDark =
      document.documentElement.classList.contains("dark") ||
      (!("theme" in localStorage) && window.matchMedia("(prefers-color-scheme: dark)").matches);
    if (isDark) { document.documentElement.classList.add("dark"); setTheme("dark"); }
  }, []);

  const toggleTheme = () => {
    if (theme === "light") {
      document.documentElement.classList.add("dark"); localStorage.theme = "dark"; setTheme("dark");
    } else {
      document.documentElement.classList.remove("dark"); localStorage.theme = "light"; setTheme("light");
    }
  };

  const handleExport = async () => {
    if (!fabricCanvas || !templateImage || excelData.length === 0) {
      alert("Please upload a template and Excel data first."); return;
    }
    setIsExporting(true);
    try {
      const zip = new JSZip();
      const objects = fabricCanvas.getObjects();
      const varRegexMap = new Map(variables.map((v) => [v, new RegExp(`{{${v}}}`, "g")]));
      const fill = (tpl: string, row: Record<string, unknown>) => {
        let t = tpl;
        varRegexMap.forEach((re, v) => { re.lastIndex = 0; t = t.replace(re, row[v] !== undefined ? String(row[v]) : ""); });
        return t;
      };

      // ── Snapshot the current state of every text object before export ──
      const snapshots = objects
        .filter((obj) => obj.type === "i-text" || obj.type === "text" || obj.type === "IText")
        .map((obj) => ({
          obj,
          text: (obj as any).text,
          originalTemplate: (obj as any).originalTemplate,
          fontFamily: (obj as any).fontFamily,
          fontSize: (obj as any).fontSize,
          fill: (obj as any).fill,
          fontWeight: (obj as any).fontWeight,
          fontStyle: (obj as any).fontStyle,
          underline: (obj as any).underline,
          textAlign: (obj as any).textAlign,
          left: (obj as any).left,
          top: (obj as any).top,
          originX: (obj as any).originX,
          scaleX: (obj as any).scaleX,
          scaleY: (obj as any).scaleY,
        }));

      for (let i = 0; i < excelData.length; i++) {
        const row = excelData[i] as Record<string, unknown>;
        snapshots.forEach(({ obj, originalTemplate }) => {
          if (!obj.originalTemplate) (obj as any).originalTemplate = originalTemplate;
          obj.set("text", fill((obj as any).originalTemplate ?? "", row));
          // Recalculate text dimensions so long names render fully
          if (typeof (obj as any).initDimensions === "function") {
            (obj as any).initDimensions();
          }
          (obj as any).setCoords?.();
        });

        // Pre-load all fonts used on this frame before capturing
        const fontFamilies = Array.from(new Set(
          snapshots.map(({ obj }) => (obj as any).fontFamily).filter(Boolean)
        )) as string[];
        await Promise.all(
          fontFamilies.map((f) =>
            document.fonts.load(`40px '${f}'`).catch(() => null)
          )
        );

        fabricCanvas.renderAll();
        const dataURL = fabricCanvas.toDataURL({ format: "png", quality: 1, multiplier: 2 });
        const b64 = dataURL.replace(/^data:image\/png;base64,/, "");
        zip.file(`${(row["Name"] as string) || (row["name"] as string) || `Certificate_${i + 1}`}.png`, b64, { base64: true });
      }

      // ── Restore every text object exactly as it was before export ──
      snapshots.forEach(({ obj, text, originalTemplate, fontFamily, fontSize, fill: savedFill, fontWeight, fontStyle, underline, textAlign, left, top, originX, scaleX, scaleY }) => {
        obj.set("text", text);
        (obj as any).originalTemplate = originalTemplate;
        obj.set("fontFamily", fontFamily);
        obj.set("fontSize", fontSize);
        obj.set("fill", savedFill);
        obj.set("fontWeight", fontWeight);
        obj.set("fontStyle", fontStyle);
        obj.set("underline", underline);
        obj.set("textAlign", textAlign);
        obj.set("left", left);
        obj.set("top", top);
        obj.set("originX", originX);
        obj.set("scaleX", scaleX);
        obj.set("scaleY", scaleY);
      });
      fabricCanvas.renderAll();
      saveAs(await zip.generateAsync({ type: "blob" }), "CertiGen_Export.zip");
    } catch (e) { console.error(e); alert("An error occurred during export."); }
    finally { setIsExporting(false); }
  };

  return (
    <header className="h-[62px] border-b border-border bg-card/80 backdrop-blur-sm text-card-foreground flex items-center justify-between px-5 shrink-0 relative z-10">

      {/* Left — Logo + History */}
      <div className="flex items-center gap-5">
        {/* Logo */}
        <div className="relative h-14 w-48 shrink-0">
          <Image src="/logo.png" fill alt="CertiGen" priority className="object-contain object-left" />
        </div>

        {/* Divider */}
        <div className="h-6 w-px bg-border" />

        {/* Undo / Redo pill */}
        <div className="flex items-center gap-1 bg-muted/60 border border-border rounded-xl px-1.5 py-1.5">
          {/* Undo */}
          <button
            onClick={undo}
            disabled={!canUndo}
            title={`Undo${history.length > 0 ? ` (${history.length} step${history.length !== 1 ? "s" : ""})` : ""} — Ctrl+Z`}
            className="group relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg
              text-sm font-medium transition-all duration-150
              text-muted-foreground hover:text-foreground hover:bg-background/90
              disabled:opacity-25 disabled:cursor-not-allowed"
          >
            <Undo size={15} className="shrink-0 transition-transform duration-150 group-hover:-rotate-12 group-disabled:rotate-0" />
            <span className="text-xs hidden sm:inline">Undo</span>
            {history.length > 0 && (
              <span className="absolute -top-1.5 -right-1 min-w-[16px] h-4 flex items-center justify-center
                rounded-full bg-primary text-[9px] font-bold text-primary-foreground px-1 leading-none
                animate-pulse-once pointer-events-none">
                {history.length > 99 ? "99+" : history.length}
              </span>
            )}
          </button>

          {/* Divider */}
          <div className="h-5 w-px bg-border/60" />

          {/* Redo */}
          <button
            onClick={redo}
            disabled={!canRedo}
            title={`Redo${redoStack.length > 0 ? ` (${redoStack.length} step${redoStack.length !== 1 ? "s" : ""})` : ""} — Ctrl+Y`}
            className="group flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg
              text-sm font-medium transition-all duration-150
              text-muted-foreground hover:text-foreground hover:bg-background/90
              disabled:opacity-25 disabled:cursor-not-allowed"
          >
            <Redo size={15} className="shrink-0 transition-transform duration-150 group-hover:rotate-12 group-disabled:rotate-0" />
            <span className="text-xs hidden sm:inline">Redo</span>
          </button>
        </div>
      </div>



      {/* Right — Theme + Export */}
      <div className="flex items-center gap-3">
        <button
          onClick={toggleTheme}
          title="Toggle theme"
          className="p-2 rounded-lg border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground transition-all"
        >
          {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
        </button>

        <button
          onClick={handleExport}
          disabled={isExporting || excelData.length === 0}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white
            gradient-primary shadow-md shadow-violet-500/25
            hover:shadow-violet-500/40 hover:opacity-95
            active:scale-95 transition-all duration-150
            disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
        >
          {isExporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
          {isExporting ? "Generating…" : "Export All (ZIP)"}
        </button>
      </div>
    </header>
  );
}
