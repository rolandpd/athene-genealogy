/**
 * Kopfdaten der eigenen Datenbank für den GEDCOM-Export, gepflegt in der Notiz der
 * Referenzquelle (S00239): `Titel`, `Lizenz`, `Webseite` als Properties, die Beschreibung
 * als Abschnitt `## Beschreibung` im Text.
 */
export interface GedcomHeader {
	/** HEAD.NOTE: Titel und Beschreibung */
	note?: string;
	/** HEAD.COPR */
	copyright?: string;
	/** SUBM.WWW */
	www?: string;
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

/** Text des Abschnitts `## <heading>` bis zur nächsten Überschrift gleicher oder höherer Ebene. */
export function sectionText(body: string, heading: string): string | undefined {
	const lines = body.split(/\r?\n/);
	const start = lines.findIndex(l => new RegExp(`^##\\s+${heading}\\s*$`, 'i').test(l));
	if (start < 0) return undefined;
	const end = lines.findIndex((l, i) => i > start && /^#{1,2}\s/.test(l));
	const text = lines.slice(start + 1, end < 0 ? undefined : end).join('\n')
		.replace(/!\[\[[^\]]*\]\]/g, '')
		.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
		.replace(/\[\[([^\]]+)\]\]/g, '$1')
		.replace(/\n{3,}/g, '\n\n')
		.trim();
	return text || undefined;
}

export function headerFromNote(frontmatter: Record<string, unknown> | undefined, body: string): GedcomHeader {
	const title = str(frontmatter?.['Titel']);
	const description = sectionText(body, 'Beschreibung');
	const note = [title, description].filter(Boolean).join('\n\n') || undefined;
	return { note, copyright: str(frontmatter?.['Lizenz']), www: str(frontmatter?.['Webseite']) };
}
