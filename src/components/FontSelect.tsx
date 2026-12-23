"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { Search, ChevronDown, Check, X } from "lucide-react";
import { FONT_CATEGORIES, FontOption } from "@/lib/fonts";

interface FontSelectProps {
  value: string;
  onChange: (fontValue: string) => void;
  className?: string;
}

export default function FontSelect({ value, onChange, className = "" }: FontSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Focus search input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    } else {
      setSearchQuery("");
    }
  }, [isOpen]);

  // Filter fonts by search query across all categories
  const filteredCategories = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return FONT_CATEGORIES;

    return FONT_CATEGORIES.map((cat) => ({
      ...cat,
      fonts: cat.fonts.filter(
        (f) =>
          f.label.toLowerCase().includes(query) ||
          f.value.toLowerCase().includes(query) ||
          cat.label.toLowerCase().includes(query)
      ),
    })).filter((cat) => cat.fonts.length > 0);
  }, [searchQuery]);

  const totalMatches = useMemo(() => {
    return filteredCategories.reduce((acc, cat) => acc + cat.fonts.length, 0);
  }, [filteredCategories]);

  const selectedLabel = useMemo(() => {
    for (const cat of FONT_CATEGORIES) {
      const found = cat.fonts.find((f) => f.value === value);
      if (found) return found.label;
    }
    return value || "Select font";
  }, [value]);

  const handleSelect = (font: FontOption) => {
    onChange(font.value);
    setIsOpen(false);
  };

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      {/* Dropdown trigger button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-sm bg-background text-foreground border border-input rounded-lg shadow-sm hover:border-ring focus:ring-1 focus:ring-ring transition-colors text-left"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span
          className="truncate text-sm font-medium"
          style={{ fontFamily: `"${value}", sans-serif` }}
        >
          {selectedLabel}
        </span>
        <ChevronDown
          size={15}
          className={`shrink-0 text-muted-foreground transition-transform duration-200 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Popover menu */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-popover text-popover-foreground rounded-xl border border-border shadow-xl backdrop-blur-sm overflow-hidden animate-fade-up flex flex-col max-h-80">
          {/* Search bar inside dropdown */}
          <div className="p-2 border-b border-border bg-muted/30 sticky top-0 z-10">
            <div className="relative flex items-center">
              <Search size={14} className="absolute left-2.5 text-muted-foreground pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search fonts (e.g. Lancelot, Roboto)..."
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-background text-foreground rounded-lg border border-input focus:outline-none focus:ring-1 focus:ring-ring placeholder:text-muted-foreground"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 text-muted-foreground hover:text-foreground"
                  aria-label="Clear search"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>

          {/* Font options list */}
          <div className="overflow-y-auto flex-1 p-1 scrollbar-thin">
            {filteredCategories.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-foreground">
                No fonts found for &ldquo;{searchQuery}&rdquo;
              </div>
            ) : (
              filteredCategories.map((cat) => (
                <div key={cat.label} className="mb-2 last:mb-0">
                  <div className="px-2.5 py-1 text-[10px] font-bold text-muted-foreground uppercase tracking-wider sticky top-0 bg-popover/90 backdrop-blur-xs">
                    {cat.label}
                  </div>
                  <div className="space-y-0.5">
                    {cat.fonts.map((f) => {
                      const isSelected = f.value === value;
                      return (
                        <button
                          key={f.value}
                          type="button"
                          onClick={() => handleSelect(f)}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors text-left ${
                            isSelected
                              ? "bg-primary/10 text-primary font-semibold"
                              : "text-foreground hover:bg-muted"
                          }`}
                        >
                          <span
                            className="text-sm truncate"
                            style={{ fontFamily: `"${f.value}", sans-serif` }}
                          >
                            {f.label}
                          </span>
                          {isSelected && <Check size={14} className="shrink-0 text-primary ml-2" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer count indicator */}
          <div className="px-3 py-1.5 border-t border-border bg-muted/20 text-[10px] text-muted-foreground flex justify-between items-center">
            <span>{totalMatches} font{totalMatches === 1 ? "" : "s"}</span>
            <span className="opacity-70">Live Preview</span>
          </div>
        </div>
      )}
    </div>
  );
}
