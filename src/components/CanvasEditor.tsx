"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useEditor, getObjectKey, type PendingRestoreState } from "@/contexts/EditorContext";
import { type FabricObject } from "@/contexts/EditorContext";
import { Trash2, AlignLeft, AlignCenter, AlignRight, Award, ChevronLeft, ChevronRight, UserPlus, Loader2, ZoomIn, ZoomOut, Maximize2, Hand, Copy, HelpCircle } from "lucide-react";
import { loadFontForCanvas } from "@/lib/fonts";
import { fillTemplateVars } from "@/lib/template";
import { rescaleSerializedObjects } from "@/lib/projectStorage";
import FontSelect from "@/components/FontSelect";

function isTextObject(obj: FabricObject): boolean {
  return obj.type === "i-text" || obj.type === "text" || obj.type === "IText";
}

export default function CanvasEditor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    templateImage, setFabricCanvas, fabricCanvas,
    setActiveObject, excelData, previewRowIndex, setPreviewRowIndex,
    variables, saveHistory, deleteActiveObject, updateCurrentRowField,
    editScope, rowStyles, updateRowStyleOverride,
    rowTexts, updateRowText, addNextParticipant, deleteParticipant,
    totalParticipants, getParticipantName,
    pendingRestore, clearPendingRestore, notifyCanvasChanged, isRestoring,
    duplicateActiveObject,
  } = useEditor();

  const [contextMenu, setContextMenu] = useState<{
    x: number; y: number; visible: boolean; target: FabricObject;
  } | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [isPanMode, setIsPanMode] = useState(false);
  const [isSpacePanning, setIsSpacePanning] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);

  const loadedImageUrlRef = useRef<string | null>(null);
  const bgNaturalSizeRef = useRef<{ width: number; height: number } | null>(null);
  const fabricLibRef = useRef<any>(null);
  const snapGuidesRef = useRef<{ x: number[]; y: number[] }>({ x: [], y: [] });
  const isPanModeRef = useRef(isPanMode);
  useEffect(() => { isPanModeRef.current = isPanMode; }, [isPanMode]);
  const isSpacePanningRef = useRef(isSpacePanning);
  useEffect(() => { isSpacePanningRef.current = isSpacePanning; }, [isSpacePanning]);
  const panDragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const saveHistoryRef = useRef(saveHistory);
  useEffect(() => { saveHistoryRef.current = saveHistory; }, [saveHistory]);

  const updateCurrentRowFieldRef = useRef(updateCurrentRowField);
  useEffect(() => { updateCurrentRowFieldRef.current = updateCurrentRowField; }, [updateCurrentRowField]);

  const updateRowTextRef = useRef(updateRowText);
  useEffect(() => { updateRowTextRef.current = updateRowText; }, [updateRowText]);

  const previewRowIndexRef = useRef(previewRowIndex);
  useEffect(() => { previewRowIndexRef.current = previewRowIndex; }, [previewRowIndex]);

  const variablesRef = useRef(variables);
  useEffect(() => { variablesRef.current = variables; }, [variables]);

  const pendingRestoreRef = useRef(pendingRestore);
  useEffect(() => { pendingRestoreRef.current = pendingRestore; }, [pendingRestore]);

  const excelDataRef = useRef(excelData);
  useEffect(() => { excelDataRef.current = excelData; }, [excelData]);

  const rowStylesRef = useRef(rowStyles);
  useEffect(() => { rowStylesRef.current = rowStyles; }, [rowStyles]);

  const rowTextsRef = useRef(rowTexts);
  useEffect(() => { rowTextsRef.current = rowTexts; }, [rowTexts]);

  const notifyCanvasChangedRef = useRef(notifyCanvasChanged);
  useEffect(() => { notifyCanvasChangedRef.current = notifyCanvasChanged; }, [notifyCanvasChanged]);

  const restoreObjectsToCanvas = useCallback(async (restoreData: PendingRestoreState) => {
    if (!fabricCanvas) return;

    const fabricModule: any = await import("fabric");
    const fabric = fabricModule.fabric || fabricModule;

    // Clear current foreground objects before restoring
    fabricCanvas.discardActiveObject();
    fabricCanvas.getObjects().slice().forEach((obj) => fabricCanvas.remove(obj));

    const targetDims = {
      width: fabricCanvas.width || 800,
      height: fabricCanvas.height || 600,
    };
    const scaledObjects = rescaleSerializedObjects(
      restoreData.objects,
      restoreData.canvasDimensions,
      targetDims
    );

    const rowIdx = previewRowIndexRef.current;
    const row = excelDataRef.current.length > 0
      ? (excelDataRef.current[rowIdx] as Record<string, unknown>)
      : null;

    for (const item of scaledObjects) {
      const overrides = rowStylesRef.current[rowIdx]?.[item.id] || {};
      const effectiveFamily = (overrides.fontFamily as string) || item.fontFamily || "Arial";
      const effectiveSize = (overrides.fontSize as number) || item.fontSize || 40;
      const effectiveFill = (overrides.fill as string) || item.fill || "#000000";
      const effectiveWeight = (overrides.fontWeight as string | number) || item.fontWeight || "normal";
      const effectiveStyle = (overrides.fontStyle as string) || item.fontStyle || "normal";
      const effectiveUnderline = overrides.underline !== undefined ? Boolean(overrides.underline) : Boolean(item.underline);
      const effectiveAlign = (overrides.textAlign as string) || item.textAlign || "left";

      let displayText = rowTextsRef.current[rowIdx]?.[item.id];
      if (displayText === undefined) {
        if (item.originalTemplate && /{{(.*?)}}/.test(item.originalTemplate)) {
          displayText = row ? fillTemplateVars(item.originalTemplate, row) : item.originalTemplate;
        } else if (rowTextsRef.current[0]?.[item.id] !== undefined) {
          displayText = rowTextsRef.current[0][item.id];
        } else {
          displayText = item.text || item.originalTemplate || "";
        }
      }

      await loadFontForCanvas(effectiveFamily, effectiveWeight, effectiveStyle);

      const obj = new fabric.IText(displayText, {
        left: item.left,
        top: item.top,
        fontFamily: effectiveFamily,
        fontSize: effectiveSize,
        fill: effectiveFill,
        fontWeight: effectiveWeight,
        fontStyle: effectiveStyle,
        underline: effectiveUnderline,
        textAlign: effectiveAlign,
        originX: item.originX || "left",
        originY: item.originY || "top",
        scaleX: item.scaleX ?? 1,
        scaleY: item.scaleY ?? 1,
        angle: item.angle ?? 0,
      });

      obj.id = item.id;
      obj.originalTemplate = item.originalTemplate;
      obj.baseStyle = item.baseStyle || {
        fontFamily: item.fontFamily || "Arial",
        fontSize: item.fontSize || 40,
        fill: item.fill || "#000000",
        fontWeight: item.fontWeight || "normal",
        fontStyle: item.fontStyle || "normal",
        underline: Boolean(item.underline),
        textAlign: item.textAlign || "left",
      };

      fabricCanvas.add(obj);
      obj.setCoords();
    }

    clearPendingRestore();
    fabricCanvas.requestRenderAll();
    notifyCanvasChangedRef.current();
  }, [fabricCanvas, clearPendingRestore]);

  // ── Canvas init ───────────────────────────────────────────
  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;
    let canvas: any;
    let isDisposed = false;

    import("fabric").then((fabricModule: any) => {
      if (isDisposed) return;
      const fabric = fabricModule.fabric || fabricModule;
      fabricLibRef.current = fabric;
      canvas = new fabric.Canvas(canvasRef.current, {
        width: containerRef.current?.clientWidth || 800,
        height: containerRef.current?.clientHeight || 600,
        preserveObjectStacking: true, fireRightClick: true, stopContextMenu: true,
      });
      setFabricCanvas(canvas);

      canvas.on("selection:created",  (e: any) => setActiveObject(e.selected?.[0] ?? null));
      canvas.on("selection:updated",  (e: any) => setActiveObject(e.selected?.[0] ?? null));
      canvas.on("selection:cleared",  ()        => { setActiveObject(null); setContextMenu(null); });
      canvas.on("object:added",      ()        => { if (!pendingRestoreRef.current) notifyCanvasChangedRef.current(); });
      canvas.on("object:removed",    ()        => { if (!pendingRestoreRef.current) notifyCanvasChangedRef.current(); });

      canvas.on("object:moving", (e: any) => {
        const target = e.target;
        if (!target) return;
        const zoom = canvas.getZoom?.() || 1;
        const threshold = 6 / zoom;
        const canvasWidth = canvas.width || 800;
        const canvasHeight = canvas.height || 600;
        const center = target.getCenterPoint();

        const xTargets: number[] = [canvasWidth / 2];
        const yTargets: number[] = [canvasHeight / 2];

        canvas.getObjects().forEach((other: any) => {
          if (other === target || !isTextObject(other)) return;
          const otherCenter = other.getCenterPoint();
          xTargets.push(otherCenter.x);
          yTargets.push(otherCenter.y);
        });

        let snapX: number | null = null;
        let bestDx = threshold + 1;
        for (const tx of xTargets) {
          const dx = Math.abs(center.x - tx);
          if (dx < bestDx) {
            bestDx = dx;
            snapX = tx;
          }
        }

        let snapY: number | null = null;
        let bestDy = threshold + 1;
        for (const ty of yTargets) {
          const dy = Math.abs(center.y - ty);
          if (dy < bestDy) {
            bestDy = dy;
            snapY = ty;
          }
        }

        if (snapX !== null || snapY !== null) {
          const finalX = snapX !== null ? snapX : center.x;
          const finalY = snapY !== null ? snapY : center.y;
          target.setPositionByOrigin(new fabric.Point(finalX, finalY), "center", "center");
          target.setCoords();
        }

        snapGuidesRef.current = {
          x: snapX !== null ? [snapX] : [],
          y: snapY !== null ? [snapY] : [],
        };
      });

      canvas.on("after:render", () => {
        const { x, y } = snapGuidesRef.current;
        if (x.length === 0 && y.length === 0) return;
        const ctx = canvas.getContext();
        if (!ctx) return;

        const vpt = canvas.viewportTransform || [1, 0, 0, 1, 0, 0];
        const z = vpt[0] || 1;
        const w = canvas.width || 800;
        const h = canvas.height || 600;

        ctx.save();
        ctx.transform(vpt[0], vpt[1], vpt[2], vpt[3], vpt[4], vpt[5]);
        ctx.strokeStyle = "#8b5cf6";
        ctx.lineWidth = 1.25 / z;
        ctx.setLineDash([5 / z, 4 / z]);

        x.forEach((gx) => {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, h);
          ctx.stroke();
        });
        y.forEach((gy) => {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(w, gy);
          ctx.stroke();
        });

        ctx.restore();
      });

      canvas.on("object:modified", () => {
        snapGuidesRef.current = { x: [], y: [] };
        saveHistoryRef.current();
        canvas.renderAll();
      });

      canvas.on("mouse:wheel", (opt: any) => {
        const evt = opt.e as WheelEvent;
        if (!evt.ctrlKey && !evt.metaKey) return;
        evt.preventDefault();
        evt.stopPropagation();

        let nextZoom = (canvas.getZoom?.() || 1) * (0.999 ** evt.deltaY);
        nextZoom = Math.min(3, Math.max(0.5, nextZoom));
        canvas.zoomToPoint(new fabric.Point(evt.offsetX, evt.offsetY), nextZoom);
        setZoomLevel(nextZoom);
      });
      
      canvas.on("text:editing:entered", (e: any) => {
        const target = e.target;
        if (target && isTextObject(target)) {
          const t = (target.text || "").trim();
          if (
            t === "Double-click to edit" ||
            t === "Double tap to edit" ||
            t === "Your Text Here" ||
            t === "Add text"
          ) {
            target.selectAll?.();
            canvas.requestRenderAll();
          }
        }
      });

      canvas.on("text:changed", (e: any) => {
        const target = e.target;
        if (target && isTextObject(target)) {
          const updatedText = target.text || "";
          const objKey = getObjectKey(target);
          updateRowTextRef.current(previewRowIndexRef.current, objKey, updatedText);

          const tpl = target.originalTemplate || "";
          const match = tpl.match(/{{(.*?)}}/);
          if (match && match[1]) {
            // Variable field: update the data record, do NOT touch originalTemplate
            updateCurrentRowFieldRef.current(match[1].trim(), updatedText);
          } else if (previewRowIndexRef.current === 0) {
            // Plain text on base participant: keep originalTemplate in sync
            target.originalTemplate = updatedText;
          }
          setActiveObject(target);
        }
      });

      canvas.on("text:editing:exited", (e: any) => {
        const target = e.target;
        if (target && isTextObject(target)) {
          const updatedText = target.text || "";
          const objKey = getObjectKey(target);
          updateRowTextRef.current(previewRowIndexRef.current, objKey, updatedText);

          const tpl = target.originalTemplate || "";
          const match = tpl.match(/{{(.*?)}}/);
          if (!match && previewRowIndexRef.current === 0) {
            target.originalTemplate = updatedText;
          }
          saveHistoryRef.current();
        }
      });

      canvas.on("mouse:down", (e: any) => {
        const evt = e.e as MouseEvent;
        if (evt.button === 1 || isPanModeRef.current || isSpacePanningRef.current) {
          evt.preventDefault();
          panDragRef.current = { active: true, lastX: evt.clientX, lastY: evt.clientY };
          canvas.selection = false;
          canvas.defaultCursor = "grabbing";
          setContextMenu(null);
          return;
        }

        if (evt.button === 2 || e.button === 3) {
          evt.preventDefault();
          if (e.target && isTextObject(e.target)) {
            canvas.setActiveObject(e.target);
            setActiveObject(e.target);
            const clampedX = Math.max(12, Math.min(evt.clientX, window.innerWidth - 236));
            const clampedY = Math.max(12, Math.min(evt.clientY, window.innerHeight - 290));
            setContextMenu({ x: clampedX, y: clampedY, visible: true, target: e.target });
          } else { setContextMenu(null); }
        } else { setContextMenu(null); }
      });

      canvas.on("mouse:move", (e: any) => {
        if (!panDragRef.current.active) return;
        const evt = e.e as MouseEvent;
        const vpt = [...(canvas.viewportTransform || [1, 0, 0, 1, 0, 0])];
        vpt[4] += evt.clientX - panDragRef.current.lastX;
        vpt[5] += evt.clientY - panDragRef.current.lastY;
        canvas.setViewportTransform(vpt);
        panDragRef.current.lastX = evt.clientX;
        panDragRef.current.lastY = evt.clientY;
      });

      canvas.on("mouse:up", () => {
        if (panDragRef.current.active) {
          panDragRef.current.active = false;
          canvas.selection = !isPanModeRef.current && !isSpacePanningRef.current;
          canvas.defaultCursor = isPanModeRef.current || isSpacePanningRef.current ? "grab" : "default";
        }
        if (snapGuidesRef.current.x.length > 0 || snapGuidesRef.current.y.length > 0) {
          snapGuidesRef.current = { x: [], y: [] };
          canvas.requestRenderAll();
        }
      });
    });
    return () => { isDisposed = true; canvas?.dispose(); };
  }, [setFabricCanvas, setActiveObject]);

  // ── Background image & pending restore ────────────────────
  useEffect(() => {
    if (!fabricCanvas || !templateImage || !containerRef.current) {
      if (!templateImage) {
        loadedImageUrlRef.current = null;
        bgNaturalSizeRef.current = null;
      }
      return;
    }

    let cancelled = false;
    import("fabric").then((fabricModule: any) => {
      const fabric = fabricModule.fabric || fabricModule;
      fabric.Image.fromURL(templateImage).then((img: any) => {
        if (cancelled || !containerRef.current || !fabricCanvas) return;
        const natW = img.width || 1;
        const natH = img.height || 1;
        bgNaturalSizeRef.current = { width: natW, height: natH };

        const scale = Math.min(
          (containerRef.current.clientWidth  - 48) / natW,
          (containerRef.current.clientHeight - 48) / natH
        );
        fabricCanvas.setDimensions({ width: natW * scale, height: natH * scale });
        fabricCanvas.setViewportTransform?.([1, 0, 0, 1, 0, 0]);
        setZoomLevel(1);
        img.set({ scaleX: scale, scaleY: scale, originX: "left", originY: "top" });
        fabricCanvas.backgroundImage = img;
        loadedImageUrlRef.current = templateImage;
        fabricCanvas.renderAll();

        if (pendingRestoreRef.current) {
          restoreObjectsToCanvas(pendingRestoreRef.current);
        }
      });
    });

    return () => { cancelled = true; };
  }, [templateImage, fabricCanvas, restoreObjectsToCanvas]);

  // ── Responsive container resize ───────────────────────────
  useEffect(() => {
    if (!containerRef.current || !fabricCanvas) return;
    const container = containerRef.current;

    const observer = new ResizeObserver(() => {
      const nat = bgNaturalSizeRef.current;
      const bg = fabricCanvas.backgroundImage;
      if (!nat || !bg || !templateImage) return;

      const scale = Math.min(
        (container.clientWidth - 48) / nat.width,
        (container.clientHeight - 48) / nat.height
      );
      if (scale <= 0) return;

      const newW = nat.width * scale;
      const newH = nat.height * scale;
      const oldW = fabricCanvas.width || newW;
      const oldH = fabricCanvas.height || newH;

      if (Math.abs(newW - oldW) < 2 && Math.abs(newH - oldH) < 2) return;

      const rx = newW / oldW;
      const ry = newH / oldH;

      bg.set({ scaleX: scale, scaleY: scale });
      fabricCanvas.setDimensions({ width: newW, height: newH });

      fabricCanvas.getObjects().forEach((obj) => {
        if (!isTextObject(obj)) return;
        const nextSize = Math.max(8, Math.round(((obj.fontSize || 40) * ry) * 100) / 100);
        obj.set({
          left: (obj.left ?? 0) * rx,
          top: (obj.top ?? 0) * ry,
          fontSize: nextSize,
        });
        if (obj.baseStyle && typeof obj.baseStyle.fontSize === "number") {
          obj.baseStyle.fontSize = Math.max(8, Math.round((obj.baseStyle.fontSize * ry) * 100) / 100);
        }
        obj.setCoords();
      });

      fabricCanvas.requestRenderAll();
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, [fabricCanvas, templateImage]);

  // ── Zoom / Pan / Escape helpers ───────────────────────────
  const applyZoom = useCallback((nextZoom: number) => {
    if (!fabricCanvas || !fabricLibRef.current) return;
    const clamped = Math.min(3, Math.max(0.5, Math.round(nextZoom * 100) / 100));
    const center = new fabricLibRef.current.Point(
      (fabricCanvas.width || 800) / 2,
      (fabricCanvas.height || 600) / 2
    );
    (fabricCanvas as any).zoomToPoint(center, clamped);
    setZoomLevel(clamped);
  }, [fabricCanvas]);

  const resetZoomAndPan = useCallback(() => {
    if (!fabricCanvas) return;
    fabricCanvas.setViewportTransform?.([1, 0, 0, 1, 0, 0]);
    setZoomLevel(1);
    setIsPanMode(false);
    fabricCanvas.requestRenderAll();
  }, [fabricCanvas]);

  useEffect(() => {
    if (!fabricCanvas) return;
    const canvasAny = fabricCanvas as any;
    const activePan = isPanMode || isSpacePanning;
    canvasAny.selection = !activePan;
    canvasAny.defaultCursor = activePan ? "grab" : "default";
    fabricCanvas.requestRenderAll();
  }, [fabricCanvas, isPanMode, isSpacePanning]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const inInput = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target as HTMLElement)?.isContentEditable;
      const activeObj = (fabricCanvas as any)?.getActiveObject?.();
      const isEditingText = Boolean(activeObj && activeObj.isEditing);

      if (e.key === "Escape") {
        setContextMenu(null);
        setShowShortcuts(false);
      }

      if (!inInput && !isEditingText && e.code === "Space" && templateImage) {
        e.preventDefault();
        setIsSpacePanning(true);
      }

      if ((e.ctrlKey || e.metaKey) && e.key === "0" && templateImage) {
        e.preventDefault();
        resetZoomAndPan();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setIsSpacePanning(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [fabricCanvas, templateImage, resetZoomAndPan]);

  // Handle preset/restore triggered while the exact same templateImage is already loaded
  useEffect(() => {
    if (!fabricCanvas || !templateImage || !pendingRestore) return;
    if (loadedImageUrlRef.current === templateImage) {
      restoreObjectsToCanvas(pendingRestore);
    }
  }, [pendingRestore, fabricCanvas, templateImage, restoreObjectsToCanvas]);

  // ── Preview row & Per-Person Styling ───────────────────────
  useEffect(() => {
    if (!fabricCanvas) return;
    const row = excelData.length > 0 ? (excelData[previewRowIndex] as Record<string, unknown>) : null;

    fabricCanvas.getObjects().forEach(async (obj) => {
      if (isTextObject(obj)) {
        if (!obj.originalTemplate) {
          const currentText = obj.text || "";
          obj.originalTemplate = currentText;
        }

        const objKey = getObjectKey(obj);
        if (!obj.baseStyle) {
          obj.baseStyle = {
            fontFamily: obj.fontFamily || "Arial",
            fontSize: obj.fontSize || 40,
            fill: obj.fill || "#000000",
            fontWeight: obj.fontWeight || "normal",
            fontStyle: obj.fontStyle || "normal",
            underline: obj.underline || false,
            textAlign: obj.textAlign || "left",
          };
        }

        const overrides = rowStyles[previewRowIndex]?.[objKey] || {};
        const effectiveFamily = (overrides.fontFamily as string) || (obj.baseStyle.fontFamily as string) || "Arial";
        const effectiveSize = (overrides.fontSize as number) || (obj.baseStyle.fontSize as number) || 40;
        const effectiveFill = (overrides.fill as string) || (obj.baseStyle.fill as string) || "#000000";
        const effectiveWeight = (overrides.fontWeight as string) || (obj.baseStyle.fontWeight as string) || "normal";
        const effectiveStyle = (overrides.fontStyle as string) || (obj.baseStyle.fontStyle as string) || "normal";
        const effectiveUnderline = overrides.underline !== undefined ? (overrides.underline as boolean) : ((obj.baseStyle.underline as boolean) || false);
        const effectiveAlign = (overrides.textAlign as "left" | "center" | "right") || (obj.baseStyle.textAlign as "left" | "center" | "right") || "left";

        obj.set({
          fontFamily: effectiveFamily,
          fontSize: effectiveSize,
          fill: effectiveFill,
          fontWeight: effectiveWeight,
          fontStyle: effectiveStyle,
          underline: effectiveUnderline,
          textAlign: effectiveAlign,
        });

        if (obj.originX !== effectiveAlign) {
          const center = obj.getCenterPoint();
          obj.set({ originX: effectiveAlign });
          obj.setPositionByOrigin(center, "center", "center");
        }

        // Determine text to display: per-participant override > template variable substitution > participant 0 fallback > default
        let textToDisplay = rowTexts[previewRowIndex]?.[objKey];
        if (textToDisplay === undefined) {
          if (obj.originalTemplate && /{{(.*?)}}/.test(obj.originalTemplate)) {
            textToDisplay = row ? fillTemplateVars(obj.originalTemplate, row) : obj.originalTemplate;
          } else if (rowTexts[0]?.[objKey] !== undefined) {
            textToDisplay = rowTexts[0][objKey];
          } else {
            textToDisplay = obj.text || obj.originalTemplate || "";
          }
        }
        obj.set("text", textToDisplay);

        await loadFontForCanvas(effectiveFamily, effectiveWeight, effectiveStyle);
        obj.setCoords();
        fabricCanvas.requestRenderAll();
      }
    });

    fabricCanvas.requestRenderAll();
  }, [previewRowIndex, excelData, rowStyles, rowTexts, fabricCanvas]);

  // ── Document fonts re-render ──────────────────────────────────
  useEffect(() => {
    if (typeof window === "undefined" || !document.fonts || !fabricCanvas) return;
    document.fonts.ready.then(() => {
      fabricCanvas.requestRenderAll();
    });
  }, [fabricCanvas]);

  const updateContextProperty = async (key: string, value: unknown) => {
    if (!contextMenu?.target || !fabricCanvas) return;

    if (!contextMenu.target.baseStyle) {
      contextMenu.target.baseStyle = {
        fontFamily: contextMenu.target.fontFamily || "Arial",
        fontSize: contextMenu.target.fontSize || 40,
        fill: contextMenu.target.fill || "#000000",
        fontWeight: contextMenu.target.fontWeight || "normal",
        fontStyle: contextMenu.target.fontStyle || "normal",
        underline: contextMenu.target.underline || false,
        textAlign: contextMenu.target.textAlign || "left",
      };
    }

    const objKey = getObjectKey(contextMenu.target);

    if (editScope === "current") {
      updateRowStyleOverride(previewRowIndex, objKey, key, value);
      contextMenu.target.set(key, value);
    } else {
      contextMenu.target.baseStyle[key] = value;
      contextMenu.target.set(key, value);
    }

    if (key === "fontFamily" || key === "fontWeight" || key === "fontStyle") {
      const family = (key === "fontFamily" ? value : contextMenu.target.fontFamily) as string;
      const weight = (key === "fontWeight" ? value : contextMenu.target.fontWeight) as string;
      const style = (key === "fontStyle" ? value : contextMenu.target.fontStyle) as string;
      await loadFontForCanvas(family, weight, style);
    }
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
    updateContextProperty("textAlign", align);
  };

  // ── Empty state steps ─────────────────────────────────────
  const steps = [
    { n: "1", label: "Upload a certificate template" },
    { n: "2", label: "Load your Excel / CSV data" },
    { n: "3", label: "Place variable fields & export" },
  ];

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-6 relative" ref={containerRef}>

      {/* Beautiful empty state */}
      {!templateImage && (
        <div className="flex flex-col items-center gap-6 animate-fade-up select-none">
          {/* Floating icon */}
          <div className="w-20 h-20 rounded-3xl gradient-primary shadow-2xl shadow-violet-500/30 flex items-center justify-center animate-float">
            {isRestoring ? (
              <Loader2 className="w-10 h-10 text-white animate-spin" />
            ) : (
              <Award className="w-10 h-10 text-white" />
            )}
          </div>

          <div className="text-center space-y-1.5">
            <h2 className="text-xl font-bold gradient-text">
              {isRestoring ? "Restoring Your Project..." : "Start Creating Certificates"}
            </h2>
            <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
              {isRestoring
                ? "Checking for your auto-saved workspace..."
                : "Upload a template image or pick a reusable preset from the left panel."}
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
      <div className={`shadow-2xl ring-1 ring-border/60 rounded-sm overflow-hidden relative ${!templateImage ? "hidden" : ""}`}>
        <canvas ref={canvasRef} />
      </div>

      {/* Floating Zoom, Pan & Shortcuts Toolbar (Top-Right) */}
      {templateImage && (
        <div className="absolute top-4 right-4 z-20 flex flex-col items-end gap-2">
          <div className="flex items-center gap-1 bg-card/95 backdrop-blur-md border border-border/80 px-2 py-1.5 rounded-xl shadow-lg shadow-black/15 text-card-foreground">
            <button
              type="button"
              onClick={() => setIsPanMode((prev) => !prev)}
              title="Pan mode (or hold Space + drag)"
              className={`p-1.5 rounded-lg transition-colors ${
                isPanMode || isSpacePanning
                  ? "gradient-primary text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <Hand size={14} />
            </button>

            <div className="h-4 w-px bg-border mx-0.5" />

            <button
              type="button"
              onClick={() => applyZoom(zoomLevel - 0.15)}
              disabled={zoomLevel <= 0.5}
              title="Zoom out (Ctrl + Scroll)"
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-30"
            >
              <ZoomOut size={14} />
            </button>

            <button
              type="button"
              onClick={resetZoomAndPan}
              title="Reset zoom & pan to Fit (Ctrl + 0)"
              className="px-2 py-1 rounded-lg text-[11px] font-mono font-semibold text-foreground hover:bg-muted transition-colors min-w-[46px] text-center"
            >
              {Math.round(zoomLevel * 100)}%
            </button>

            <button
              type="button"
              onClick={() => applyZoom(zoomLevel + 0.15)}
              disabled={zoomLevel >= 3}
              title="Zoom in (Ctrl + Scroll)"
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-30"
            >
              <ZoomIn size={14} />
            </button>

            <button
              type="button"
              onClick={resetZoomAndPan}
              title="Fit to screen (Ctrl + 0)"
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              <Maximize2 size={13} />
            </button>

            <div className="h-4 w-px bg-border mx-0.5" />

            <button
              type="button"
              onClick={() => setShowShortcuts((prev) => !prev)}
              title="Canvas keyboard shortcuts"
              className={`p-1.5 rounded-lg transition-colors ${
                showShortcuts
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <HelpCircle size={14} />
            </button>
          </div>

          {showShortcuts && (
            <div className="bg-card/95 backdrop-blur-md border border-border rounded-xl shadow-2xl p-3 w-60 text-xs space-y-1.5 animate-fade-up">
              <p className="text-[10px] font-bold uppercase tracking-wider text-primary mb-1">
                Canvas Shortcuts
              </p>
              {[
                ["Arrow Keys", "Nudge 1px"],
                ["Shift + Arrows", "Nudge 10px"],
                ["Ctrl + D", "Duplicate text"],
                ["Space + Drag", "Pan canvas"],
                ["Ctrl + Wheel", "Zoom in / out"],
                ["Ctrl + 0", "Reset view"],
                ["Ctrl + Z / Y", "Undo / Redo"],
              ].map(([key, desc]) => (
                <div key={key} className="flex items-center justify-between text-[11px]">
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-muted text-foreground border border-border">
                    {key}
                  </span>
                  <span className="text-muted-foreground">{desc}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Floating Participant Navigation Bar */}
      {templateImage && (
        <div className="absolute bottom-5 z-20 flex items-center gap-2 bg-card/95 backdrop-blur-md border border-border/80 px-3.5 py-2 rounded-2xl shadow-2xl shadow-black/25 text-card-foreground animate-fade-up">
          {/* Previous */}
          <button
            onClick={() => setPreviewRowIndex(Math.max(0, previewRowIndex - 1))}
            disabled={previewRowIndex === 0}
            title="Previous Participant"
            className="p-1.5 rounded-lg border border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-all disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronLeft size={16} />
          </button>

          {/* Participant Info */}
          <div className="flex flex-col items-center px-2 min-w-[130px] text-center select-none">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full gradient-primary inline-block" />
              <span className="text-xs font-bold text-foreground">
                Participant {previewRowIndex + 1} of {totalParticipants}
              </span>
            </div>
            <span className="text-[10px] text-muted-foreground font-medium truncate max-w-[160px]">
              {getParticipantName(previewRowIndex)}
            </span>
          </div>

          {/* Next */}
          <button
            onClick={() => setPreviewRowIndex(Math.min(totalParticipants - 1, previewRowIndex + 1))}
            disabled={previewRowIndex === totalParticipants - 1}
            title="Next Participant"
            className="p-1.5 rounded-lg border border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-all disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronRight size={16} />
          </button>

          <div className="h-5 w-px bg-border mx-1" />

          {/* Add Next Participant Button */}
          <button
            onClick={addNextParticipant}
            title="Duplicate certificate layout, fonts & background to next participant"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl gradient-primary text-white text-xs font-semibold
              shadow-md shadow-violet-500/25 hover:shadow-violet-500/40 hover:opacity-95 active:scale-95 transition-all duration-150"
          >
            <UserPlus size={14} />
            <span>+ Next Participant</span>
          </button>

          {/* Delete Participant (if > 1) */}
          {totalParticipants > 1 && (
            <button
              onClick={() => deleteParticipant(previewRowIndex)}
              title="Delete this participant page"
              className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      )}

      {/* Right-click context menu */}
      {contextMenu?.visible && (
        <div
          className="fixed z-50 bg-card border border-border rounded-xl shadow-2xl shadow-black/10 flex flex-col p-3 min-w-52 text-card-foreground space-y-3 animate-fade-up"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Font Family</label>
            <FontSelect
              value={(contextMenu.target.fontFamily as string) || "Arial"}
              onChange={(val) => updateContextProperty("fontFamily", val)}
            />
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
            onClick={async () => {
              fabricCanvas?.setActiveObject(contextMenu.target);
              setActiveObject(contextMenu.target);
              setContextMenu(null);
              await duplicateActiveObject();
            }}
            className="flex items-center gap-2 px-2 py-1.5 text-sm text-foreground hover:bg-muted rounded-lg w-full text-left transition-colors font-medium"
          >
            <Copy size={13} />
            Duplicate
          </button>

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
