import { describe, expect, it } from 'vitest';
import { renderDateLink } from './DateLinkHandler';
import { gedcomShortDate } from './dateLink';

describe('gedcomShortDate', () => {
	it.each([
		['8 NOV 2026', ['2026-11-08'], false],
		['OCT 2024', ['2024-10'], false],
		['2025', ['2025'], false],
		['ABT 1774', ['~1774'], false],
		['EST 1902', ['~1902'], true],
		['CAL 3 MAR 1880', ['~1880-03-03'], true],
		['BEF 1765', ['‥1765'], false],
		['AFT 1961', ['1961‥'], false],
		['BET 1790 AND 1795', ['1790', '‥1795'], false],
		['FROM 1939 TO 12 MAY 1943', ['1939', '–1943-05-12'], false],
		['FROM 1898', ['1898–'], false],
		['TO 1823', ['–1823'], false],
	])('%s', (gedcom, parts, derived) => {
		expect(gedcomShortDate(gedcom)).toEqual({ parts, derived });
	});

	it('ignoriert Unlesbares', () => {
		expect(gedcomShortDate('ABT XYZ')).toBeNull();
		expect(gedcomShortDate('Sommer 2020')).toBeNull();
	});
});

describe('renderDateLink', () => {
	it('GEDCOM: Kurzform, Tooltip = GEDCOM-Wert', () => {
		expect(renderDateLink('1837-03-08', '8 MAR 1837')).toEqual({
			short: { parts: ['1837-03-08'], derived: false },
			tooltip: '8 MAR 1837',
		});
	});

	it('lässt alte Anzeige stehen', () => {
		expect(renderDateLink('1774', '1774~')).toEqual({ tooltip: 'ca. 1774' });
	});

	it('ignoriert Unlesbares', () => {
		expect(renderDateLink('1774', 'ABT XYZ')).toEqual({});
	});
});
