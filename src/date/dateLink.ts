import { AtheneDate, gedcomDateToIso } from './AtheneDate';

/**
 * Datumslinks im Vault: `[[ISO-Datum|Anzeige]]`. Das Linkziel ist der Sortieranker,
 * die Anzeige trägt das Datum mit Qualifier. Seit der Datumsmigration (#1) steht dort
 * ein GEDCOM-7-Datum ("ABT 1774", "BEF 10 OCT 1774", "FROM 1636 TO 1950"); in der
 * Übergangszeit wird auch die alte deutsche/EDTF-Form gelesen ("1774~", "../1774", "10.10.1774").
 */

/** Linkziel eines Datumslinks: YYYY, YYYY-MM oder YYYY-MM-DD. */
export const DATE_TARGET_RE = /^\d{4}(?:-\d{2}){0,2}$/;

/** Anzeige in GEDCOM-Schreibweise? Erkennbar an Schlüsselwort oder englischem Monat (Großbuchstaben). */
export function isGedcomDisplay(display: string): boolean {
	return /[A-Z]{3}/.test(display);
}

const MONTHS: Record<string, string> = {
	jan: '01', feb: '02', mär: '03', mrz: '03', mar: '03', apr: '04', mai: '05', may: '05', jun: '06',
	jul: '07', aug: '08', sep: '09', okt: '10', oct: '10', nov: '11', dez: '12', dec: '12',
};

/** Ein Datum aus der alten Anzeige in ISO-Form: "10.10.1774" → "1774-10-10", "Nov. 1774" → "1774-11". */
function legacyPartToIso(part: string): string | undefined {
	const s = part.trim();
	let m: RegExpMatchArray | null;
	if ((m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/))) return `${m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}`;
	if ((m = s.match(/^(\d{1,2})\.(\d{4})$/))) return `${m[2]}-${m[1]!.padStart(2, '0')}`;
	if ((m = s.match(/^([A-Za-zÄÖÜäöü]{3})[a-zäöü]*\.?\s*(\d{4})$/))) {
		const mo = MONTHS[m[1]!.toLowerCase()];
		return mo ? `${m[2]}-${mo}` : undefined;
	}
	if (DATE_TARGET_RE.test(s)) return s;
	return undefined;
}

/**
 * Alte Anzeige → EDTF. Das Linkziel liefert das Datum, die Anzeige die Qualifikation:
 * "1774~" → "1774~", "../1774" → "../1774", "1774/1779" → "1774/1779".
 */
export function legacyDisplayToEdtf(target: string, display: string): string {
	const q = display.includes('~') && display.includes('?') ? '%' : display.includes('~') ? '~' : display.includes('?') ? '?' : '';
	const clean = display.replace(/[~?%]/g, '').trim();
	if (clean.startsWith('../') || /^vor\s/i.test(clean)) return `../${legacyPartToIso(clean.replace(/^(\.\.\/|vor\s+)/i, '')) ?? target}${q}`;
	if (clean.endsWith('/..') || /^nach\s/i.test(clean)) return `${legacyPartToIso(clean.replace(/(\/\.\.$|^nach\s+)/i, '')) ?? target}${q}/..`;
	const parts = clean.split('/');
	if (parts.length === 2) {
		const [a, b] = parts.map(legacyPartToIso);
		if (a && b) return `${a}${q}/${b}${q}`;
	}
	return `${target}${q}`;
}

/**
 * Datum eines Datumslinks. GEDCOM-7-Anzeige wird 1:1 gelesen, alte Anzeige über EDTF.
 * Liefert null, wenn das Linkziel kein Datum ist oder eine GEDCOM-Anzeige nicht lesbar ist.
 */
export function dateFromLink(target: string, display?: string): AtheneDate | null {
	if (!DATE_TARGET_RE.test(target)) return null;
	const disp = (display ?? '').trim();
	if (!disp) return AtheneDate.parse(target);
	if (isGedcomDisplay(disp)) return AtheneDate.parseGedcom(disp);
	const edtf = legacyDisplayToEdtf(target, disp);
	return AtheneDate.parse(edtf) ?? AtheneDate.parse(edtf.replace(/[~?%]/g, ''));
}

/** Kurzanzeige eines GEDCOM-7-Datums in Obsidian: ISO-Teile mit knappen Zeichen für die Modifier. */
export interface ShortDate {
	/** Teile, zwischen denen umgebrochen werden darf (jeweils vor dem Trennzeichen). */
	parts: string[];
	/** Von uns abgeleitet (EST/CAL): kursiv. */
	derived: boolean;
}

/**
 * "8 NOV 2026" → 2026-11-08, "ABT|EST|CAL 1774" → ~1774 (EST/CAL kursiv),
 * "BEF 1765" → ‥1765, "AFT 1961" → 1961‥, "BET 1790 AND 1795" → 1790 | ‥1795,
 * "FROM 1939 TO 12 MAY 1943" → 1939 | –1943-05-12, "FROM 1898" → 1898–, "TO 1823" → –1823.
 * Liefert null, wenn die Anzeige kein lesbares GEDCOM-7-Datum ist.
 */
export function gedcomShortDate(display: string): ShortDate | null {
	const s = display.trim().replace(/\s+/g, ' ');
	const iso = gedcomDateToIso;
	let m: RegExpMatchArray | null;
	if ((m = s.match(/^(ABT|CAL|EST|BEF|AFT) (.+)$/))) {
		const d = iso(m[2]!);
		if (!d) return null;
		const parts = [m[1] === 'BEF' ? `‥${d}` : m[1] === 'AFT' ? `${d}‥` : `~${d}`];
		return { parts, derived: m[1] === 'EST' || m[1] === 'CAL' };
	}
	if ((m = s.match(/^BET (.+) AND (.+)$/))) {
		const a = iso(m[1]!), b = iso(m[2]!);
		return a && b ? { parts: [a, `‥${b}`], derived: false } : null;
	}
	if ((m = s.match(/^FROM (.+?)(?: TO (.+))?$/))) {
		const a = iso(m[1]!);
		if (!a) return null;
		if (!m[2]) return { parts: [`${a}–`], derived: false };
		const b = iso(m[2]);
		return b ? { parts: [a, `–${b}`], derived: false } : null;
	}
	if ((m = s.match(/^TO (.+)$/))) {
		const b = iso(m[1]!);
		return b ? { parts: [`–${b}`], derived: false } : null;
	}
	const d = iso(s);
	return d ? { parts: [d], derived: false } : null;
}
