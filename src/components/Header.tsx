"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Download, Undo, Redo, Loader2, Moon, Sun, FileImage, FileText, CloudCheck, AlertCircle, RotateCcw } from "lucide-react";
import Image from "next/image";
import { useEditor, getObjectKey } from "@/contexts/EditorContext";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import jsPDF from "jspdf";

import { loadFontForCanvas } from "@/lib/fonts";
import { fillTemplateVars } from "@/lib/template";

export default function Header() {
  const {
    fabricCanvas, excelData, templateImage,
    undo, redo, canUndo, canRedo, history, redoStack,
    activeObject, deleteActiveObject, duplicateActiveObject, saveHistory, rowStyles, rowTexts,
    previewRowIndex, totalParticipants, getParticipantName,
    autoSaveStatus, lastSavedAt, resetProject,
  } = useEditor();

  const [confirmReset, setConfirmReset] = useState(false);
  const nudgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Global keyboard shortcuts ────────────────────────────────────────────
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target as HTMLElement).isContentEditable) return;

      if (fabricCanvas) {
        const active = (fabricCanvas as any).getActiveObject();
        if (active && (active as any).isEditing) {
          return;
        }
      }

      const mod = e.ctrlKey || e.metaKey;

      if (mod && !e.shiftKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (canUndo) undo();
      } else if (
        (mod && e.key.toLowerCase() === "y") ||
        (mod && e.shiftKey && e.key.toLowerCase() === "z")
      ) {
        e.preventDefault();
        if (canRedo) redo();
      } else if (mod && e.key.toLowerCase() === "d") {
        if (activeObject) {
          e.preventDefault();
          duplicateActiveObject();
        }
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (activeObject) {
          e.preventDefault();
          deleteActiveObject();
        }
      } else if (
        activeObject &&
        fabricCanvas &&
        (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowRight")
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;

        activeObject.set({
          left: (activeObject.left ?? 0) + dx,
          top: (activeObject.top ?? 0) + dy,
        });
        activeObject.setCoords();
        fabricCanvas.requestRenderAll();

        if (nudgeTimerRef.current) clearTimeout(nudgeTimerRef.current);
        nudgeTimerRef.current = setTimeout(() => {
          saveHistory();
        }, 250);
      }
    },
    [undo, redo, canUndo, canRedo, fabricCanvas, activeObject, deleteActiveObject, duplicateActiveObject, saveHistory]
  );

  useEffect(() => {
    return () => {
      if (nudgeTimerRef.current) clearTimeout(nudgeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  const [isExporting, setIsExporting] = useState(false);
  const [theme, setTheme] = useState("light");
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number } | null>(null);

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

  // ── High-Resolution Offscreen Certificate Renderer ────────────────────────
  const renderCertificateToCanvas = async (index: number) => {
    if (!fabricCanvas || !templateImage) {
      throw new Error("Canvas or template image not ready");
    }

    const objects = fabricCanvas.getObjects();
    const textObjs = objects.filter(
      (obj) => obj.type === "i-text" || obj.type === "text" || obj.type === "IText"
    );

    // Pre-sync originX with textAlign for all text objects
    textObjs.forEach((obj) => {
      const align = (obj.textAlign as "left" | "center" | "right") || "left";
      if (obj.originX !== align) {
        const center = obj.getCenterPoint();
        obj.set({ originX: align });
        obj.setPositionByOrigin(center, "center", "center");
        obj.setCoords();
      }
    });

    // Preload required web fonts for template and any row overrides
    for (const obj of textObjs) {
      const family = (obj.fontFamily as string) || "Arial";
      const weight = (obj.fontWeight as string) || "normal";
      const style = (obj.fontStyle as string) || "normal";
      await loadFontForCanvas(family, weight, style);
    }

    // Preload fonts from row overrides for this index
    const rStyle = rowStyles[index];
    if (rStyle) {
      for (const objKey in rStyle) {
        const override = rStyle[objKey];
        if (override.fontFamily) {
          await loadFontForCanvas(
            override.fontFamily as string,
            (override.fontWeight as string) || "normal",
            (override.fontStyle as string) || "normal"
          );
        }
      }
    }

    if (typeof window !== "undefined" && document.fonts) {
      await document.fonts.ready;
    }

    // Load background template image
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.src = templateImage;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = (err) => reject(err);
    });
    if ("decode" in img) {
      try { await img.decode(); } catch { }
    }

    const naturalWidth = img.naturalWidth || img.width || 800;
    const naturalHeight = img.naturalHeight || img.height || 600;
    const canvasWidth = fabricCanvas.width || 800;
    const scale = naturalWidth / canvasWidth;

    const offscreen = document.createElement("canvas");
    offscreen.width = naturalWidth;
    offscreen.height = naturalHeight;
    const ctx = offscreen.getContext("2d");
    if (!ctx) throw new Error("Could not initialize 2D rendering context");

    // 1. Draw template background image
    ctx.clearRect(0, 0, naturalWidth, naturalHeight);
    ctx.drawImage(img, 0, 0, naturalWidth, naturalHeight);

    // 2. Render each text layer
    const row = excelData[index] || {};
    for (const obj of textObjs) {
      const objKey = getObjectKey(obj);
      let textToRender = rowTexts[index]?.[objKey];
      if (textToRender === undefined) {
        if (!obj.originalTemplate) obj.originalTemplate = obj.text;
        if (row && /{{(.*?)}}/.test(obj.originalTemplate ?? "")) {
          textToRender = fillTemplateVars(obj.originalTemplate ?? "", row);
        } else if (rowTexts[0]?.[objKey] !== undefined) {
          textToRender = rowTexts[0][objKey];
        } else {
          textToRender = obj.text || obj.originalTemplate || "";
        }
      }
      if (!textToRender) continue;

      const overrides = rowStyles[index]?.[objKey] || {};

      const rawLeft = obj.left ?? 0;
      const rawTop = obj.top ?? 0;
      const objWidth = (obj.width ?? 0) * (obj.scaleX ?? 1);
      const objHeight = (obj.height ?? 0) * (obj.scaleY ?? 1);

      const originX = obj.originX || "left";
      const originY = obj.originY || "top";
      const align = ((overrides.textAlign as CanvasTextAlign) || (obj.textAlign as CanvasTextAlign)) || "left";

      let centerCanvasX = rawLeft;
      if (originX === "left") {
        centerCanvasX = rawLeft + objWidth / 2;
      } else if (originX === "right") {
        centerCanvasX = rawLeft - objWidth / 2;
      }

      let centerCanvasY = rawTop;
      if (originY === "top") {
        centerCanvasY = rawTop + objHeight / 2;
      } else if (originY === "bottom") {
        centerCanvasY = rawTop - objHeight / 2;
      }

      const centerX = centerCanvasX * scale;
      const centerY = centerCanvasY * scale;

      const baseFontSize = (overrides.fontSize as number) || (obj.fontSize as number) || 40;
      const fontSize = baseFontSize * scale;
      const fontFamily = (overrides.fontFamily as string) || (obj.fontFamily as string) || "Arial";
      const fontWeight = (overrides.fontWeight as string) || (obj.fontWeight as string) || "normal";
      const fontStyle = (overrides.fontStyle as string) || (obj.fontStyle as string) || "normal";
      const fillColor = (overrides.fill as string) || (obj.fill as string) || "#000000";

      let drawX = centerX;
      if (align === "left") {
        drawX = centerX - (objWidth * scale) / 2;
      } else if (align === "right") {
        drawX = centerX + (objWidth * scale) / 2;
      }

      ctx.save();
      ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px "${fontFamily}", sans-serif`;
      ctx.fillStyle = fillColor;
      ctx.textAlign = align;
      ctx.textBaseline = "middle";

      const lines = textToRender.split("\n");
      const lineHeight = fontSize * 1.2;

      lines.forEach((line, lineIdx) => {
        const lineY = centerY - ((lines.length - 1) * lineHeight) / 2 + lineIdx * lineHeight;
        ctx.fillText(line, drawX, lineY);
      });
      ctx.restore();
    }

    const rawName = getParticipantName(index);
    const cleanFileName = `Certificate_${rawName.replace(/[/\\?%*:|"<>]/g, "_").replace(/\s+/g, "_")}`;

    return {
      canvas: offscreen,
      width: naturalWidth,
      height: naturalHeight,
      fileName: cleanFileName,
    };
  };

  // ── Single Certificate Download (1 Click) ─────────────────────────────────
  const handleDownloadSingle = async (format: "png" | "pdf") => {
    if (!fabricCanvas || !templateImage) {
      alert("Please upload a certificate template image first.");
      return;
    }
    setIsExporting(true);
    try {
      const { canvas, width, height, fileName } = await renderCertificateToCanvas(previewRowIndex);

      if (format === "png") {
        canvas.toBlob((blob) => {
          if (blob) {
            saveAs(blob, `${fileName}.png`);
          }
          setIsExporting(false);
        }, "image/png");
      } else {
        const imgData = canvas.toDataURL("image/jpeg", 0.95);
        const orientation = width >= height ? "landscape" : "portrait";
        const pdf = new jsPDF({
          orientation,
          unit: "px",
          format: [width, height],
        });
        pdf.addImage(imgData, "JPEG", 0, 0, width, height);
        pdf.save(`${fileName}.pdf`);
        setIsExporting(false);
      }
    } catch (e) {
      console.error("Single certificate download error:", e);
      alert("An error occurred while saving the certificate. Please check console.");
      setIsExporting(false);
    }
  };

  // ── Export All Certificates (ZIP) ─────────────────────────────────────────
  const handleExportAll = async () => {
    if (!fabricCanvas || !templateImage) {
      alert("Please upload a template first.");
      return;
    }
    setIsExporting(true);
    setExportProgress({ current: 0, total: totalParticipants });

    try {
      const zip = new JSZip();

      for (let i = 0; i < totalParticipants; i++) {
        const { canvas, width, height, fileName } = await renderCertificateToCanvas(i);

        // Save PDF to zip
        const imgData = canvas.toDataURL("image/jpeg", 0.95);
        const orientation = width >= height ? "landscape" : "portrait";
        const pdf = new jsPDF({
          orientation,
          unit: "px",
          format: [width, height],
        });
        pdf.addImage(imgData, "JPEG", 0, 0, width, height);
        zip.file(`${fileName}.pdf`, pdf.output("arraybuffer"));

        // Save PNG to zip
        const pngDataUrl = canvas.toDataURL("image/png");
        const base64Data = pngDataUrl.replace(/^data:image\/png;base64,/, "");
        zip.file(`${fileName}.png`, base64Data, { base64: true });

        setExportProgress({ current: i + 1, total: totalParticipants });

        if (i % 3 === 0) {
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      const zipBlob = await zip.generateAsync({ type: "blob" });
      saveAs(zipBlob, "CertiGen_Certificates.zip");
    } catch (e) {
      console.error("Bulk export error:", e);
      alert("An error occurred during export. Please check the console for details.");
    } finally {
      setIsExporting(false);
      setExportProgress(null);
    }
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

        {/* Auto-save indicator + New/Reset */}
        {autoSaveStatus !== "idle" && (
          <div className="hidden md:flex items-center gap-2">
            <div
              title={
                lastSavedAt
                  ? `Last auto-saved at ${new Date(lastSavedAt).toLocaleTimeString()}`
                  : "Auto-saving workspace locally"
              }
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ${autoSaveStatus === "error"
                  ? "border-destructive/30 bg-destructive/10 text-destructive"
                  : autoSaveStatus === "saving"
                    ? "border-border bg-muted/40 text-muted-foreground"
                    : "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                }`}
            >
              {autoSaveStatus === "saving" ? (
                <Loader2 size={12} className="animate-spin" />
              ) : autoSaveStatus === "error" ? (
                <AlertCircle size={12} />
              ) : (
                <CloudCheck size={12} />
              )}
              <span>
                {autoSaveStatus === "saving"
                  ? "Saving..."
                  : autoSaveStatus === "error"
                    ? "Save failed"
                    : "Auto-saved"}
              </span>
            </div>

            {templateImage && (
              confirmReset ? (
                <div className="flex items-center gap-1 bg-destructive/10 border border-destructive/30 rounded-lg px-2 py-1 animate-fade-up">
                  <span className="text-[11px] font-semibold text-destructive">Clear project?</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await resetProject();
                      setConfirmReset(false);
                    }}
                    className="px-1.5 py-0.5 rounded bg-destructive text-destructive-foreground text-[10px] font-bold hover:opacity-90"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-1.5 py-0.5 rounded bg-background text-muted-foreground text-[10px] font-medium hover:text-foreground"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  title="Clear auto-saved workspace and start a new project"
                  className="flex items-center gap-1 px-2 py-1 rounded-lg border border-border bg-background/60 hover:bg-muted text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                  <RotateCcw size={11} />
                  <span>New</span>
                </button>
              )
            )}
          </div>
        )}
      </div>



      {/* Right — Theme + Save Single Pic + Export All */}
      <div className="flex items-center gap-2.5">
        <button
          onClick={toggleTheme}
          title="Toggle theme"
          className="p-2 rounded-xl border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground transition-all"
        >
          {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
        </button>

        {/* 1-Click Save Current Certificate as Image (PNG) */}
        <button
          onClick={() => handleDownloadSingle("png")}
          disabled={isExporting || !templateImage}
          title="Save current certificate as single high-resolution PNG image"
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold
            border border-primary/40 bg-primary/10 text-primary hover:bg-primary/20
            active:scale-95 transition-all duration-150
            disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isExporting ? <Loader2 size={14} className="animate-spin" /> : <FileImage size={15} />}
          <span>Save Image (PNG)</span>
        </button>

        {/* 1-Click Save Current Certificate as PDF */}
        <button
          onClick={() => handleDownloadSingle("pdf")}
          disabled={isExporting || !templateImage}
          title="Save current certificate as single PDF"
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold
            border border-border bg-card hover:bg-muted text-foreground
            active:scale-95 transition-all duration-150
            disabled:opacity-40 disabled:cursor-not-allowed hidden md:flex"
        >
          <FileText size={15} />
          <span>Save PDF</span>
        </button>

        {/* Export All (ZIP) */}
        <button
          onClick={handleExportAll}
          disabled={isExporting || !templateImage}
          title={`Export all ${totalParticipants} certificate${totalParticipants !== 1 ? "s" : ""} in a ZIP archive`}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white
            gradient-primary shadow-md shadow-violet-500/25
            hover:shadow-violet-500/40 hover:opacity-95
            active:scale-95 transition-all duration-150
            disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
        >
          {isExporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
          <span>{totalParticipants > 1 ? `Export All (${totalParticipants})` : "Export All (ZIP)"}</span>
        </button>
      </div>

      {/* Export Progress Modal */}
      {exportProgress && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-card border border-border rounded-2xl p-6 shadow-2xl max-w-md w-full space-y-4 text-card-foreground">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center text-white shrink-0">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
              <div>
                <h3 className="font-bold text-base">Generating Certificates</h3>
                <p className="text-xs text-muted-foreground">High-performance offscreen 2D engine</p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-muted-foreground">Progress</span>
                <span className="font-mono text-primary">
                  {exportProgress.current} / {exportProgress.total} ({Math.round((exportProgress.current / exportProgress.total) * 100)}%)
                </span>
              </div>
              <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full gradient-primary rounded-full transition-all duration-150"
                  style={{ width: `${(exportProgress.current / exportProgress.total) * 100}%` }}
                />
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground text-center">
              Compiling high-res 300 DPI PNGs into ZIP archive...
            </p>
          </div>
        </div>
      )}
    </header>
  );
}
