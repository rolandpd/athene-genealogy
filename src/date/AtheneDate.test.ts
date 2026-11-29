import { describe, expect, it } from 'vitest';
import { AtheneDate } from './AtheneDate';

// ── parse() ───────────────────────────────────────────────────────────────────

describe('AtheneDate.parse', () => {
	it('returns null for empty string', () => {
		expect(AtheneDate.parse('')).toBeNull();
	});

	it('returns null for invalid input', () => {
		expect(AtheneDate.parse('not-a-date')).toBeNull();
		expect(AtheneDate.parse('99999-99-99')).toBeNull();
	});

	it('parses a full date (YYYY-MM-DD)', () => {
		const d = AtheneDate.parse('1897-06-23');
		expect(d).not.toBeNull();
		expect(d!.isoDate).toBe('1897-06-23');
		expect(d!.precision).toBe('DATE');
	});

	it('parses a year-month (YYYY-MM)', () => {
		const d = AtheneDate.parse('1897-06');
		expect(d!.isoDate).toBe('1897-06');
		expect(d!.precision).toBe('MONTH');
	});

	it('parses a year-only (YYYY)', () => {
		const d = AtheneDate.parse('1897');
		expect(d!.isoDate).toBe('1897');
		expect(d!.precision).toBe('YEAR');
	});

	it('sets APPROXIMATE qualifier from EDTF ~', () => {
		const d = AtheneDate.parse('1897~');
		expect(d!.hasQualifier('APPROXIMATE')).toBe(true);
		expect(d!.hasQualifier('UNCERTAIN')).toBe(false);
	});

	it('sets UNCERTAIN qualifier from EDTF ?', () => {
		const d = AtheneDate.parse('1897?');
		expect(d!.hasQualifier('UNCERTAIN')).toBe(true);
		expect(d!.hasQualifier('APPROXIMATE')).toBe(false);
	});

	it('sets both APPROXIMATE and UNCERTAIN from EDTF %', () => {
		const d = AtheneDate.parse('1897%');
		expect(d!.hasQualifier('APPROXIMATE')).toBe(true);
		expect(d!.hasQualifier('UNCERTAIN')).toBe(true);
	});

	it('sets BEFORE from open interval ../X', () => {
		const d = AtheneDate.parse('../1897');
		expect(d!.hasQualifier('BEFORE')).toBe(true);
		expect(d!.hasQualifier('AFTER')).toBe(false);
	});

	it('sets AFTER from open interval X/..', () => {
		const d = AtheneDate.parse('1897/..');
		expect(d!.hasQualifier('AFTER')).toBe(true);
		expect(d!.hasQualifier('BEFORE')).toBe(false);
	});

	it('parses a closed interval X/Y', () => {
		const d = AtheneDate.parse('1890/1897');
		expect(d!.isInterval).toBe(true);
		expect(d!.hasQualifier('BEFORE')).toBe(false);
		expect(d!.hasQualifier('AFTER')).toBe(false);
	});

	it('accepts extra qualifiers CALCULATED and ESTIMATED', () => {
		const d = AtheneDate.parse('1897', ['CALCULATED']);
		expect(d!.hasQualifier('CALCULATED')).toBe(true);

		const e = AtheneDate.parse('1897', ['ESTIMATED']);
		expect(e!.hasQualifier('ESTIMATED')).toBe(true);
	});
});

// ── withQualifier() ───────────────────────────────────────────────────────────

describe('AtheneDate.withQualifier', () => {
	it('returns a new instance (immutable)', () => {
		const a = AtheneDate.parse('1897')!;
		const b = a.withQualifier('CALCULATED');
		expect(a.hasQualifier('CALCULATED')).toBe(false);
		expect(b.hasQualifier('CALCULATED')).toBe(true);
	});

	it('preserves existing qualifiers', () => {
		const a = AtheneDate.parse('1897~')!;
		const b = a.withQualifier('ESTIMATED');
		expect(b.hasQualifier('APPROXIMATE')).toBe(true);
		expect(b.hasQualifier('ESTIMATED')).toBe(true);
	});
});

// ── toDisplay() ───────────────────────────────────────────────────────────────

