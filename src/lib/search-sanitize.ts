/**
 * Sanitizes user search input before interpolating into PostgREST .or() filters
 * so commas, parentheses, or wildcards cannot alter filter clauses.
 */
export function sanitizePostgrestSearchTerm(raw: string): string {
  return raw
    .replace(/[,()*%\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}
