import { isThemeId, type ThemeId } from "./themes";

/** A gallery link selects only a design, never the visitor's résumé text. */
export function designFromSearch(search: string): ThemeId | null {
  const values = new URLSearchParams(search).getAll("design");
  return values.length === 1 && isThemeId(values[0]) ? values[0] : null;
}