describe('AtheneDate.toDisplay', () => {
	it('formats a full date in German', () => {
		expect(AtheneDate.parse('1897-06-23')!.toDisplay()).toBe('23. Juni 1897');
	});

	it('formats month+year', () => {
		expect(AtheneDate.parse('1897-06')!.toDisplay()).toBe('Juni 1897');
	});

	it('formats year only', () => {
		expect(AtheneDate.parse('1897')!.toDisplay()).toBe('1897');
	});

	it('prefixes "ca. " for APPROXIMATE', () => {
		expect(AtheneDate.parse('1897~')!.toDisplay()).toBe('ca. 1897');
	});

	it('prefixes "ber. " for CALCULATED', () => {
		expect(AtheneDate.parse('1897', ['CALCULATED'])!.toDisplay()).toBe('ber. 1897');
	});

	it('prefixes "gesch. " for ESTIMATED', () => {
		expect(AtheneDate.parse('1897', ['ESTIMATED'])!.toDisplay()).toBe('gesch. 1897');
	});

	it('appends "?" for plain UNCERTAIN', () => {
		expect(AtheneDate.parse('1897?')!.toDisplay()).toBe('1897?');
	});

	it('does not append "?" when APPROXIMATE covers UNCERTAIN', () => {
		expect(AtheneDate.parse('1897%')!.toDisplay()).toBe('ca. 1897');
	});

	it('formats BEFORE interval as "vor X"', () => {
		expect(AtheneDate.parse('../1897')!.toDisplay()).toBe('vor 1897');
	});

	it('formats AFTER interval as "nach X"', () => {
		expect(AtheneDate.parse('1897/..')!.toDisplay()).toBe('nach 1897');
	});

	it('formats closed interval with en-dash', () => {
		expect(AtheneDate.parse('1890/1897')!.toDisplay()).toBe('1890–1897');
	});

	it('formats closed interval with full dates', () => {
		expect(AtheneDate.parse('1890-03-01/1897-06-23')!.toDisplay())
			.toBe('1. März 1890–23. Juni 1897');
	});
});

// ── toGedcom55() ──────────────────────────────────────────────────────────────

describe('AtheneDate.toGedcom55', () => {
	it('converts a full date', () => {
		expect(AtheneDate.parse('1897-06-23')!.toGedcom55()).toBe('23 JUN 1897');
	});

	it('converts a year-month', () => {
		expect(AtheneDate.parse('1897-06')!.toGedcom55()).toBe('JUN 1897');
	});

	it('converts year only', () => {
		expect(AtheneDate.parse('1897')!.toGedcom55()).toBe('1897');
	});

	it('uses ABT for APPROXIMATE', () => {
		expect(AtheneDate.parse('1897~')!.toGedcom55()).toBe('ABT 1897');
	});

	it('uses CAL for CALCULATED', () => {
		expect(AtheneDate.parse('1897', ['CALCULATED'])!.toGedcom55()).toBe('CAL 1897');
	});

	it('uses EST for ESTIMATED', () => {
		expect(AtheneDate.parse('1897', ['ESTIMATED'])!.toGedcom55()).toBe('EST 1897');
	});

	it('uses EST for plain UNCERTAIN', () => {
		expect(AtheneDate.parse('1897?')!.toGedcom55()).toBe('EST 1897');
	});

	it('uses BEF for BEFORE', () => {
		expect(AtheneDate.parse('../1897')!.toGedcom55()).toBe('BEF 1897');
	});

	it('uses AFT for AFTER', () => {
		expect(AtheneDate.parse('1897/..')!.toGedcom55()).toBe('AFT 1897');
	});

	it('uses BET...AND for closed interval', () => {
		expect(AtheneDate.parse('1890/1897')!.toGedcom55()).toBe('BET 1890 AND 1897');
	});
});

// ── toGedcom7() ───────────────────────────────────────────────────────────────

describe('AtheneDate.toGedcom7', () => {
	it('passes through plain EDTF strings unchanged', () => {
		expect(AtheneDate.parse('1897-06-23')!.toGedcom7()).toBe('1897-06-23');
		expect(AtheneDate.parse('1897~')!.toGedcom7()).toBe('1897~');
		expect(AtheneDate.parse('../1897')!.toGedcom7()).toBe('../1897');
	});

	it('prefixes CAL for CALCULATED', () => {
		expect(AtheneDate.parse('1897', ['CALCULATED'])!.toGedcom7()).toBe('CAL 1897');
	});

	it('prefixes EST for ESTIMATED', () => {
		expect(AtheneDate.parse('1897', ['ESTIMATED'])!.toGedcom7()).toBe('EST 1897');
	});
});

// ── toSortKey() ───────────────────────────────────────────────────────────────

