/**
 * Substitutes {{variable}} placeholders in a template string using values from a data row.
 * Supports exact, case-insensitive, and space/underscore-normalized key matching.
 */
export function fillTemplateVars(tpl: string, row: Record<string, unknown>): string {
  if (!tpl) return "";
  return tpl.replace(/{{(.*?)}}/g, (_fullMatch, rawKey: string) => {
    const key = rawKey.trim();

    if (row[key] !== undefined && row[key] !== null) {
      return String(row[key]);
    }

    const matchedKey = Object.keys(row).find(
      (k) => k.trim().toLowerCase() === key.toLowerCase()
    );
    if (matchedKey && row[matchedKey] !== undefined && row[matchedKey] !== null) {
      return String(row[matchedKey]);
    }

    const simplifiedKey = key.toLowerCase().replace(/[\s_]/g, "");
    const matchedKeyLoose = Object.keys(row).find(
      (k) => k.trim().toLowerCase().replace(/[\s_]/g, "") === simplifiedKey
    );
    if (matchedKeyLoose && row[matchedKeyLoose] !== undefined && row[matchedKeyLoose] !== null) {
      return String(row[matchedKeyLoose]);
    }

    return "";
  });
}
