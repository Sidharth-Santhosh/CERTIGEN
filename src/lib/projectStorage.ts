import type { ExcelRow, FabricCanvas, FabricObject } from "@/contexts/EditorContext";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface CanvasDimensions {
  width: number;
  height: number;
}

export interface SerializedCanvasObject {
  id: string;
  type: "i-text";
  text: string;
  originalTemplate: string;
  baseStyle?: Record<string, unknown>;
  left: number;
  top: number;
  fontFamily: string;
  fontSize: number;
  fill: string;
  fontWeight: string | number;
  fontStyle: string;
  underline: boolean;
  textAlign: string;
  originX: string;
  originY: string;
  scaleX: number;
  scaleY: number;
  angle: number;
}

export interface AutoSavedProject {
  version: 1;
  updatedAt: number;
  templateImage: string | null;
  excelData: ExcelRow[];
  variables: string[];
  previewRowIndex: number;
  manualParticipantCount: number;
  editScope: "all" | "current";
  rowStyles: Record<number, Record<string, Record<string, unknown>>>;
  rowTexts: Record<number, Record<string, string>>;
  canvasDimensions: CanvasDimensions | null;
  canvasObjects: SerializedCanvasObject[];
}

export interface TemplatePreset {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  templateImage: string;
  thumbnail?: string;
  canvasDimensions: CanvasDimensions;
  objects: SerializedCanvasObject[];
  variables: string[];
  isBuiltIn?: boolean;
}

// ─── IndexedDB Setup ─────────────────────────────────────────────────────────

const DB_NAME = "certigen_storage_v1";
const DB_VERSION = 1;
const STORE_AUTOSAVE = "autosave";
const STORE_PRESETS = "presets";
const AUTOSAVE_KEY = "current_project";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is unavailable"));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_AUTOSAVE)) {
        db.createObjectStore(STORE_AUTOSAVE);
      }
      if (!db.objectStoreNames.contains(STORE_PRESETS)) {
        db.createObjectStore(STORE_PRESETS, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open IndexedDB"));
  });
}

// ─── Auto-Save Persistence ───────────────────────────────────────────────────

export async function saveAutoSave(project: AutoSavedProject): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_AUTOSAVE, "readwrite");
    const store = tx.objectStore(STORE_AUTOSAVE);
    store.put(project, AUTOSAVE_KEY);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error ?? new Error("Failed to save project")); };
  });
}

export async function loadAutoSave(): Promise<AutoSavedProject | null> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_AUTOSAVE, "readonly");
      const store = tx.objectStore(STORE_AUTOSAVE);
      const req = store.get(AUTOSAVE_KEY);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as AutoSavedProject | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error("Failed to load project"));
      };
    });
  } catch {
    return null;
  }
}

export async function clearAutoSave(): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_AUTOSAVE, "readwrite");
      const store = tx.objectStore(STORE_AUTOSAVE);
      store.delete(AUTOSAVE_KEY);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error ?? new Error("Failed to clear project")); };
    });
  } catch {
    // Ignore storage errors when clearing
  }
}

// ─── Template Presets Persistence ────────────────────────────────────────────

export async function listPresets(): Promise<TemplatePreset[]> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PRESETS, "readonly");
      const store = tx.objectStore(STORE_PRESETS);
      const req = store.getAll();
      req.onsuccess = () => {
        db.close();
        const items = (req.result as TemplatePreset[]) || [];
        items.sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(items);
      };
      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error("Failed to list presets"));
      };
    });
  } catch {
    return [];
  }
}

export async function savePreset(preset: TemplatePreset): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PRESETS, "readwrite");
    const store = tx.objectStore(STORE_PRESETS);
    store.put(preset);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error ?? new Error("Failed to save preset")); };
  });
}

export async function deletePreset(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PRESETS, "readwrite");
    const store = tx.objectStore(STORE_PRESETS);
    store.delete(id);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error ?? new Error("Failed to delete preset")); };
  });
}

// ─── Serialization & Scaling Helpers ─────────────────────────────────────────

