"use client";

import React, { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from "react";
import { saveAs } from "file-saver";
import {
  AutoSavedProject,
  BUILT_IN_PRESETS,
  CanvasDimensions,
  SerializedCanvasObject,
  TemplatePreset,
  clearAutoSave,
  deletePreset as deleteStoredPreset,
  exportPresetToJson,
  extractTemplateVariables,
  listPresets,
  loadAutoSave,
  parseImportedPreset,
  saveAutoSave,
  savePreset as saveStoredPreset,
  serializeFabricObjects,
} from "@/lib/projectStorage";

// ─── Types ───────────────────────────────────────────────────────────────────

export type ExcelRow = Record<string, unknown>;

export type AutoSaveStatus = "idle" | "saving" | "saved" | "error";

export interface PendingRestoreState {
  canvasDimensions: CanvasDimensions | null;
  objects: SerializedCanvasObject[];
}

/** Minimal interface for the Fabric canvas surface we actually use. */
export interface FabricCanvas {
  getObjects: () => FabricObject[];
  add: (obj: FabricObject) => void;
  remove: (obj: FabricObject) => void;
  setActiveObject: (obj: FabricObject) => void;
  discardActiveObject: () => void;
  requestRenderAll: () => void;
  renderAll: () => void;
  toJSON: (props?: string[]) => object;
  loadFromJSON: (json: object) => Promise<void>;
  setDimensions: (dims: { width: number; height: number }) => void;
  width?: number;
  height?: number;
  backgroundImage: FabricObject | null;
  dispose: () => void;
  on: (event: string, handler: (e: any) => void) => void;
  toDataURL: (opts: { format: string; quality: number; multiplier: number }) => string;
  getZoom?: () => number;
  setViewportTransform?: (vpt: number[]) => void;
}

export interface FabricObject {
  id?: string;
  type?: string;
  text?: string;
  originalTemplate?: string;
  baseStyle?: Record<string, unknown>;
  fontFamily?: string;
  fontSize?: number;
  fill?: unknown;
  fontWeight?: string | number;
  fontStyle?: string;
  underline?: boolean;
  textAlign?: string;
  left?: number;
  top?: number;
  width?: number;
  height?: number;
  scaleX?: number;
  scaleY?: number;
  angle?: number;
  originX?: string;
  originY?: string;
  set: (key: string | Record<string, unknown>, value?: unknown) => void;
  setCoords: () => void;
  getCenterPoint: () => { x: number; y: number };
  setPositionByOrigin: (point: { x: number; y: number }, ...origins: string[]) => void;
  clone?: (propertiesToInclude?: string[]) => Promise<FabricObject>;
}

export function getObjectKey(obj: FabricObject): string {
  if (!obj.id) {
    obj.id = (obj.originalTemplate ? `var_${obj.originalTemplate.replace(/[^a-zA-Z0-9]/g, "_")}` : `obj_${Math.random().toString(36).slice(2, 9)}`);
  }
  return obj.id;
}

// ─── State / Context shape ────────────────────────────────────────────────────

export interface EditorState {
  templateImage: string | null;
  excelData: ExcelRow[];
  variables: string[];
  fabricCanvas: FabricCanvas | null;
  activeObject: FabricObject | null;
  previewRowIndex: number;
  editScope: "all" | "current";
  rowStyles: Record<number, Record<string, Record<string, unknown>>>;
  rowTexts: Record<number, Record<string, string>>;
  manualParticipantCount: number;
  totalParticipants: number;
  history: string[];
  redoStack: string[];
  canUndo: boolean;
  canRedo: boolean;
  autoSaveStatus: AutoSaveStatus;
  lastSavedAt: number | null;
  isRestoring: boolean;
  pendingRestore: PendingRestoreState | null;
  presets: TemplatePreset[];
}

interface EditorContextProps extends EditorState {
  setTemplateImage: (url: string | null) => void;
  setExcelData: (data: ExcelRow[], vars: string[]) => void;
  setFabricCanvas: (canvas: FabricCanvas | null) => void;
  setActiveObject: (obj: FabricObject | null) => void;
  setPreviewRowIndex: (index: number) => void;
  setEditScope: (scope: "all" | "current") => void;
  updateRowStyleOverride: (rowIndex: number, objKey: string, propKey: string, value: unknown) => void;
  clearRowOverrides: (rowIndex: number, objKey?: string) => void;
  hasRowOverrides: (rowIndex: number) => boolean;
  updateRowText: (rowIndex: number, objKey: string, text: string) => void;
  addNextParticipant: () => void;
  deleteParticipant: (index: number) => void;
  getParticipantName: (index: number) => string;
  saveHistory: () => void;
  undo: () => void;
  redo: () => void;
  deleteActiveObject: () => void;
  duplicateActiveObject: () => Promise<void>;
  updateCurrentRowField: (key: string, value: unknown) => void;
  clearPendingRestore: () => void;
  notifyCanvasChanged: () => void;
  resetProject: () => Promise<void>;
  saveCurrentAsPreset: (name: string) => Promise<TemplatePreset | null>;
  applyPreset: (preset: TemplatePreset) => void;
  removePreset: (id: string) => Promise<void>;
  importPresetFile: (file: File) => Promise<TemplatePreset>;
  exportPresetFile: (preset: TemplatePreset) => void;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const EditorContext = createContext<EditorContextProps | undefined>(undefined);

const MAX_HISTORY = 50;
const AUTOSAVE_DEBOUNCE_MS = 600;

export function EditorProvider({ children }: { children: ReactNode }) {
  const [templateImage, setTemplateImage] = useState<string | null>(null);
  const [excelData, setExcelDataState] = useState<ExcelRow[]>([]);
  const [variables, setVariables] = useState<string[]>([]);
  const [fabricCanvas, setFabricCanvas] = useState<FabricCanvas | null>(null);
  const [activeObject, setActiveObject] = useState<FabricObject | null>(null);
  const [previewRowIndex, setPreviewRowIndex] = useState(0);
  const [editScope, setEditScope] = useState<"all" | "current">("all");
  const [rowStyles, setRowStyles] = useState<Record<number, Record<string, Record<string, unknown>>>>({});
  const [rowTexts, setRowTexts] = useState<Record<number, Record<string, string>>>({});
  const [manualParticipantCount, setManualParticipantCount] = useState<number>(1);

  const totalParticipants = excelData.length > 0 ? excelData.length : Math.max(1, manualParticipantCount);

  const [history, setHistory] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [isProcessingHistory, setIsProcessingHistory] = useState(false);

  // Auto-save & Presets state
  const [autoSaveStatus, setAutoSaveStatus] = useState<AutoSaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [isRestoring, setIsRestoring] = useState<boolean>(true);
  const [pendingRestore, setPendingRestore] = useState<PendingRestoreState | null>(null);
  const [customPresets, setCustomPresets] = useState<TemplatePreset[]>([]);
  const [canvasVersion, setCanvasVersion] = useState(0);

  const hasHydratedRef = useRef(false);
  const previewRowIndexRef = useRef(previewRowIndex);
  useEffect(() => { previewRowIndexRef.current = previewRowIndex; }, [previewRowIndex]);

  const notifyCanvasChanged = useCallback(() => {
    setCanvasVersion((v) => v + 1);
  }, []);

  const clearPendingRestore = useCallback(() => {
    setPendingRestore(null);
  }, []);

  // ── Hydrate Auto-Save & Saved Presets on mount ─────────────────────────────
  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      try {
        const [saved, storedPresets] = await Promise.all([
          loadAutoSave(),
          listPresets(),
        ]);
        if (cancelled) return;

        setCustomPresets(storedPresets);

        if (saved && (saved.templateImage || saved.canvasObjects.length > 0 || saved.excelData.length > 0)) {
          setTemplateImage(saved.templateImage);
          setExcelDataState(saved.excelData || []);
          setVariables(saved.variables || []);
          setPreviewRowIndex(saved.previewRowIndex || 0);
          setManualParticipantCount(Math.max(1, saved.manualParticipantCount || 1));
          setEditScope(saved.editScope === "current" ? "current" : "all");
          setRowStyles(saved.rowStyles || {});
          setRowTexts(saved.rowTexts || {});
          setLastSavedAt(saved.updatedAt || null);
          setAutoSaveStatus("saved");

          if (saved.canvasObjects && saved.canvasObjects.length > 0) {
            setPendingRestore({
              canvasDimensions: saved.canvasDimensions,
              objects: saved.canvasObjects,
            });
          }
        }
      } catch (err) {
        console.warn("Failed to hydrate saved CertiGen workspace:", err);
      } finally {
        if (!cancelled) {
          hasHydratedRef.current = true;
          setIsRestoring(false);
        }
      }
    }

    hydrate();
    return () => { cancelled = true; };
  }, []);

  // ── Debounced Auto-Save to IndexedDB ───────────────────────────────────────
  useEffect(() => {
    if (!hasHydratedRef.current) return;
    if (pendingRestore !== null) return;

    const hasContent =
      Boolean(templateImage) ||
      excelData.length > 0 ||
      (fabricCanvas ? fabricCanvas.getObjects().length > 0 : false);

    if (!hasContent) return;

    setAutoSaveStatus("saving");
    const timer = setTimeout(async () => {
      try {
        const canvasObjects = serializeFabricObjects(fabricCanvas);
        const canvasDimensions: CanvasDimensions | null =
          fabricCanvas && fabricCanvas.width && fabricCanvas.height
            ? { width: fabricCanvas.width, height: fabricCanvas.height }
            : null;

        const snapshot: AutoSavedProject = {
          version: 1,
          updatedAt: Date.now(),
          templateImage,
          excelData,
          variables,
          previewRowIndex,
          manualParticipantCount,
          editScope,
          rowStyles,
          rowTexts,
          canvasDimensions,
          canvasObjects,
        };

        await saveAutoSave(snapshot);
        setLastSavedAt(snapshot.updatedAt);
        setAutoSaveStatus("saved");
      } catch (err) {
        console.error("Auto-save failed:", err);
        setAutoSaveStatus("error");
      }
    }, AUTOSAVE_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [
    templateImage,
    excelData,
    variables,
    previewRowIndex,
    manualParticipantCount,
    editScope,
    rowStyles,
    rowTexts,
    fabricCanvas,
    canvasVersion,
    pendingRestore,
  ]);

  const updateRowStyleOverride = useCallback((rowIndex: number, objKey: string, propKey: string, value: unknown) => {
    setRowStyles((prev) => {
      const currentRow = prev[rowIndex] || {};
      const currentObjStyle = currentRow[objKey] || {};
      return {
        ...prev,
        [rowIndex]: {
          ...currentRow,
          [objKey]: {
            ...currentObjStyle,
            [propKey]: value,
          },
        },
      };
    });
  }, []);

  const clearRowOverrides = useCallback((rowIndex: number, objKey?: string) => {
    setRowStyles((prev) => {
      if (!prev[rowIndex]) return prev;
      if (objKey) {
        const updatedRow = { ...prev[rowIndex] };
        delete updatedRow[objKey];
        return { ...prev, [rowIndex]: updatedRow };
      }
      const updated = { ...prev };
      delete updated[rowIndex];
      return updated;
    });
  }, []);

  const hasRowOverrides = useCallback((rowIndex: number) => {
    const row = rowStyles[rowIndex];
    return !!row && Object.keys(row).length > 0;
  }, [rowStyles]);

  const updateCurrentRowField = useCallback((key: string, value: unknown) => {
    setExcelDataState((prev) => {
      const idx = previewRowIndexRef.current;
      if (prev.length === 0 || idx < 0 || idx >= prev.length) return prev;
      const updated = [...prev];
      updated[idx] = { ...updated[idx], [key]: value };
      return updated;
    });
  }, []);

  // Stable reference — safe to use as useEffect dependency
  const saveHistory = useCallback(() => {
    if (!fabricCanvas || isProcessingHistory) return;
    const json = JSON.stringify(fabricCanvas.toJSON(["originalTemplate", "id", "baseStyle"]));
    setHistory((prev) => {
      const next = [...prev, json];
      return next.length > MAX_HISTORY ? next.slice(next.length - MAX_HISTORY) : next;
    });
    setRedoStack([]);
    notifyCanvasChanged();
  }, [fabricCanvas, isProcessingHistory, notifyCanvasChanged]);

  const undo = useCallback(() => {
    if (history.length === 0 || !fabricCanvas || isProcessingHistory) return;
    setIsProcessingHistory(true);

    const currentJson = JSON.stringify(fabricCanvas.toJSON(["originalTemplate", "id", "baseStyle"]));
    setRedoStack((prev) => [...prev, currentJson]);

    const previousJson = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));

    fabricCanvas.loadFromJSON(JSON.parse(previousJson)).then(() => {
      fabricCanvas.discardActiveObject();
      setActiveObject(null);
      fabricCanvas.renderAll();
      setIsProcessingHistory(false);
      notifyCanvasChanged();
    });
  }, [fabricCanvas, history, isProcessingHistory, notifyCanvasChanged]);

  const redo = useCallback(() => {
    if (redoStack.length === 0 || !fabricCanvas || isProcessingHistory) return;
    setIsProcessingHistory(true);

    const currentJson = JSON.stringify(fabricCanvas.toJSON(["originalTemplate", "id", "baseStyle"]));
    setHistory((prev) => [...prev, currentJson]);

    const nextJson = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));

    fabricCanvas.loadFromJSON(JSON.parse(nextJson)).then(() => {
      fabricCanvas.discardActiveObject();
      setActiveObject(null);
      fabricCanvas.renderAll();
      setIsProcessingHistory(false);
      notifyCanvasChanged();
    });
  }, [fabricCanvas, redoStack, isProcessingHistory, notifyCanvasChanged]);

  const updateRowText = useCallback((rowIndex: number, objKey: string, text: string) => {
    setRowTexts((prev) => {
      const currentRow = prev[rowIndex] || {};
      return {
        ...prev,
        [rowIndex]: {
          ...currentRow,
          [objKey]: text,
        },
      };
    });
  }, []);

  const addNextParticipant = useCallback(() => {
    const currentIdx = previewRowIndexRef.current;
    const currentTotal = excelData.length > 0 ? excelData.length : manualParticipantCount;
    const nextIdx = currentTotal;

    const currentTexts: Record<string, string> = { ...(rowTexts[currentIdx] || {}) };
    if (fabricCanvas) {
      fabricCanvas.getObjects().forEach((obj) => {
        if (obj.type === "i-text" || obj.type === "text" || obj.type === "IText") {
          const key = getObjectKey(obj);
          if (currentTexts[key] === undefined && obj.text) {
            currentTexts[key] = obj.text;
          }
        }
      });
    }

    setRowTexts((prev) => ({
      ...prev,
      [currentIdx]: currentTexts,
      [nextIdx]: { ...currentTexts },
    }));

    if (rowStyles[currentIdx]) {
      setRowStyles((prev) => ({
        ...prev,
        [nextIdx]: { ...prev[currentIdx] },
      }));
    }

    if (excelData.length > 0) {
      const clonedRow = { ...excelData[currentIdx] };
      if ("Name" in clonedRow) clonedRow["Name"] = `Participant ${nextIdx + 1}`;
      else if ("name" in clonedRow) clonedRow["name"] = `Participant ${nextIdx + 1}`;
      setExcelDataState((prev) => [...prev, clonedRow]);
    } else {
      setManualParticipantCount((prev) => prev + 1);
    }

    setPreviewRowIndex(nextIdx);
  }, [excelData, manualParticipantCount, rowTexts, rowStyles, fabricCanvas]);

  const deleteParticipant = useCallback((indexToDelete: number) => {
    const currentTotal = excelData.length > 0 ? excelData.length : manualParticipantCount;
    if (currentTotal <= 1) return;

    if (excelData.length > 0) {
      setExcelDataState((prev) => prev.filter((_, i) => i !== indexToDelete));
    } else {
      setManualParticipantCount((prev) => Math.max(1, prev - 1));
    }

    setRowTexts((prev) => {
      const updated: Record<number, Record<string, string>> = {};
      Object.keys(prev).forEach((k) => {
        const i = parseInt(k, 10);
        if (i < indexToDelete) {
          updated[i] = prev[i];
        } else if (i > indexToDelete) {
          updated[i - 1] = prev[i];
        }
      });
      return updated;
    });

    setRowStyles((prev) => {
      const updated: Record<number, Record<string, Record<string, unknown>>> = {};
      Object.keys(prev).forEach((k) => {
        const i = parseInt(k, 10);
        if (i < indexToDelete) {
          updated[i] = prev[i];
        } else if (i > indexToDelete) {
          updated[i - 1] = prev[i];
        }
      });
      return updated;
    });

    setPreviewRowIndex((prev) => {
      if (prev >= currentTotal - 1) {
        return Math.max(0, currentTotal - 2);
      }
      return prev;
    });
  }, [excelData.length, manualParticipantCount]);

  const getParticipantName = useCallback((index: number) => {
    if (excelData[index]) {
      const row = excelData[index];
      const nameKey = Object.keys(row).find((k) => k.trim().toLowerCase() === "name");
      if (nameKey && row[nameKey]) return String(row[nameKey]).trim();
    }
    const rTexts = rowTexts[index];
    if (rTexts) {
      for (const [key, val] of Object.entries(rTexts)) {
        if (key.toLowerCase().includes("name") && val.trim()) {
          return val.trim();
        }
      }
      for (const val of Object.values(rTexts)) {
        const v = val.trim();
        if (
          v &&
          v.length > 2 &&
          v.length < 35 &&
          !/certificate|participation|presented|achievement|appreciation|workshop|quiz|department|institute|college|university|coordinator/i.test(v)
        ) {
          return v;
        }
      }
    }
    return `Participant_${index + 1}`;
  }, [excelData, rowTexts]);

  const deleteActiveObject = useCallback(() => {
    if (!fabricCanvas || !activeObject) return;
    saveHistory();
    fabricCanvas.remove(activeObject);
    fabricCanvas.discardActiveObject();
    setActiveObject(null);
    fabricCanvas.requestRenderAll();
    notifyCanvasChanged();
  }, [fabricCanvas, activeObject, saveHistory, notifyCanvasChanged]);

  const duplicateActiveObject = useCallback(async () => {
    if (!fabricCanvas || !activeObject || !activeObject.clone) return;
    const cloned = await activeObject.clone(["originalTemplate", "id", "baseStyle"]);
    cloned.id = `obj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    cloned.originalTemplate = activeObject.originalTemplate ?? activeObject.text ?? "";
    if (activeObject.baseStyle) {
      cloned.baseStyle = { ...activeObject.baseStyle };
    }
    cloned.set({
      left: (activeObject.left ?? 0) + 24,
      top: (activeObject.top ?? 0) + 24,
    });
    cloned.setCoords();
    fabricCanvas.add(cloned);
    fabricCanvas.setActiveObject(cloned);
    setActiveObject(cloned);
    fabricCanvas.requestRenderAll();
    saveHistory();
  }, [fabricCanvas, activeObject, saveHistory]);

  const setExcelData = useCallback((data: ExcelRow[], vars: string[]) => {
    setExcelDataState(data);
    setVariables(vars);
    setPreviewRowIndex(0);
    setRowStyles({});
    setRowTexts({});
    setManualParticipantCount(Math.max(1, data.length));
  }, []);

  // ── Reset / Clear Project ──────────────────────────────────────────────────
  const resetProject = useCallback(async () => {
    if (fabricCanvas) {
      fabricCanvas.discardActiveObject();
      fabricCanvas.getObjects().slice().forEach((obj) => fabricCanvas.remove(obj));
      fabricCanvas.backgroundImage = null;
      fabricCanvas.requestRenderAll();
    }
    setActiveObject(null);
    setTemplateImage(null);
    setExcelDataState([]);
    setVariables([]);
    setPreviewRowIndex(0);
    setEditScope("all");
    setRowStyles({});
    setRowTexts({});
    setManualParticipantCount(1);
    setHistory([]);
    setRedoStack([]);
    setPendingRestore(null);
    await clearAutoSave();
    setLastSavedAt(null);
    setAutoSaveStatus("idle");
  }, [fabricCanvas]);

  // ── Reusable Template Presets ──────────────────────────────────────────────
  const presets = React.useMemo(
    () => [...customPresets, ...BUILT_IN_PRESETS],
    [customPresets]
  );

  const saveCurrentAsPreset = useCallback(async (rawName: string): Promise<TemplatePreset | null> => {
    if (!templateImage || !fabricCanvas) return null;
    const trimmedName = rawName.trim() || `Template ${customPresets.length + 1}`;
    const serializedObjects = serializeFabricObjects(fabricCanvas);
    const extractedVars = extractTemplateVariables(serializedObjects);
    const mergedVars = Array.from(new Set([...variables, ...extractedVars]));

    let thumbnail: string | undefined;
    try {
      fabricCanvas.discardActiveObject();
      fabricCanvas.renderAll();
      thumbnail = fabricCanvas.toDataURL({ format: "png", quality: 0.7, multiplier: 0.35 });
    } catch {
      thumbnail = undefined;
    }

    const now = Date.now();
    const preset: TemplatePreset = {
      id: `preset_${now}_${Math.random().toString(36).slice(2, 7)}`,
      name: trimmedName,
      createdAt: now,
      updatedAt: now,
      templateImage,
      thumbnail,
      canvasDimensions: {
        width: fabricCanvas.width || 800,
        height: fabricCanvas.height || 600,
      },
      objects: serializedObjects,
      variables: mergedVars,
      isBuiltIn: false,
    };

    await saveStoredPreset(preset);
    setCustomPresets((prev) => [preset, ...prev.filter((p) => p.id !== preset.id)]);
    return preset;
  }, [templateImage, fabricCanvas, customPresets.length, variables]);

  const applyPreset = useCallback((preset: TemplatePreset) => {
    setActiveObject(null);
    setHistory([]);
    setRedoStack([]);
    setRowStyles({});
    setRowTexts({});
    setPreviewRowIndex(0);

    if (excelData.length === 0) {
      setVariables(preset.variables || extractTemplateVariables(preset.objects));
    }

    setPendingRestore({
      canvasDimensions: preset.canvasDimensions,
      objects: preset.objects,
    });
    setTemplateImage(preset.templateImage);
  }, [excelData.length]);

  const removePreset = useCallback(async (id: string) => {
    await deleteStoredPreset(id);
    setCustomPresets((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const importPresetFile = useCallback(async (file: File): Promise<TemplatePreset> => {
    const text = await file.text();
    const preset = parseImportedPreset(text);
    await saveStoredPreset(preset);
    setCustomPresets((prev) => [preset, ...prev.filter((p) => p.id !== preset.id)]);
    return preset;
  }, []);

  const exportPresetFile = useCallback((preset: TemplatePreset) => {
    const json = exportPresetToJson(preset);
    const safeName = preset.name.replace(/[/\\?%*:|"<>]/g, "_").replace(/\s+/g, "_");
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    saveAs(blob, `${safeName}.certigen.json`);
  }, []);

  return (
    <EditorContext.Provider
      value={{
        templateImage,
        excelData,
        variables,
        fabricCanvas,
        activeObject,
        previewRowIndex,
        editScope,
        rowStyles,
        rowTexts,
        manualParticipantCount,
        totalParticipants,
        history,
        redoStack,
        canUndo: history.length > 0,
        canRedo: redoStack.length > 0,
        autoSaveStatus,
        lastSavedAt,
        isRestoring,
        pendingRestore,
        presets,
        setTemplateImage,
        setExcelData,
        setFabricCanvas,
        setActiveObject,
        setPreviewRowIndex,
        setEditScope,
        updateRowStyleOverride,
        clearRowOverrides,
        hasRowOverrides,
        updateRowText,
        addNextParticipant,
        deleteParticipant,
        getParticipantName,
        saveHistory,
        undo,
        redo,
        deleteActiveObject,
        duplicateActiveObject,
        updateCurrentRowField,
        clearPendingRestore,
        notifyCanvasChanged,
        resetProject,
        saveCurrentAsPreset,
        applyPreset,
        removePreset,
        importPresetFile,
        exportPresetFile,
      }}
    >
      {children}
    </EditorContext.Provider>
  );
}

export function useEditor() {
  const context = useContext(EditorContext);
  if (context === undefined) {
    throw new Error("useEditor must be used within an EditorProvider");
  }
  return context;
}