describe('AtheneDate.toSortKey', () => {
	it('returns ISO date for an exact full date', () => {
		expect(AtheneDate.parse('1897-06-23')!.toSortKey()).toBe('1897-06-23');
	});

	it('returns Jan 1 for a year', () => {
		expect(AtheneDate.parse('1897')!.toSortKey()).toBe('1897-01-01');
	});

	it('returns first of month for year-month', () => {
		expect(AtheneDate.parse('1897-06')!.toSortKey()).toBe('1897-06-01');
	});

	it('returns mid-year for APPROXIMATE year', () => {
		const key = AtheneDate.parse('1897~')!.toSortKey()!;
		expect(key > '1897-01-01').toBe(true);
		expect(key < '1897-12-31').toBe(true);
	});

	it('returns start of year for BEFORE (conservative early)', () => {
		expect(AtheneDate.parse('../1897')!.toSortKey()).toBe('1897-01-01');
	});

	it('returns end of year for AFTER (conservative late)', () => {
		expect(AtheneDate.parse('1897/..')!.toSortKey()).toBe('1897-12-31');
	});

	it('returns mid-year for ESTIMATED', () => {
		const key = AtheneDate.parse('1897', ['ESTIMATED'])!.toSortKey()!;
		expect(key > '1897-01-01').toBe(true);
		expect(key < '1897-12-31').toBe(true);
	});

	it('produces ascending sort order', () => {
		const dates = ['1920', '1897', '1850-03', '1920-01-01']
			.map(s => AtheneDate.parse(s)!.toSortKey()!);
		const sorted = [...dates].sort();
		expect(sorted).toEqual(['1850-03-01', '1897-01-01', '1920-01-01', '1920-01-01']);
	});
});

// ── calculateAge() ────────────────────────────────────────────────────────────

describe('AtheneDate.calculateAge', () => {
	it('returns null for invalid inputs', () => {
		expect(AtheneDate.calculateAge('', '1952-03-04')).toBeNull();
		expect(AtheneDate.calculateAge('1900-01-01', '')).toBeNull();
		expect(AtheneDate.calculateAge('not-a-date', '1952-03-04')).toBeNull();
	});

	it('returns null when event is before or on birth date', () => {
		expect(AtheneDate.calculateAge('1952-03-04', '1952-03-04')).toBeNull();
		expect(AtheneDate.calculateAge('1952-03-04', '1950-01-01')).toBeNull();
	});

	it('returns years for age >= 2 years', () => {
		expect(AtheneDate.calculateAge('1900-01-01', '1940-01-01')).toBe('40');
		expect(AtheneDate.calculateAge('1900-01-01', '1902-01-01')).toBe('2');
	});

	it('floors partial years', () => {
		// 40 years and 6 months → still "40"
		expect(AtheneDate.calculateAge('1900-01-01', '1940-07-01')).toBe('40');
	});

	it('returns months (m) for age < 24 months', () => {
		expect(AtheneDate.calculateAge('1952-01-01', '1953-02-01')).toBe('13m');
		expect(AtheneDate.calculateAge('1952-01-01', '1953-12-31')).toBe('23m');
	});

	it('returns days (d) for age < 62 days', () => {
		expect(AtheneDate.calculateAge('1952-01-01', '1952-02-10')).toBe('40d');
		expect(AtheneDate.calculateAge('1952-01-01', '1952-01-02')).toBe('1d');
	});

	it('works with year-only and year-month dates', () => {
		const age = AtheneDate.calculateAge('1900', '1940');
		expect(age).toBe('40');
		const ageM = AtheneDate.calculateAge('1950-06', '1951-09');
		expect(ageM).toBe('15m');
	});

	it('prepends ~ for approximate qualifier', () => {
		expect(AtheneDate.calculateAge('1900-01-01', '1940-01-01', '~')).toBe('~40');
	});

	it('appends ? for uncertain qualifier', () => {
		expect(AtheneDate.calculateAge('1900-01-01', '1940-01-01', '?')).toBe('40?');
	});

	it('ignores unknown qualifiers', () => {
		expect(AtheneDate.calculateAge('1900-01-01', '1940-01-01', 'X')).toBe('40');
	});
});

// ── isoDate & rawString ───────────────────────────────────────────────────────

describe('AtheneDate accessors', () => {
	it('rawString preserves the original input', () => {
		expect(AtheneDate.parse('1897~')!.rawString).toBe('1897~');
		expect(AtheneDate.parse('1890/1897')!.rawString).toBe('1890/1897');
	});

	it('isoDate for BEFORE returns the upper bound', () => {
		expect(AtheneDate.parse('../1897')!.isoDate).toBe('1897');
	});

	it('isoDate for AFTER returns the lower bound', () => {
		expect(AtheneDate.parse('1897/..')!.isoDate).toBe('1897');
	});

	it('isInterval is true for intervals, false for dates', () => {
		expect(AtheneDate.parse('1897')!.isInterval).toBe(false);
		expect(AtheneDate.parse('1890/1897')!.isInterval).toBe(true);
		expect(AtheneDate.parse('../1897')!.isInterval).toBe(true);
	});

	it('toString delegates to toDisplay', () => {
		const d = AtheneDate.parse('1897-06-23')!;
		expect(String(d)).toBe(d.toDisplay());
	});
});

