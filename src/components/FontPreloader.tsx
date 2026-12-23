"use client";

import { ALL_FONT_VALUES } from "@/lib/fonts";

export default function FontPreloader() {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        width: 0,
        height: 0,
        overflow: "hidden",
        opacity: 0,
        pointerEvents: "none",
        zIndex: -9999,
      }}
    >
      {ALL_FONT_VALUES.map((font) => (
        <span key={font} style={{ fontFamily: `"${font}", sans-serif` }}>
          Preload {font}
        </span>
      ))}
    </div>
  );
}
