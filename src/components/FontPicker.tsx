"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { ChevronDown, Search } from "lucide-react";
import { FONT_CATEGORIES } from "@/lib/fonts";

interface FontPickerProps {
  value: string;
  onChange: (font: string) => void;
}

export default function FontPicker({ value, onChange }: FontPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [highlight, setHighlight] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setSearch("");
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  // Focus search on open
  useEffect(() => {
    if (open) {
      setTimeout(() => searchRef.current?.focus(), 50);
      // Scroll selected item into view
      setTimeout(() => {
        const el = listRef.current?.querySelector("[data-selected='true']");
        el?.scrollIntoView({ block: "nearest" });
      }, 80);
    }
  }, [open]);

  const query = search.toLowerCase();
  const filtered = query
    ? FONT_CATEGORIES.map((cat) => ({
        ...cat,
        fonts: cat.fonts.filter((f) => f.label.toLowerCase().includes(query)),
      })).filter((cat) => cat.fonts.length > 0)
    : FONT_CATEGORIES;

  const handleSelect = useCallback((fontValue: string) => {
    onChange(fontValue);
    setOpen(false);
    setSearch("");
  }, [onChange]);

  const currentLabel =
    FONT_CATEGORIES.flatMap((c) => c.fonts).find((f) => f.value === value)?.label ?? value;

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger button — shows current font rendered IN that font */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 border border-input rounded-lg px-3 py-2 text-sm bg-background text-foreground hover:border-primary/40 focus:ring-1 focus:ring-ring outline-none transition-all"
      >
        <span style={{ fontFamily: `'${value}', sans-serif` }} className="truncate">
          {currentLabel}
        </span>
        <ChevronDown
          size={14}
          className={`shrink-0 text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-[200] bg-card border border-border rounded-xl shadow-2xl shadow-black/20 overflow-hidden flex flex-col"
             style={{ maxHeight: "320px" }}>
          {/* Search */}
          <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-muted/30 shrink-0">
            <Search size={12} className="text-muted-foreground shrink-0" />
            <input
              ref={searchRef}
              type="text"
              placeholder="Search fonts…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 text-xs bg-transparent outline-none text-foreground placeholder:text-muted-foreground"
            />
          </div>

          {/* Font list */}
          <div ref={listRef} className="overflow-y-auto flex-1">
            {filtered.length === 0 ? (
              <p className="text-center text-xs text-muted-foreground py-6">No fonts found</p>
            ) : (
              filtered.map((cat) => (
                <div key={cat.label}>
                  {/* Category header */}
                  <div className="px-3 pt-2.5 pb-1 sticky top-0 bg-card/95 backdrop-blur-sm z-10">
                    <span className="text-[9px] font-bold tracking-widest uppercase text-muted-foreground">
                      {cat.label}
                    </span>
                  </div>

                  {/* Font options */}
                  {cat.fonts.map((f) => {
                    const isSelected = f.value === value;
                    const isHovered = highlight === f.value;
                    return (
                      <button
                        key={f.value}
                        type="button"
                        data-selected={isSelected}
                        onClick={() => handleSelect(f.value)}
                        onMouseEnter={() => setHighlight(f.value)}
                        onMouseLeave={() => setHighlight(null)}
                        className={`w-full text-left px-3 py-2 transition-colors text-sm ${
                          isSelected
                            ? "bg-primary/10 text-primary"
                            : isHovered
                            ? "bg-muted/60 text-foreground"
                            : "text-foreground"
                        }`}
                      >
                        {/* Font name rendered IN that font */}
                        <span style={{ fontFamily: `'${f.value}', sans-serif` }}>
                          {f.label}
                        </span>
                        {isSelected && (
                          <span className="ml-2 text-[10px] font-bold tracking-wide text-primary opacity-70">
                            ✓
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