function isTextObj(obj: FabricObject): boolean {
  return obj.type === "i-text" || obj.type === "text" || obj.type === "IText";
}

export function serializeFabricObjects(canvas: FabricCanvas | null): SerializedCanvasObject[] {
  if (!canvas) return [];
  return canvas
    .getObjects()
    .filter(isTextObj)
    .map((obj, index) => {
      const base = obj.baseStyle || {};
      const id = obj.id || `obj_restored_${index}_${Date.now()}`;
      const originalTemplate = obj.originalTemplate ?? obj.text ?? "";
      return {
        id,
        type: "i-text" as const,
        text: obj.text ?? originalTemplate,
        originalTemplate,
        baseStyle: {
          fontFamily: (base.fontFamily as string) || (obj.fontFamily as string) || "Arial",
          fontSize: (base.fontSize as number) || (obj.fontSize as number) || 40,
          fill: (base.fill as string) || (typeof obj.fill === "string" ? obj.fill : "#000000"),
          fontWeight: (base.fontWeight as string | number) || obj.fontWeight || "normal",
          fontStyle: (base.fontStyle as string) || obj.fontStyle || "normal",
          underline: base.underline !== undefined ? Boolean(base.underline) : Boolean(obj.underline),
          textAlign: (base.textAlign as string) || obj.textAlign || "left",
        },
        left: obj.left ?? 0,
        top: obj.top ?? 0,
        fontFamily: (obj.fontFamily as string) || "Arial",
        fontSize: (obj.fontSize as number) || 40,
        fill: typeof obj.fill === "string" ? obj.fill : "#000000",
        fontWeight: obj.fontWeight ?? "normal",
        fontStyle: obj.fontStyle ?? "normal",
        underline: Boolean(obj.underline),
        textAlign: obj.textAlign ?? "left",
        originX: obj.originX ?? "left",
        originY: obj.originY ?? "top",
        scaleX: obj.scaleX ?? 1,
        scaleY: obj.scaleY ?? 1,
        angle: (obj as unknown as { angle?: number }).angle ?? 0,
      };
    });
}

export function extractTemplateVariables(objects: SerializedCanvasObject[]): string[] {
  const found = new Set<string>();
  const regex = /{{(.*?)}}/g;
  for (const obj of objects) {
    const src = obj.originalTemplate || obj.text || "";
    let match: RegExpExecArray | null;
    while ((match = regex.exec(src)) !== null) {
      const name = match[1].trim();
      if (name) found.add(name);
    }
    regex.lastIndex = 0;
  }
  return Array.from(found);
}

export function rescaleSerializedObjects(
  objects: SerializedCanvasObject[],
  fromDims: CanvasDimensions | null | undefined,
  toDims: CanvasDimensions
): SerializedCanvasObject[] {
  if (!fromDims || !fromDims.width || !fromDims.height) return objects;
  const rx = toDims.width / fromDims.width;
  const ry = toDims.height / fromDims.height;

  return objects.map((obj) => {
    const baseSize = (obj.baseStyle?.fontSize as number | undefined) ?? obj.fontSize;
    return {
      ...obj,
      left: obj.left * rx,
      top: obj.top * ry,
      fontSize: Math.max(8, Math.round(obj.fontSize * ry * 100) / 100),
      baseStyle: obj.baseStyle
        ? {
            ...obj.baseStyle,
            fontSize: Math.max(8, Math.round(baseSize * ry * 100) / 100),
          }
        : undefined,
    };
  });
}

// ─── File & JSON Import / Export Helpers ─────────────────────────────────────

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read file as data URL"));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error("File read failed"));
    reader.readAsDataURL(file);
  });
}

