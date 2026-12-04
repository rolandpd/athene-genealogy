/** Dateiname des GEDCOM-Exports: `YYYY-MM-DD-athene-export.ged`. */
export const EXPORT_SUFFIX = '-athene-export.ged';
const EXPORT_NAME = /(^|\/)\d{4}-\d{2}-\d{2}-athene-export\.ged$/;

export const exportFileName = (date: string): string => `${date}${EXPORT_SUFFIX}`;

/**
 * Neuester eigener Export aus einer Dateiliste (Vault-Pfade).
 * Dient als Referenz für den Abgleich, wenn keine Referenz-GEDCOM eingestellt ist:
 * GEDBAS behält die `_UID`, der letzte hochgeladene Export entspricht also dem Stand dort.
 */
export function latestExport(paths: string[]): string | undefined {
	return paths.filter(p => EXPORT_NAME.test(p)).sort((a, b) => a.split('/').pop()!.localeCompare(b.split('/').pop()!)).at(-1);
}