// ── parseGedcom() (GEDCOM 7, Anzeige der Datumslinks seit #1) ─────────────────

describe('AtheneDate.parseGedcom', () => {
	it.each([
		['8 MAR 1837', '1837-03-08', '8. März 1837', '08.03.1837'],
		['JUN 1747', '1747-06', 'Juni 1747', '06.1747'],
		['1774', '1774', '1774', '1774'],
		['ABT 1774', '1774', 'ca. 1774', 'ca. 1774'],
		['EST 1774', '1774', 'gesch. 1774', 'gesch. 1774'],
		['CAL 1901', '1901', 'ber. 1901', 'ber. 1901'],
		['ABT 30 DEC 2005', '2005-12-30', 'ca. 30. Dez. 2005', 'ca. 30.12.2005'],
		['BEF 1887', '1887', 'vor 1887', 'vor 1887'],
		['BEF 23 OCT 1943', '1943-10-23', 'vor 23. Okt. 1943', 'vor 23.10.1943'],
		['AFT 1737', '1737', 'nach 1737', 'nach 1737'],
		['BET 1820 AND 1830', '1820', 'zw. 1820 und 1830', 'zw. 1820 und 1830'],
		['FROM 1636 TO 1950', '1636', '1636–1950', '1636–1950'],
		['FROM 4 SEP 1989 TO 20 DEC 2023', '1989-09-04', '4. Sep. 1989–20. Dez. 2023', '04.09.1989–20.12.2023'],
		['FROM 1900', '1900', 'ab 1900', 'ab 1900'],
		['TO 1900', '1900', 'bis 1900', 'bis 1900'],
	])('%s', (value, start, long, short) => {
		const d = AtheneDate.parseGedcom(value);
		expect(d).not.toBeNull();
		expect(d!.startIso).toBe(start);
		expect(d!.toDisplay()).toBe(long);
		expect(d!.toDisplay('short')).toBe(short);
		expect(d!.toGedcom55()).toBe(value);
		expect(d!.toGedcom7()).toBe(value);
		expect(d!.gedcomValue).toBe(value);
	});

	it('setzt die Qualifier', () => {
		expect(AtheneDate.parseGedcom('ABT 1774')!.hasQualifier('APPROXIMATE')).toBe(true);
		expect(AtheneDate.parseGedcom('EST 1774')!.hasQualifier('ESTIMATED')).toBe(true);
		expect(AtheneDate.parseGedcom('CAL 1774')!.hasQualifier('CALCULATED')).toBe(true);
		expect(AtheneDate.parseGedcom('BEF 1774')!.hasQualifier('BEFORE')).toBe(true);
		expect(AtheneDate.parseGedcom('AFT 1774')!.hasQualifier('AFTER')).toBe(true);
		expect(AtheneDate.parseGedcom('BET 1774 AND 1779')!.isInterval).toBe(true);
	});

	it('sortiert geschätzte Jahre in die Jahresmitte, BEF an den Anfang', () => {
		expect(AtheneDate.parseGedcom('EST 1774')!.toSortKey()).toBe('1774-07-02');
		expect(AtheneDate.parseGedcom('BEF 1774')!.toSortKey()).toBe('1774-01-01');
	});

	it.each(['', 'abt 1774', 'BEF EST 1804', '32 MAR 1837', '8 MRZ 1837', '8 1837', '25.04.1996', '1774~', 'BET 1820', 'Sommer 1681'])(
		'lehnt "%s" ab', value => {
			expect(AtheneDate.parseGedcom(value)).toBeNull();
		});

	it('parseAny liest GEDCOM 7 und EDTF', () => {
		expect(AtheneDate.parseAny('ABT 1774')!.hasQualifier('APPROXIMATE')).toBe(true);
		expect(AtheneDate.parseAny('1774~')!.hasQualifier('APPROXIMATE')).toBe(true);
		expect(AtheneDate.parseAny('1897-06-23')!.isoDate).toBe('1897-06-23');
	});

	it('calculateAge versteht GEDCOM-Daten', () => {
		expect(AtheneDate.calculateAge('8 MAR 1837', '10 MAR 1877')).toBe('40');
		expect(AtheneDate.calculateAge('EST 1837', '1877', 'EST')).toBe('~40');
	});
});