export function exportPresetToJson(preset: TemplatePreset): string {
  const payload = {
    format: "certigen-preset",
    version: 1,
    name: preset.name,
    createdAt: preset.createdAt,
    updatedAt: preset.updatedAt,
    templateImage: preset.templateImage,
    thumbnail: preset.thumbnail,
    canvasDimensions: preset.canvasDimensions,
    objects: preset.objects,
    variables: preset.variables,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseImportedPreset(jsonText: string): TemplatePreset {
  const parsed = JSON.parse(jsonText) as Partial<TemplatePreset> & { format?: string };
  if (!parsed || typeof parsed !== "object" || typeof parsed.templateImage !== "string" || !Array.isArray(parsed.objects)) {
    throw new Error("Invalid CertiGen preset file.");
  }

  const now = Date.now();
  return {
    id: `preset_${now}_${Math.random().toString(36).slice(2, 7)}`,
    name: (parsed.name || "Imported Preset").trim(),
    createdAt: typeof parsed.createdAt === "number" ? parsed.createdAt : now,
    updatedAt: now,
    templateImage: parsed.templateImage,
    thumbnail: typeof parsed.thumbnail === "string" ? parsed.thumbnail : undefined,
    canvasDimensions:
      parsed.canvasDimensions &&
      typeof parsed.canvasDimensions.width === "number" &&
      typeof parsed.canvasDimensions.height === "number"
        ? parsed.canvasDimensions
        : { width: 1000, height: 707 },
    objects: parsed.objects,
    variables: Array.isArray(parsed.variables)
      ? parsed.variables
      : extractTemplateVariables(parsed.objects),
    isBuiltIn: false,
  };
}

// ─── Built-in Starter Presets (Offline Vector SVGs) ──────────────────────────

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const CLASSIC_ROYAL_SVG = svgToDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="848" viewBox="0 0 1200 848">
  <defs>
    <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#D4AF37"/>
      <stop offset="50%" stop-color="#F6E27A"/>
      <stop offset="100%" stop-color="#B8860B"/>
    </linearGradient>
    <linearGradient id="navy" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1E293B"/>
      <stop offset="100%" stop-color="#0F172A"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="848" fill="#FCFBF7"/>
  <rect x="28" y="28" width="1144" height="792" fill="none" stroke="url(#navy)" stroke-width="6"/>
  <rect x="44" y="44" width="1112" height="760" fill="none" stroke="url(#gold)" stroke-width="2.5"/>
  <path d="M28 110 L110 28 L28 28 Z" fill="url(#gold)" opacity="0.85"/>
  <path d="M1172 110 L1090 28 L1172 28 Z" fill="url(#gold)" opacity="0.85"/>
  <path d="M28 738 L110 820 L28 820 Z" fill="url(#gold)" opacity="0.85"/>
  <path d="M1172 738 L1090 820 L1172 820 Z" fill="url(#gold)" opacity="0.85"/>
  <line x1="250" y1="490" x2="950" y2="490" stroke="#D4AF37" stroke-width="1.5" opacity="0.7"/>
  <line x1="220" y1="690" x2="460" y2="690" stroke="#334155" stroke-width="1.5"/>
  <line x1="740" y1="690" x2="980" y2="690" stroke="#334155" stroke-width="1.5"/>
  <circle cx="600" cy="690" r="42" fill="url(#gold)" opacity="0.22" stroke="url(#gold)" stroke-width="2"/>
  <circle cx="600" cy="690" r="28" fill="none" stroke="url(#gold)" stroke-width="1.5"/>
</svg>`);

const MODERN_VIOLET_SVG = svgToDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="848" viewBox="0 0 1200 848">
  <defs>
    <linearGradient id="accent" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#7C3AED"/>
      <stop offset="100%" stop-color="#DB2777"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="848" fill="#FFFFFF"/>
  <rect x="0" y="0" width="36" height="848" fill="url(#accent)"/>
  <circle cx="1120" cy="110" r="140" fill="#7C3AED" opacity="0.06"/>
  <circle cx="1060" cy="760" r="180" fill="#DB2777" opacity="0.05"/>
  <rect x="76" y="42" width="1082" height="764" rx="18" fill="none" stroke="#E2E8F0" stroke-width="2"/>
  <line x1="140" y1="495" x2="1060" y2="495" stroke="#CBD5E1" stroke-width="1.5"/>
  <line x1="180" y1="695" x2="430" y2="695" stroke="#94A3B8" stroke-width="1.5"/>
  <line x1="770" y1="695" x2="1020" y2="695" stroke="#94A3B8" stroke-width="1.5"/>
</svg>`);

export const BUILT_IN_PRESETS: TemplatePreset[] = [
  {
    id: "builtin_classic_royal",
    name: "Classic Royal Award",
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    templateImage: CLASSIC_ROYAL_SVG,
    canvasDimensions: { width: 1200, height: 848 },
    variables: ["Name", "Course", "Date"],
    isBuiltIn: true,
    objects: [
      {
        id: "preset_cr_heading",
        type: "i-text",
        text: "CERTIFICATE OF ACHIEVEMENT",
        originalTemplate: "CERTIFICATE OF ACHIEVEMENT",
        left: 600,
        top: 155,
        fontFamily: "Cinzel",
        fontSize: 44,
        fill: "#0F172A",
        fontWeight: "bold",
        fontStyle: "normal",
        underline: false,
        textAlign: "center",
        originX: "center",
        originY: "center",
        scaleX: 1,
        scaleY: 1,
        angle: 0,
      },
      {
        id: "preset_cr_sub",
        type: "i-text",
        text: "THIS CERTIFICATE IS PROUDLY PRESENTED TO",
        originalTemplate: "THIS CERTIFICATE IS PROUDLY PRESENTED TO",
        left: 600,
        top: 255,
        fontFamily: "Montserrat",
        fontSize: 18,
        fill: "#475569",
        fontWeight: "600",
        fontStyle: "normal",
        underline: false,
        textAlign: "center",
        originX: "center",
        originY: "center",
        scaleX: 1,
        scaleY: 1,
        angle: 0,
      },
      {
        id: "preset_cr_name",
        type: "i-text",
        text: "{{Name}}",
        originalTemplate: "{{Name}}",
        left: 600,
        top: 410,
        fontFamily: "Playfair Display",
        fontSize: 64,
        fill: "#0F172A",
        fontWeight: "bold",
        fontStyle: "italic",
        underline: false,
        textAlign: "center",
        originX: "center",
        originY: "center",
        scaleX: 1,
        scaleY: 1,
        angle: 0,
      },
      {
        id: "preset_cr_course",
        type: "i-text",
        text: "For successfully completing {{Course}}",
        originalTemplate: "For successfully completing {{Course}}",
        left: 600,
        top: 545,
        fontFamily: "Lora",
        fontSize: 24,
        fill: "#334155",
        fontWeight: "normal",
        fontStyle: "normal",
        underline: false,
        textAlign: "center",
        originX: "center",
        originY: "center",
        scaleX: 1,
        scaleY: 1,
        angle: 0,
      },
      {
        id: "preset_cr_date",
        type: "i-text",
        text: "{{Date}}",
        originalTemplate: "{{Date}}",
        left: 340,
        top: 660,
        fontFamily: "Montserrat",
        fontSize: 18,
        fill: "#1E293B",
        fontWeight: "600",
        fontStyle: "normal",
        underline: false,
        textAlign: "center",
        originX: "center",
        originY: "center",
        scaleX: 1,
        scaleY: 1,
        angle: 0,
      },
      {
        id: "preset_cr_date_label",
        type: "i-text",
        text: "DATE",
        originalTemplate: "DATE",
        left: 340,
        top: 718,
        fontFamily: "Montserrat",
        fontSize: 13,
        fill: "#64748B",
        fontWeight: "600",
        fontStyle: "normal",
        underline: false,
        textAlign: "center",
        originX: "center",
        originY: "center",
        scaleX: 1,
        scaleY: 1,
        angle: 0,
      },
      {
        id: "preset_cr_sig_label",
        type: "i-text",
        text: "PROGRAM DIRECTOR",
        originalTemplate: "PROGRAM DIRECTOR",
        left: 860,
        top: 718,
        fontFamily: "Montserrat",
        fontSize: 13,
        fill: "#64748B",
        fontWeight: "600",
        fontStyle: "normal",
        underline: false,
        textAlign: "center",
        originX: "center",
        originY: "center",
        scaleX: 1,
        scaleY: 1,
        angle: 0,
      },
    ],
  },
  {
    id: "builtin_modern_minimal",
    name: "Modern Minimalist",
    createdAt: 1700000000001,
    updatedAt: 1700000000001,
    templateImage: MODERN_VIOLET_SVG,
    canvasDimensions: { width: 1200, height: 848 },
    variables: ["Name", "Event", "Date"],
    isBuiltIn: true,
    objects: [
      {
        id: "preset_mm_tag",
        type: "i-text",
        text: "CERTIFICATE OF PARTICIPATION",
        originalTemplate: "CERTIFICATE OF PARTICIPATION",
        left: 600,
        top: 155,
        fontFamily: "Space Grotesk",
        fontSize: 38,
        fill: "#1E1B4B",
        fontWeight: "bold",
        fontStyle: "normal",
        underline: false,
        textAlign: "center",
        originX: "center",
        originY: "center",
        scaleX: 1,
        scaleY: 1,
        angle: 0,
      },
      {
        id: "preset_mm_sub",
        type: "i-text",
        text: "AWARDED TO",
        originalTemplate: "AWARDED TO",
        left: 600,
        top: 255,
        fontFamily: "Inter",
        fontSize: 16,
        fill: "#7C3AED",
        fontWeight: "bold",
        fontStyle: "normal",
        underline: false,
        textAlign: "center",
        originX: "center",
        originY: "center",
        scaleX: 1,
        scaleY: 1,
        angle: 0,
      },
      {
        id: "preset_mm_name",
        type: "i-text",
        text: "{{Name}}",
        originalTemplate: "{{Name}}",
        left: 600,
        top: 410,
        fontFamily: "Plus Jakarta Sans",
        fontSize: 62,
        fill: "#0F172A",
        fontWeight: "bold",
        fontStyle: "normal",
        underline: false,
        textAlign: "center",
        originX: "center",
        originY: "center",
        scaleX: 1,
        scaleY: 1,
        angle: 0,
      },
      {
        id: "preset_mm_event",
        type: "i-text",
        text: "In recognition of active participation in {{Event}}",
        originalTemplate: "In recognition of active participation in {{Event}}",
        left: 600,
        top: 550,
        fontFamily: "Inter",
        fontSize: 22,
        fill: "#475569",
        fontWeight: "normal",
        fontStyle: "normal",
        underline: false,
        textAlign: "center",
        originX: "center",
        originY: "center",
        scaleX: 1,
        scaleY: 1,
        angle: 0,
      },
      {
        id: "preset_mm_date",
        type: "i-text",
        text: "{{Date}}",
        originalTemplate: "{{Date}}",
        left: 305,
        top: 665,
        fontFamily: "Inter",
        fontSize: 18,
        fill: "#0F172A",
        fontWeight: "600",
        fontStyle: "normal",
        underline: false,
        textAlign: "center",
        originX: "center",
        originY: "center",
        scaleX: 1,
        scaleY: 1,
        angle: 0,
      },
      {
        id: "preset_mm_date_lbl",
        type: "i-text",
        text: "ISSUED DATE",
        originalTemplate: "ISSUED DATE",
        left: 305,
        top: 722,
        fontFamily: "Inter",
        fontSize: 12,
        fill: "#64748B",
        fontWeight: "600",
        fontStyle: "normal",
        underline: false,
        textAlign: "center",
        originX: "center",
        originY: "center",
        scaleX: 1,
        scaleY: 1,
        angle: 0,
      },
      {
        id: "preset_mm_sig_lbl",
        type: "i-text",
        text: "ORGANIZER",
        originalTemplate: "ORGANIZER",
        left: 895,
        top: 722,
        fontFamily: "Inter",
        fontSize: 12,
        fill: "#64748B",
        fontWeight: "600",
        fontStyle: "normal",
        underline: false,
        textAlign: "center",
        originX: "center",
        originY: "center",
        scaleX: 1,
        scaleY: 1,
        angle: 0,
      },
    ],
  },
];
