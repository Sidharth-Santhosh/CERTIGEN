"use client";

import React, { createContext, useContext, useState, ReactNode } from "react";

export interface EditorState {
  templateImage: string | null;
  excelData: any[];
  variables: string[];
  fabricCanvas: any | null;
  activeObject: any | null;
  previewRowIndex: number;
  history: string[];
  redoStack: string[];
  canUndo: boolean;
  canRedo: boolean;
}

interface EditorContextProps extends EditorState {
  setTemplateImage: (url: string | null) => void;
  setExcelData: (data: any[], vars: string[]) => void;
  setFabricCanvas: (canvas: any | null) => void;
  setActiveObject: (obj: any | null) => void;
  setPreviewRowIndex: (index: number) => void;
  saveHistory: () => void;
  undo: () => void;
  redo: () => void;
  deleteActiveObject: () => void;
}

const EditorContext = createContext<EditorContextProps | undefined>(undefined);

export function EditorProvider({ children }: { children: ReactNode }) {
  const [templateImage, setTemplateImage] = useState<string | null>(null);
  const [excelData, setExcelDataState] = useState<any[]>([]);
  const [variables, setVariables] = useState<string[]>([]);
  const [fabricCanvas, setFabricCanvas] = useState<any | null>(null);
  const [activeObject, setActiveObject] = useState<any | null>(null);
  const [previewRowIndex, setPreviewRowIndex] = useState(0);

  // History State
  const [history, setHistory] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [isProcessingHistory, setIsProcessingHistory] = useState(false);

  const saveHistory = () => {
    if (!fabricCanvas || isProcessingHistory) return;
    const json = JSON.stringify(fabricCanvas.toJSON(["originalTemplate", "id"]));
    setHistory(prev => [...prev, json]);
    setRedoStack([]); // Clear redo stack on new action
  };

  const undo = () => {
    if (history.length === 0 || !fabricCanvas || isProcessingHistory) return;
    setIsProcessingHistory(true);
    
    // Save current state to redo
    const currentJson = JSON.stringify(fabricCanvas.toJSON(["originalTemplate", "id"]));
    setRedoStack(prev => [...prev, currentJson]);
    
    // Pop last state
    const previousJson = history[history.length - 1];
    setHistory(prev => prev.slice(0, -1));

    fabricCanvas.loadFromJSON(JSON.parse(previousJson)).then(() => {
      fabricCanvas.renderAll();
      setIsProcessingHistory(false);
    });
  };

  const redo = () => {
    if (redoStack.length === 0 || !fabricCanvas || isProcessingHistory) return;
    setIsProcessingHistory(true);
    
    // Save current state to undo
    const currentJson = JSON.stringify(fabricCanvas.toJSON(["originalTemplate", "id"]));
    setHistory(prev => [...prev, currentJson]);
    
    // Pop next state
    const nextJson = redoStack[redoStack.length - 1];
    setRedoStack(prev => prev.slice(0, -1));

    fabricCanvas.loadFromJSON(JSON.parse(nextJson)).then(() => {
      fabricCanvas.renderAll();
      setIsProcessingHistory(false);
    });
  };

  const deleteActiveObject = () => {
    if (!fabricCanvas || !activeObject) return;
    saveHistory();
    fabricCanvas.remove(activeObject);
    fabricCanvas.discardActiveObject();
    setActiveObject(null);
    fabricCanvas.requestRenderAll();
  };

  const setExcelData = (data: any[], vars: string[]) => {
    setExcelDataState(data);
    setVariables(vars);
    setPreviewRowIndex(0);
  };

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
        setTemplateImage,
        setExcelData,
        setFabricCanvas,
        setActiveObject,
        setPreviewRowIndex,
        saveHistory,
        undo,
        redo,
        deleteActiveObject,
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
