import { describe, expect, it } from 'vitest';
import { headerFromNote, sectionText } from './header';
import { line, textLines } from './writer';

const body = [
	'',
	'Meine Datenbank: [67272](https://gedbas.genealogy.net/database/show/67272)',
	'',
	'## Beschreibung',
	'',
	'Vier Zweige aus dem [[Westendorf P0001|Augsburger Land]] und Kielce.',
	'',
	'',
	'',
	'Über Hinweise freue ich mich.',
	'',
	'### Unterpunkt bleibt drin',
	'',
	'## Verweise aus dem Vault',
	'',
	'Interna',
	'![[Referenzen.base#Belege]]',
].join('\n');

describe('Kopfdaten aus der Datenbank-Notiz', () => {
	it('liest den Abschnitt Beschreibung bis zur nächsten Überschrift, Wikilinks als Text', () => {
		expect(sectionText(body, 'Beschreibung')).toBe(
			'Vier Zweige aus dem Augsburger Land und Kielce.\n\nÜber Hinweise freue ich mich.\n\n### Unterpunkt bleibt drin',
		);
		expect(sectionText(body, 'Fehlt')).toBeUndefined();
	});

	it('setzt Titel und Beschreibung zur Notiz zusammen, Lizenz und Webseite aus Properties', () => {
		const h = headerFromNote({ Titel: 'Familien Falch und Mayr', Lizenz: 'CC BY 4.0', Webseite: 'https://example.org' }, body);
		expect(h.note?.startsWith('Familien Falch und Mayr\n\nVier Zweige')).toBe(true);
		expect(h).toMatchObject({ copyright: 'CC BY 4.0', www: 'https://example.org' });
		expect(headerFromNote(undefined, '')).toEqual({ note: undefined, copyright: undefined, www: undefined });
	});
});

describe('textLines', () => {
	it('schreibt Zeilenumbrüche als CONT und lange Zeilen mit CONC auf derselben Ebene', () => {
		const out = textLines(1, 'NOTE', `Titel\n\n${'x'.repeat(300)}`).split('\r\n');
		expect(out.slice(0, 3)).toEqual(['1 NOTE Titel', '2 CONT', expect.stringMatching(/^2 CONT x+$/)]);
		expect(out[3]).toMatch(/^2 CONC x+$/);
		expect(line(1, 'NOTE', 'kurz')).toBe('1 NOTE kurz');
	});
});
