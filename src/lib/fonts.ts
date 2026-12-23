// Centralised font catalogue — single source of truth for all components.
// Add / remove fonts here; layout.tsx loads them, selects consume them.

export interface FontOption {
  label: string;
  value: string; // must match the exact CSS font-family name
}

export interface FontCategory {
  label: string;
  fonts: FontOption[];
}

export const FONT_CATEGORIES: FontCategory[] = [
  {
    label: "✦  Professional",
    fonts: [
      { label: "Arial", value: "Arial" },
      { label: "Roboto", value: "Roboto" },
      { label: "Inter", value: "Inter" },
      { label: "Open Sans", value: "Open Sans" },
      { label: "Lato", value: "Lato" },
      { label: "Source Sans 3", value: "Source Sans 3" },
      { label: "Work Sans", value: "Work Sans" },
      { label: "DM Sans", value: "DM Sans" },
      { label: "IBM Plex Sans", value: "IBM Plex Sans" },
      { label: "Barlow", value: "Barlow" },
      { label: "Outfit", value: "Outfit" },
      { label: "Plus Jakarta Sans", value: "Plus Jakarta Sans" },
      { label: "Manrope", value: "Manrope" },
      { label: "Urbanist", value: "Urbanist" },
      { label: "Figtree", value: "Figtree" },
    ],
  },
  {
    label: "◈  Geometric / Modern",
    fonts: [
      { label: "Montserrat", value: "Montserrat" },
      { label: "Poppins", value: "Poppins" },
      { label: "Raleway", value: "Raleway" },
      { label: "Nunito", value: "Nunito" },
      { label: "Nunito Sans", value: "Nunito Sans" },
      { label: "Josefin Sans", value: "Josefin Sans" },
      { label: "Space Grotesk", value: "Space Grotesk" },
      { label: "Syne", value: "Syne" },
      { label: "Quicksand", value: "Quicksand" },
      { label: "Comfortaa", value: "Comfortaa" },
      { label: "Varela Round", value: "Varela Round" },
    ],
  },
  {
    label: "❦  Elegant / Serif",
    fonts: [
      { label: "Playfair Display", value: "Playfair Display" },
      { label: "Lora", value: "Lora" },
      { label: "Merriweather", value: "Merriweather" },
      { label: "EB Garamond", value: "EB Garamond" },
      { label: "Cormorant Garamond", value: "Cormorant Garamond" },
      { label: "Libre Baskerville", value: "Libre Baskerville" },
      { label: "Crimson Text", value: "Crimson Text" },
      { label: "Spectral", value: "Spectral" },
      { label: "Bodoni Moda", value: "Bodoni Moda" },
      { label: "Fraunces", value: "Fraunces" },
      { label: "Cardo", value: "Cardo" },
      { label: "Lancelot", value: "Lancelot" },
    ],
  },
  {
    label: "⟡  Classic / Timeless",
    fonts: [
      { label: "Times New Roman", value: "Times New Roman" },
      { label: "Georgia", value: "Georgia" },
      { label: "Libre Caslon Text", value: "Libre Caslon Text" },
      { label: "Philosopher", value: "Philosopher" },
      { label: "Alegreya", value: "Alegreya" },
      { label: "Neuton", value: "Neuton" },
      { label: "Volkhov", value: "Volkhov" },
      { label: "Vidaloka", value: "Vidaloka" },
    ],
  },
  {
    label: "✍  Handwriting / Script",
    fonts: [
      { label: "Alex Brush", value: "Alex Brush" },
      { label: "Great Vibes", value: "Great Vibes" },
      { label: "Dancing Script", value: "Dancing Script" },
      { label: "Caveat", value: "Caveat" },
      { label: "Sacramento", value: "Sacramento" },
      { label: "Allura", value: "Allura" },
      { label: "Pinyon Script", value: "Pinyon Script" },
      { label: "Satisfy", value: "Satisfy" },
      { label: "Parisienne", value: "Parisienne" },
      { label: "Tangerine", value: "Tangerine" },
      { label: "Kaushan Script", value: "Kaushan Script" },
      { label: "Marck Script", value: "Marck Script" },
      { label: "Mr Dafoe", value: "Mr Dafoe" },
      { label: "Hurricane", value: "Hurricane" },
      { label: "Italianno", value: "Italianno" },
    ],
  },
  {
    label: "★  Decorative / Display",
    fonts: [
      { label: "Cinzel", value: "Cinzel" },
      { label: "Bebas Neue", value: "Bebas Neue" },
      { label: "Oswald", value: "Oswald" },
      { label: "Abril Fatface", value: "Abril Fatface" },
      { label: "Lobster", value: "Lobster" },
      { label: "Pacifico", value: "Pacifico" },
      { label: "Permanent Marker", value: "Permanent Marker" },
      { label: "Alfa Slab One", value: "Alfa Slab One" },
      { label: "Black Ops One", value: "Black Ops One" },
      { label: "Exo 2", value: "Exo 2" },
      { label: "Orbitron", value: "Orbitron" },
      { label: "Righteous", value: "Righteous" },
      { label: "Russo One", value: "Russo One" },
      { label: "Teko", value: "Teko" },
    ],
  },
];

/** Flat list of every value — useful for Fabric.js font loading, validation, etc. */
export const ALL_FONT_VALUES = FONT_CATEGORIES.flatMap((cat) =>
  cat.fonts.map((f) => f.value)
);

/**
 * Ensures a font is fully loaded by the browser before Fabric.js renders it.
 * Uses document.fonts API.
 */
export async function loadFontForCanvas(
  fontFamily: string,
  fontWeight: string | number = "normal",
  fontStyle: string = "normal"
): Promise<boolean> {
  if (typeof window === "undefined" || !document.fonts) return true;

  const systemFonts = ["Arial", "Times New Roman", "Georgia", "Courier New", "Verdana", "Impact", "Helvetica"];
  if (systemFonts.includes(fontFamily)) return true;

  const fontSpec = `${fontStyle} ${fontWeight} 16px "${fontFamily}"`;

  try {
    if (!document.fonts.check(fontSpec)) {
      await document.fonts.load(fontSpec);
    }
    return true;
  } catch {
    try {
      await document.fonts.load(`16px "${fontFamily}"`);
      return true;
    } catch (e) {
      console.warn(`Could not load font: ${fontFamily}`, e);
      return false;
    }
  }
}

