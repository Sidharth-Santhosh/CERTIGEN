"use client";

import { useRef, useState, useCallback } from "react";
import { FileImage, FileSpreadsheet, Plus, ChevronLeft, ChevronRight, CheckCircle2, UserPlus, Trash2, Users, BookmarkPlus, FolderOpen, Download, Upload, Sparkles, Check } from "lucide-react";
import * as XLSX from "xlsx";
import { useEditor, getObjectKey } from "@/contexts/EditorContext";
import { type ExcelRow } from "@/contexts/EditorContext";
import { fileToDataUrl } from "@/lib/projectStorage";

export default function SidebarLeft() {
  const {
    templateImage, setTemplateImage,
    excelData, setExcelData, variables,
    fabricCanvas, previewRowIndex, setPreviewRowIndex, saveHistory,
    updateCurrentRowField, totalParticipants, addNextParticipant,
    deleteParticipant, getParticipantName, updateRowText,
    presets, saveCurrentAsPreset, applyPreset, removePreset,
    importPresetFile, exportPresetFile,
  } = useEditor();

  const imageInputRef = useRef<HTMLInputElement>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const presetInputRef = useRef<HTMLInputElement>(null);
  const [excelFileName, setExcelFileName] = useState<string | null>(null);
  const [isSavingPreset, setIsSavingPreset] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState("");
  const [presetFeedback, setPresetFeedback] = useState<string | null>(null);
  const [showPresets, setShowPresets] = useState(true);

  const showTempFeedback = (msg: string) => {
    setPresetFeedback(msg);
    setTimeout(() => setPresetFeedback(null), 2400);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      setTemplateImage(dataUrl);
    } catch (err) {
      console.error("Failed to read certificate image:", err);
    }
    e.target.value = "";
  };

  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExcelFileName(file.name);
    const reader = new FileReader();
    reader.onload = (evt) => {
      const buffer = evt.target?.result as ArrayBuffer;
      const wb = XLSX.read(buffer, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rawData = XLSX.utils.sheet_to_json(ws, { defval: "" }) as ExcelRow[];
      const nonEmptyRows = rawData.filter((row) =>
        Object.values(row).some((val) => String(val ?? "").trim() !== "")
      );
      if (nonEmptyRows.length > 0) {
        const cleanedData = nonEmptyRows.map((row) => {
          const newRow: Record<string, unknown> = {};
          Object.keys(row).forEach((k) => {
            const trimmedKey = k.trim();
            if (trimmedKey) newRow[trimmedKey] = row[k];
          });
          return newRow;
        });
        const headerSet = new Set<string>();
        cleanedData.forEach((row) => {
          Object.keys(row).forEach((k) => {
            if (k) headerSet.add(k);
          });
        });
        setExcelData(cleanedData, Array.from(headerSet));
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = "";
  };

  const handleSavePreset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateImage) return;
    const saved = await saveCurrentAsPreset(presetNameInput);
    if (saved) {
      setPresetNameInput("");
      setIsSavingPreset(false);
      showTempFeedback(`Saved "${saved.name}"`);
    }
  };

  const handleImportPreset = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = await importPresetFile(file);
      applyPreset(imported);
      showTempFeedback(`Loaded "${imported.name}"`);
    } catch (err) {
      console.error("Preset import failed:", err);
      alert("Could not import preset. Please select a valid .certigen.json file.");
    }
    e.target.value = "";
  };

  const addTextToCanvas = useCallback(async (text: string) => {
    if (!fabricCanvas) return;
    const fabricModule = await import("fabric");
    const fabric = (fabricModule as any).fabric || fabricModule;

    // Get preview text value for the current row
    let displayText = `{{${text}}}`;
    if (excelData.length > 0 && excelData[previewRowIndex]) {
      const row = excelData[previewRowIndex];
      const val = row[text] ?? row[text.trim()];
      if (val !== undefined && val !== null && String(val).trim() !== "") {
        displayText = String(val);
      }
    }

    const obj = new fabric.IText(displayText, {
      left: (fabricCanvas.width ?? 800) / 2, top: (fabricCanvas.height ?? 600) / 2,
      fontFamily: "Arial", fontSize: 40, fill: "#000000",
      originX: "center", originY: "center", textAlign: "center",
    });
    obj.originalTemplate = `{{${text}}}`;
    fabricCanvas.add(obj);
    fabricCanvas.setActiveObject(obj);
    fabricCanvas.renderAll();
    saveHistory();
  }, [fabricCanvas, excelData, previewRowIndex, saveHistory]);

  const steps = [
    { done: !!templateImage, label: "Template" },
    { done: totalParticipants > 0, label: "Participants" },
    { done: variables.length > 0, label: "Variables" },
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

        {/* ── Reusable Template Presets ── */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowPresets((prev) => !prev)}
              className="flex items-center gap-1.5 text-left group"
            >
              <FolderOpen size={13} className="text-primary" />
              <span className="section-label">Template Presets</span>
              <span className="text-[10px] font-mono text-muted-foreground">({presets.length})</span>
            </button>

            <div className="flex items-center gap-1">
              {templateImage && !isSavingPreset && (
                <button
                  type="button"
                  onClick={() => {
                    setShowPresets(true);
                    setIsSavingPreset(true);
                  }}
                  title="Save current template & text layout as reusable preset"
                  className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                >
                  <BookmarkPlus size={12} />
                  <span>Save</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => presetInputRef.current?.click()}
                title="Import preset (.certigen.json)"
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              >
                <Upload size={11} />
                <span>Import</span>
              </button>
              <input
                type="file"
                ref={presetInputRef}
                onChange={handleImportPreset}
                accept=".json,.certigen.json"
                className="hidden"
              />
            </div>
          </div>

          {presetFeedback && (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-[11px] font-medium animate-fade-up">
              <Check size={12} />
              <span className="truncate">{presetFeedback}</span>
            </div>
          )}

          {isSavingPreset && (
            <form onSubmit={handleSavePreset} className="p-2.5 rounded-xl border border-primary/30 bg-primary/5 space-y-2 animate-fade-up">
              <label className="text-[10px] font-bold uppercase tracking-wider text-primary block">
                Preset Name
              </label>
              <input
                type="text"
                autoFocus
                value={presetNameInput}
                onChange={(e) => setPresetNameInput(e.target.value)}
                placeholder="e.g. Annual Hackathon 2026"
                className="w-full border border-input rounded-lg px-2.5 py-1.5 text-xs bg-background text-foreground outline-none focus:ring-1 focus:ring-primary"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="submit"
                  className="flex-1 py-1.5 px-2.5 rounded-lg gradient-primary text-white text-xs font-semibold hover:opacity-95 transition-opacity"
                >
                  Save Preset
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsSavingPreset(false);
                    setPresetNameInput("");
                  }}
                  className="py-1.5 px-2.5 rounded-lg border border-border bg-background text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {showPresets && (
            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
              {presets.map((preset) => (
                <div
                  key={preset.id}
                  className="group flex items-center gap-2.5 p-2 rounded-xl border border-border bg-background/60 hover:border-primary/40 hover:bg-primary/5 transition-all"
                >
                  <button
                    type="button"
                    onClick={() => {
                      applyPreset(preset);
                      showTempFeedback(`Applied "${preset.name}"`);
                    }}
                    className="flex items-center gap-2.5 flex-1 min-w-0 text-left"
                    title={`Apply "${preset.name}"`}
                  >
                    <div className="w-11 h-8 rounded-md overflow-hidden border border-border bg-muted shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={preset.thumbnail || preset.templateImage}
                        alt={preset.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <p className="text-xs font-semibold text-foreground truncate">{preset.name}</p>
                        {preset.isBuiltIn && (
                          <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold px-1 py-0.2 rounded bg-primary/10 text-primary shrink-0">
                            <Sparkles size={8} />
                            Starter
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-muted-foreground truncate">
                        {preset.objects.length} field{preset.objects.length === 1 ? "" : "s"}
                        {preset.variables.length > 0 ? ` · ${preset.variables.join(", ")}` : ""}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => exportPresetFile(preset)}
                      title="Export preset as .certigen.json"
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    >
                      <Download size={12} />
                    </button>
                    {!preset.isBuiltIn && (
                      <button
                        type="button"
                        onClick={() => removePreset(preset.id)}
                        title="Delete preset"
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Participants & Pages (Always available when template loaded) ── */}
        {templateImage && (
          <div className="space-y-3 p-3 rounded-xl border border-border bg-muted/30 animate-fade-up">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Users size={14} className="text-primary" />
                <span className="text-xs font-bold text-foreground">Participants</span>
              </div>
              <span className="text-[11px] font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                {previewRowIndex + 1} / {totalParticipants}
              </span>
            </div>

            {/* Navigation & Add Next */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPreviewRowIndex(Math.max(0, previewRowIndex - 1))}
                disabled={previewRowIndex === 0}
                title="Previous Participant"
                className="p-1.5 rounded-lg border border-border bg-background hover:bg-muted text-foreground transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronLeft size={14} />
              </button>

              <button
                onClick={addNextParticipant}
                title="Duplicate certificate layout to next participant"
                className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg gradient-primary text-white text-xs font-semibold shadow-sm hover:opacity-95 active:scale-95 transition-all"
              >
                <UserPlus size={13} />
                <span>+ Next Participant</span>
              </button>

              <button
                onClick={() => setPreviewRowIndex(Math.min(totalParticipants - 1, previewRowIndex + 1))}
                disabled={previewRowIndex === totalParticipants - 1}
                title="Next Participant"
                className="p-1.5 rounded-lg border border-border bg-background hover:bg-muted text-foreground transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronRight size={14} />
              </button>

              {totalParticipants > 1 && (
                <button
                  onClick={() => deleteParticipant(previewRowIndex)}
                  title="Delete this participant"
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>

            {/* Mini progress bar */}
            <div className="h-1 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full gradient-primary rounded-full transition-all duration-300"
                style={{ width: `${((previewRowIndex + 1) / totalParticipants) * 100}%` }}
              />
            </div>

            {/* Quick Participant Name Edit */}
            <div className="space-y-1 pt-1">
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                Participant Name (#{previewRowIndex + 1})
              </label>
              <input
                type="text"
                className="w-full border border-input rounded-lg px-2.5 py-1.5 text-xs bg-background text-foreground outline-none focus:ring-1 focus:ring-primary transition-all font-medium"
                value={getParticipantName(previewRowIndex)}
                placeholder="Enter participant name..."
                onChange={(e) => {
                  const val = e.target.value;
                  // If excelData row has Name field
                  if (excelData[previewRowIndex] && "Name" in excelData[previewRowIndex]) {
                    updateCurrentRowField("Name", val);
                  } else if (excelData[previewRowIndex] && "name" in excelData[previewRowIndex]) {
                    updateCurrentRowField("name", val);
                  }
                  // Also update any text object on canvas that might be the name
                  if (fabricCanvas) {
                    const objs = fabricCanvas.getObjects();
                    const nameObj = objs.find((o) => {
                      const t = (o.text || "").trim().toLowerCase();
                      const cur = getParticipantName(previewRowIndex).toLowerCase();
                      return (o.type === "i-text" || o.type === "text" || o.type === "IText") && (t === cur || o.originalTemplate?.toLowerCase().includes("name"));
                    });
                    if (nameObj) {
                      const key = getObjectKey(nameObj);
                      updateRowText(previewRowIndex, key, val);
                      nameObj.set("text", val);
                      fabricCanvas.requestRenderAll();
                    }
                  }
                }}
              />
            </div>
          </div>
        )}

        {/* Divider */}
        <div className="relative">
          <div className="h-px bg-border" />
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="bg-card px-2 text-[10px] text-muted-foreground">optional</span>
          </div>
        </div>

        {/* ── Data Source ── */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="section-label">Data Source (Spreadsheet)</p>
            {excelFileName && (
              <span className="text-[9px] text-primary bg-primary/10 px-1.5 py-0.5 rounded font-medium">
                Loaded
              </span>
            )}
          </div>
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
                  <p className="text-xs font-semibold text-foreground">Import Excel / CSV</p>
                  <p className="text-[10px] text-muted-foreground">For bulk batch certificates</p>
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
              Click to place a field on the certificate with live preview.
            </p>

            <div className="flex flex-col gap-2">
              {variables.map((v) => {
                const rawVal = excelData[previewRowIndex]?.[v];
                const previewVal = rawVal !== undefined && rawVal !== null ? String(rawVal) : "";
                return (
                  <button
                    key={v}
                    onClick={() => addTextToCanvas(v)}
                    className="group flex flex-col items-start w-full text-left
                      p-2.5 rounded-xl border border-border
                      hover:border-primary/50 hover:bg-primary/5
                      transition-all duration-150 relative overflow-hidden"
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-mono text-xs font-semibold text-foreground flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary/80 inline-block" />
                        {v}
                      </span>
                      <div className="w-6 h-6 rounded-lg gradient-primary flex items-center justify-center opacity-70 group-hover:opacity-100 transition-all shadow-sm">
                        <Plus className="w-3.5 h-3.5 text-white" />
                      </div>
                    </div>
                    {previewVal !== "" && (
                      <div className="mt-1 text-[11px] text-muted-foreground truncate w-full flex items-center gap-1.5">
                        <span className="text-[9px] uppercase font-bold tracking-wider text-primary/80 bg-primary/10 px-1 py-0.2 rounded">
                          Preview:
                        </span>
                        <span className="font-medium text-foreground/90 truncate">
                          &quot;{previewVal}&quot;
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Preview Row Nav */}
            <div className="mt-1 pt-4 border-t border-border">
              <div className="flex items-center justify-between">
                <p className="section-label">Spreadsheet Row</p>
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
                    {previewRowIndex + 1} / {totalParticipants}
                  </span>
                  <button
                    onClick={() => setPreviewRowIndex(Math.min(totalParticipants - 1, previewRowIndex + 1))}
                    disabled={previewRowIndex === totalParticipants - 1}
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
                  style={{ width: `${((previewRowIndex + 1) / totalParticipants) * 100}%` }}
                />
              </div>

              {/* Edit Current Person's Record Data (Auto-Saved) */}
              <div className="mt-4 pt-3 border-t border-border space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-primary flex items-center gap-1">
                    <span>✏️</span> Edit Current Person (#{previewRowIndex + 1})
                  </p>
                  <span className="text-[9px] bg-primary/10 text-primary font-medium px-1.5 py-0.5 rounded">
                    Auto-saved
                  </span>
                </div>
                <p className="text-[10px] text-muted-foreground leading-tight">
                  Text edits are saved for this person. Select text on canvas &amp; tick <em>&quot;Current Page only&quot;</em> in the right panel to customize their font/size individually.
                </p>

                {excelData[previewRowIndex] && (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {Object.keys(excelData[previewRowIndex]).map((fieldKey) => (
                      <div key={fieldKey} className="space-y-1">
                        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                          {fieldKey}
                        </label>
                        <input
                          type="text"
                          className="w-full border border-input rounded-lg px-2.5 py-1.5 text-xs bg-background text-foreground outline-none focus:ring-1 focus:ring-primary transition-all font-mono"
                          value={String(excelData[previewRowIndex][fieldKey] ?? "")}
                          onChange={(e) => updateCurrentRowField(fieldKey, e.target.value)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
