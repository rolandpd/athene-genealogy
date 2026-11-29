import { describe, expect, it } from 'vitest';
import { dateFromLink, isGedcomDisplay } from './dateLink';

describe('dateFromLink', () => {
	it('liest GEDCOM-7-Anzeigen', () => {
		expect(dateFromLink('1887', 'BEF 1887')!.toGedcom55()).toBe('BEF 1887');
		expect(dateFromLink('1636', 'FROM 1636 TO 1950')!.toGedcom55()).toBe('FROM 1636 TO 1950');
	});

	it('liest in der Übergangszeit die alte Anzeige', () => {
		expect(dateFromLink('1887', '../1887?')!.toGedcom55()).toBe('BEF 1887');
		expect(dateFromLink('1774-10-10', '10.10.1774~')!.toGedcom55()).toBe('ABT 10 OCT 1774');
		expect(dateFromLink('1774-11', 'Nov. 1774')!.toGedcom55()).toBe('NOV 1774');
	});

	it('nimmt ohne Anzeige das Linkziel', () => {
		expect(dateFromLink('2026-04-13')!.toGedcom55()).toBe('13 APR 2026');
	});

	it('liefert null für kein Datum oder unlesbares GEDCOM', () => {
		expect(dateFromLink('Kielce P0104', 'Kielce')).toBeNull();
		expect(dateFromLink('1804', 'BEF EST 1804')).toBeNull();
	});

	it('erkennt GEDCOM-Anzeigen', () => {
		expect(isGedcomDisplay('ABT 1774')).toBe(true);
		expect(isGedcomDisplay('8 MAR 1837')).toBe(true);
		expect(isGedcomDisplay('Nov. 1774')).toBe(false);
		expect(isGedcomDisplay('1774~')).toBe(false);
	});
});
