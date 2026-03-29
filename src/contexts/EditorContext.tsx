"use client";

import React, { createContext, useContext, useState, ReactNode } from "react";

export interface EditorState {
  templateImage: string | null;
  excelData: any[];
  variables: string[];
  fabricCanvas: any | null;
  activeObject: any | null;
  previewRowIndex: number;
}

interface EditorContextProps extends EditorState {
  setTemplateImage: (url: string | null) => void;
  setExcelData: (data: any[], vars: string[]) => void;
  setFabricCanvas: (canvas: any | null) => void;
  setActiveObject: (obj: any | null) => void;
  setPreviewRowIndex: (index: number) => void;
}

const EditorContext = createContext<EditorContextProps | undefined>(undefined);

export function EditorProvider({ children }: { children: ReactNode }) {
  const [templateImage, setTemplateImage] = useState<string | null>(null);
  const [excelData, setExcelDataState] = useState<any[]>([]);
  const [variables, setVariables] = useState<string[]>([]);
  const [fabricCanvas, setFabricCanvas] = useState<any | null>(null);
  const [activeObject, setActiveObject] = useState<any | null>(null);
  const [previewRowIndex, setPreviewRowIndex] = useState(0);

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
        setTemplateImage,
        setExcelData,
        setFabricCanvas,
        setActiveObject,
        setPreviewRowIndex,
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
