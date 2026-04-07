"use client";

import React, { createContext, useContext, useState, useCallback, ReactNode } from "react";

// ─── Types ───────────────────────────────────────────────────────────────────

export type ExcelRow = Record<string, unknown>;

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
}

export interface FabricObject {
  type?: string;
  text?: string;
  originalTemplate?: string;
  fontFamily?: string;
  fontSize?: number;
  fill?: unknown;
  fontWeight?: string | number;
  fontStyle?: string;
  underline?: boolean;
  textAlign?: string;
  left?: number;
  top?: number;
  originX?: string;
  originY?: string;
  set: (key: string | Record<string, unknown>, value?: unknown) => void;
  setCoords: () => void;
  getCenterPoint: () => { x: number; y: number };
  setPositionByOrigin: (point: { x: number; y: number }, ...origins: string[]) => void;
}

// ─── State / Context shape ────────────────────────────────────────────────────

export interface EditorState {
  templateImage: string | null;
  excelData: ExcelRow[];
  variables: string[];
  fabricCanvas: FabricCanvas | null;
  activeObject: FabricObject | null;
  previewRowIndex: number;
  history: string[];
  redoStack: string[];
  canUndo: boolean;
  canRedo: boolean;
  canvasWidth: number;
  canvasHeight: number;
}

interface EditorContextProps extends EditorState {
  setTemplateImage: (url: string | null) => void;
  setExcelData: (data: ExcelRow[], vars: string[]) => void;
  setFabricCanvas: (canvas: FabricCanvas | null) => void;
  setActiveObject: (obj: FabricObject | null) => void;
  setPreviewRowIndex: (index: number) => void;
  saveHistory: () => void;
  undo: () => void;
  redo: () => void;
  deleteActiveObject: () => void;
  setCanvasWidth: (width: number) => void;
  setCanvasHeight: (height: number) => void;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const EditorContext = createContext<EditorContextProps | undefined>(undefined);

const MAX_HISTORY = 50;

export function EditorProvider({ children }: { children: ReactNode }) {
  const [templateImage, setTemplateImage] = useState<string | null>(null);
  const [excelData, setExcelDataState] = useState<ExcelRow[]>([]);
  const [variables, setVariables] = useState<string[]>([]);
  const [fabricCanvas, setFabricCanvas] = useState<FabricCanvas | null>(null);
  const [activeObject, setActiveObject] = useState<FabricObject | null>(null);
  const [previewRowIndex, setPreviewRowIndex] = useState(0);
  const [canvasWidth, setCanvasWidth] = useState(800);
  const [canvasHeight, setCanvasHeight] = useState(600);

  const [history, setHistory] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [isProcessingHistory, setIsProcessingHistory] = useState(false);

  // Stable reference — safe to use as useEffect dependency
  const saveHistory = useCallback(() => {
    if (!fabricCanvas || isProcessingHistory) return;
    const json = JSON.stringify(fabricCanvas.toJSON(["originalTemplate", "id"]));
    setHistory(prev => {
      const next = [...prev, json];
      // Cap to MAX_HISTORY entries (drop oldest)
      return next.length > MAX_HISTORY ? next.slice(next.length - MAX_HISTORY) : next;
    });
    setRedoStack([]);
  }, [fabricCanvas, isProcessingHistory]);

  const undo = useCallback(() => {
    if (history.length === 0 || !fabricCanvas || isProcessingHistory) return;
    setIsProcessingHistory(true);

    const currentJson = JSON.stringify(fabricCanvas.toJSON(["originalTemplate", "id"]));
    setRedoStack(prev => [...prev, currentJson]);

    const previousJson = history[history.length - 1];
    setHistory(prev => prev.slice(0, -1));

    fabricCanvas.loadFromJSON(JSON.parse(previousJson)).then(() => {
      fabricCanvas.renderAll();
      // Re-render after a short delay so custom Google Fonts (async) are
      // fully painted before the canvas is presented to the user.
      setTimeout(() => {
        fabricCanvas.renderAll();
        setIsProcessingHistory(false);
      }, 200);
    });
  }, [fabricCanvas, history, isProcessingHistory]);

  const redo = useCallback(() => {
    if (redoStack.length === 0 || !fabricCanvas || isProcessingHistory) return;
    setIsProcessingHistory(true);

    const currentJson = JSON.stringify(fabricCanvas.toJSON(["originalTemplate", "id"]));
    setHistory(prev => [...prev, currentJson]);

    const nextJson = redoStack[redoStack.length - 1];
    setRedoStack(prev => prev.slice(0, -1));

    fabricCanvas.loadFromJSON(JSON.parse(nextJson)).then(() => {
      fabricCanvas.renderAll();
      setTimeout(() => {
        fabricCanvas.renderAll();
        setIsProcessingHistory(false);
      }, 200);
    });
  }, [fabricCanvas, redoStack, isProcessingHistory]);

  const deleteActiveObject = useCallback(() => {
    if (!fabricCanvas || !activeObject) return;
    saveHistory();
    fabricCanvas.remove(activeObject);
    fabricCanvas.discardActiveObject();
    setActiveObject(null);
    fabricCanvas.requestRenderAll();
  }, [fabricCanvas, activeObject, saveHistory]);

  const setExcelData = useCallback((data: ExcelRow[], vars: string[]) => {
    setExcelDataState(data);
    setVariables(vars);
    setPreviewRowIndex(0);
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
        history,
        redoStack,
        canUndo: history.length > 0,
        canRedo: redoStack.length > 0,
        canvasWidth,
        canvasHeight,
        setTemplateImage,
        setExcelData,
        setFabricCanvas,
        setActiveObject,
        setPreviewRowIndex,
        saveHistory,
        undo,
        redo,
        deleteActiveObject,
        setCanvasWidth,
        setCanvasHeight,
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
