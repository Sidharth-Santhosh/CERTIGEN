"use client";

import { useRef, useState, useCallback } from "react";
import { FileImage, FileSpreadsheet, Plus, ChevronLeft, ChevronRight, CheckCircle2 } from "lucide-react";
import * as XLSX from "xlsx";
import { useEditor } from "@/contexts/EditorContext";
import { type ExcelRow } from "@/contexts/EditorContext";

export default function SidebarLeft() {
  const {
    templateImage, setTemplateImage,
    excelData, setExcelData, variables,
    fabricCanvas, previewRowIndex, setPreviewRowIndex, saveHistory,
  } = useEditor();

  const imageInputRef = useRef<HTMLInputElement>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const [excelFileName, setExcelFileName] = useState<string | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setTemplateImage(url);
  };

  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExcelFileName(file.name);
    const reader = new FileReader();
    reader.onload = (evt) => {
      const wb = XLSX.read(evt.target?.result, { type: "binary" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json(ws) as ExcelRow[];
      if (data.length > 0) setExcelData(data, Object.keys(data[0] as object));
    };
    reader.readAsBinaryString(file);
  };

  const addTextToCanvas = useCallback(async (text: string) => {
    if (!fabricCanvas) return;
    const fabricModule = await import("fabric");
    const fabric = (fabricModule as any).fabric || fabricModule;
    const obj = new fabric.IText(`{{${text}}}`, {
      left: (fabricCanvas.width ?? 800) / 2, top: (fabricCanvas.height ?? 600) / 2,
      fontFamily: "Arial", fontSize: 40, fill: "#000000",
      originX: "center", originY: "center",
    });
    fabricCanvas.add(obj);
    fabricCanvas.setActiveObject(obj);
    fabricCanvas.renderAll();
    saveHistory();
  }, [fabricCanvas, saveHistory]);

  const steps = [
    { done: !!templateImage, label: "Upload template" },
    { done: excelData.length > 0, label: "Add data source" },
    { done: variables.length > 0 && excelData.length > 0, label: "Place variables" },
  ];

  return (
    <aside className="w-72 border-r border-border bg-card text-card-foreground shrink-0 flex flex-col h-full">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-border flex items-center justify-between">
        <h2 className="font-bold text-sm tracking-wide">Assets &amp; Data</h2>
        {/* Progress dots */}
        <div className="flex items-center gap-1.5">
          {steps.map((s, i) => (
            <div
              key={i}
              title={s.label}
              className={`w-2 h-2 rounded-full transition-all duration-300 ${
                s.done ? "gradient-primary scale-110" : "bg-muted border border-border"
              }`}
            />
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">

        {/* ── Template ── */}
        <div className="space-y-2.5">
          <p className="section-label">Template</p>
          <button
            onClick={() => imageInputRef.current?.click()}
            className={`upload-dashed w-full h-28 rounded-xl flex flex-col items-center justify-center gap-2 transition-all duration-200 relative overflow-hidden
              ${templateImage
                ? "bg-primary/5 hover:bg-primary/10"
                : "bg-secondary/40 hover:bg-secondary/70"
              }`}
          >
            {templateImage ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={templateImage} className="absolute inset-0 w-full h-full object-cover opacity-20" alt="" />
                <div className="relative z-10 flex flex-col items-center gap-1">
                  <CheckCircle2 className="w-7 h-7 text-primary" />
                  <span className="text-xs font-semibold text-primary">Template Loaded</span>
                  <span className="text-[10px] text-muted-foreground">Click to change</span>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center gap-2 animate-fade-up">
                <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center animate-float">
                  <FileImage className="w-5 h-5 text-white" />
                </div>
                <span className="text-xs font-semibold text-foreground">Upload Certificate Image</span>
                <span className="text-[10px] text-muted-foreground">PNG, JPG, WEBP</span>
              </div>
            )}
          </button>
          <input type="file" ref={imageInputRef} onChange={handleImageUpload} accept="image/*" className="hidden" />
        </div>

        {/* Divider */}
        <div className="relative">
          <div className="h-px bg-border" />
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="bg-card px-2 text-[10px] text-muted-foreground">then</span>
          </div>
        </div>

        {/* ── Data Source ── */}
        <div className="space-y-2.5">
          <p className="section-label">Data Source</p>
          <button
            onClick={() => excelInputRef.current?.click()}
            className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 border transition-all duration-200 text-left
              ${excelFileName
                ? "border-primary/30 bg-primary/5 hover:bg-primary/10"
                : "border-border bg-card hover:bg-muted/40"
              }`}
          >
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${excelFileName ? "gradient-primary" : "bg-muted"}`}>
              <FileSpreadsheet className={`w-4 h-4 ${excelFileName ? "text-white" : "text-muted-foreground"}`} />
            </div>
            <div className="flex-1 min-w-0">
              {excelFileName ? (
                <>
                  <p className="text-xs font-semibold text-primary truncate">{excelFileName}</p>
                  <p className="text-[10px] text-muted-foreground">{excelData.length} rows loaded</p>
                </>
              ) : (
                <>
                  <p className="text-xs font-semibold text-foreground">Upload Excel</p>
                  <p className="text-[10px] text-muted-foreground">.xlsx · .xls · .csv</p>
                </>
              )}
            </div>
          </button>
          <input type="file" ref={excelInputRef} onChange={handleExcelUpload} accept=".xlsx,.xls,.csv" className="hidden" />
        </div>

        {/* ── Variables ── */}
        {variables.length > 0 && (
          <div className="space-y-3 animate-fade-up">
            <div className="h-px bg-border" />
            <p className="section-label">Available Variables</p>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Click to place a variable field on the certificate.
            </p>

            <div className="flex flex-col gap-1.5">
              {variables.map((v) => (
                <button
                  key={v}
                  onClick={() => addTextToCanvas(v)}
                  className="group flex items-center justify-between w-full text-left
                    px-3 py-2 rounded-lg border border-border
                    hover:border-primary/40 hover:bg-primary/5
                    transition-all duration-150"
                >
                  <span className="font-mono text-[11px] font-medium text-foreground">
                    {v}
                  </span>
                  <div className="w-5 h-5 rounded-full gradient-primary flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Plus className="w-3 h-3 text-white" />
                  </div>
                </button>
              ))}
            </div>

            {/* Preview Row Nav */}
            <div className="mt-1 pt-4 border-t border-border">
              <div className="flex items-center justify-between">
                <p className="section-label">Preview Row</p>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPreviewRowIndex(Math.max(0, previewRowIndex - 1))}
                    disabled={previewRowIndex === 0}
                    className="w-7 h-7 flex items-center justify-center rounded-lg border border-border
                      hover:bg-muted hover:border-primary/30 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <span className="min-w-[52px] text-center text-xs font-mono font-semibold text-foreground">
                    {previewRowIndex + 1} / {excelData.length}
                  </span>
                  <button
                    onClick={() => setPreviewRowIndex(Math.min(excelData.length - 1, previewRowIndex + 1))}
                    disabled={previewRowIndex === excelData.length - 1}
                    className="w-7 h-7 flex items-center justify-center rounded-lg border border-border
                      hover:bg-muted hover:border-primary/30 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
              {/* Mini progress bar */}
              <div className="mt-2 h-1 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full gradient-primary rounded-full transition-all duration-300"
                  style={{ width: `${((previewRowIndex + 1) / excelData.length) * 100}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
