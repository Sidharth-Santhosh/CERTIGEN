"use client";

import { useEffect, useRef } from "react";
import { useEditor } from "@/contexts/EditorContext";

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
    variables
  } = useEditor();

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
      });

      setFabricCanvas(canvas);

      // Event listeners for active object selection
      canvas.on("selection:created", (e: any) => setActiveObject(e.selected?.[0] || null));
      canvas.on("selection:updated", (e: any) => setActiveObject(e.selected?.[0] || null));
      canvas.on("selection:cleared", () => setActiveObject(null));
      canvas.on("object:modified", () => {
         // trigger render to update state if needed
         canvas.renderAll();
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

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-[#F1F5F9]" ref={containerRef}>
      {!templateImage && (
         <div className="text-muted-foreground flex flex-col items-center pointer-events-none">
            <p>Upload a certificate template to start editing.</p>
         </div>
      )}
      <div className={`shadow-xl ring-1 ring-border bg-white ${!templateImage ? 'hidden' : ''}`}>
        <canvas ref={canvasRef} />
      </div>
    </div>
  );
}
