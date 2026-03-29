"use client";

import { useEffect, useRef, useState } from "react";
import { useEditor } from "@/contexts/EditorContext";
import { Trash2, AlignLeft, AlignCenter, AlignRight } from "lucide-react";

export default function CanvasEditor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const { 
    templateImage, 
    setFabricCanvas, 
    fabricCanvas, 
    setActiveObject,
    excelData,
    previewRowIndex,
    variables,
    saveHistory,
    deleteActiveObject
  } = useEditor();
  
  const [contextMenu, setContextMenu] = useState<{ x: number, y: number, visible: boolean, target: any } | null>(null);

  // Initialize Fabric Canvas
  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;
    
    let canvas: any;
    let isDisposed = false;

    import("fabric").then((fabricModule: any) => {
      if (isDisposed) return;

      const fabric = fabricModule.fabric || fabricModule;
      canvas = new fabric.Canvas(canvasRef.current, {
        width: containerRef.current?.clientWidth || 800,
        height: containerRef.current?.clientHeight || 600,
        preserveObjectStacking: true,
        fireRightClick: true,
        stopContextMenu: true,
      });

      setFabricCanvas(canvas);

      // Event listeners for active object selection
      canvas.on("selection:created", (e: any) => setActiveObject(e.selected?.[0] || null));
      canvas.on("selection:updated", (e: any) => setActiveObject(e.selected?.[0] || null));
      canvas.on("selection:cleared", () => {
         setActiveObject(null);
         setContextMenu(null);
      });
      canvas.on("object:modified", () => {
         saveHistory();
         canvas.renderAll();
      });
      canvas.on("mouse:down", (e: any) => {
        if (e.e.button === 2 || e.button === 3) { // Right click
           e.e.preventDefault();
           if (e.target && (e.target.type === "i-text" || e.target.type === "text" || e.target.type === "IText")) {
              canvas.setActiveObject(e.target);
              setActiveObject(e.target);
              setContextMenu({ 
                  x: e.e.clientX, 
                  y: e.e.clientY, 
                  visible: true, 
                  target: e.target 
              });
           } else {
              setContextMenu(null);
           }
        } else {
           setContextMenu(null);
        }
      });
    });

    // Cleanup
    return () => {
      isDisposed = true;
      if (canvas) {
        canvas.dispose();
      }
    };
  }, [setFabricCanvas, setActiveObject]);

  // Load Background Image
  useEffect(() => {
    if (!fabricCanvas || !templateImage || !containerRef.current) return;

    import("fabric").then((fabricModule: any) => {
      const fabric = fabricModule.fabric || fabricModule;
      fabric.Image.fromURL(templateImage).then((img: any) => {
        if (!containerRef.current || !fabricCanvas) return;
        
        const containerWidth = containerRef.current.clientWidth - 40; // padding
        const containerHeight = containerRef.current.clientHeight - 40;

        const scale = Math.min(
          containerWidth / (img.width || 1), 
          containerHeight / (img.height || 1)
        );

        const newWidth = (img.width || 1) * scale;
        const newHeight = (img.height || 1) * scale;

        // fabric v6 uses setDimensions instead of setWidth/setHeight
        fabricCanvas.setDimensions({ width: newWidth, height: newHeight });

        img.set({
          scaleX: scale,
          scaleY: scale,
          originX: "left",
          originY: "top",
        });

        // Fabric v6 uses property assignment instead of setBackgroundImage
        fabricCanvas.backgroundImage = img;
        fabricCanvas.renderAll();
      });
    });
  }, [templateImage, fabricCanvas]);

  // Handle Preview Row changes dynamically
  useEffect(() => {
     if (!fabricCanvas || excelData.length === 0) return;
     const rowData = excelData[previewRowIndex];
     if (!rowData) return;

     const objects = fabricCanvas.getObjects();
     objects.forEach((obj: any) => {
         // Assuming it's an IText
         if (obj.type === "i-text" || obj.type === "text" || obj.type === "IText") {
            const textObj = obj as any;
            // A simple implementation: we store original text in a custom property if not present
            if (!(textObj as any).originalTemplate) {
               (textObj as any).originalTemplate = textObj.text;
            }
            
            let newText = (textObj as any).originalTemplate;
            variables.forEach(v => {
               // Replace {{Variable}} with actual data
               const val = rowData[v] !== undefined ? String(rowData[v]) : "";
               newText = newText.replace(new RegExp(`{{${v}}}`, "g"), val);
            });
            textObj.set({ text: newText });
         }
     });
     fabricCanvas.renderAll();
  }, [previewRowIndex, excelData, fabricCanvas, variables]);

  const updateContextProperty = (key: string, value: any) => {
    if (!contextMenu?.target || !fabricCanvas) return;
    contextMenu.target.set(key, value);
    fabricCanvas.requestRenderAll();
    saveHistory();
    setContextMenu({ ...contextMenu }); // trigger re-render
  };

  const handleContextAlignment = (align: "left" | "center" | "right") => {
    if (!contextMenu?.target || !fabricCanvas) return;
    const center = contextMenu.target.getCenterPoint();
    contextMenu.target.set({ textAlign: align, originX: align });
    contextMenu.target.setPositionByOrigin(center, "center", "center");
    contextMenu.target.setCoords();
    fabricCanvas.requestRenderAll();
    saveHistory();
    setContextMenu({ ...contextMenu });
  };

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-[#F1F5F9] relative" ref={containerRef}>
      {!templateImage && (
         <div className="text-muted-foreground flex flex-col items-center pointer-events-none">
            <p>Upload a certificate template to start editing.</p>
         </div>
      )}
      <div className={`shadow-xl ring-1 ring-border bg-white ${!templateImage ? 'hidden' : ''}`}>
        <canvas ref={canvasRef} />
      </div>

      {/* Context Menu Overlay */}
      {contextMenu?.visible && (
        <div 
          className="fixed z-50 bg-card border border-border rounded-md shadow-xl flex flex-col p-3 min-w-48 text-card-foreground space-y-3"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Font Family</label>
            <select 
              className="w-full border border-input rounded p-1.5 text-xs bg-background text-foreground"
              value={contextMenu.target.fontFamily || "Arial"}
              onChange={(e) => updateContextProperty("fontFamily", e.target.value)}
            >
              <option value="Arial">Arial</option>
              <option value="Montserrat">Montserrat</option>
              <option value="Poppins">Poppins</option>
              <option value="Playfair Display">Playfair Display</option>
              <option value="Lora">Lora</option>
              <option value="Cinzel">Cinzel</option>
              <option value="Great Vibes">Great Vibes</option>
            </select>
          </div>

          <div className="flex items-center gap-2 justify-between">
             <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Size</label>
             <input 
               type="number"
               className="w-16 border border-input rounded p-1 text-xs bg-background text-right"
               value={contextMenu.target.fontSize || 40}
               onChange={(e) => updateContextProperty("fontSize", parseInt(e.target.value) || 40)}
             />
          </div>
          
          <div className="flex border border-border rounded items-center bg-muted/30 overflow-hidden">
            <button onClick={() => handleContextAlignment("left")} className="flex-1 p-1.5 hover:bg-muted"><AlignLeft size={14} className="mx-auto" /></button>
            <button onClick={() => handleContextAlignment("center")} className="flex-1 p-1.5 hover:bg-muted border-x border-border"><AlignCenter size={14} className="mx-auto" /></button>
            <button onClick={() => handleContextAlignment("right")} className="flex-1 p-1.5 hover:bg-muted"><AlignRight size={14} className="mx-auto" /></button>
          </div>

          <div className="h-px bg-border my-1" />
          
          <button 
            onClick={() => { deleteActiveObject(); setContextMenu(null); }}
            className="flex items-center gap-2 px-2 py-1.5 text-sm text-destructive hover:bg-destructive/10 rounded w-full text-left transition-colors font-medium"
          >
            <Trash2 size={14} />
            Delete Element
          </button>
        </div>
      )}
    </div>
  );
}
