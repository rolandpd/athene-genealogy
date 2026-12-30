import { describe, expect, it } from 'vitest';
import { runChecks } from './checks';
import { readGedcomIndividuals } from './gedcomReader';
import type { VaultEvent, VaultModel, VaultPerson } from './model';
import { citationPage, dateLinkToGedcom, line, marriedSurnames, nameParts, writeGedcom } from './writer';

describe('dateLinkToGedcom', () => {
	it.each([
		['[[1774-10-10|10.10.1774]]', '10 OCT 1774'],
		['[[1774-10|10.1774]]', 'OCT 1774'],
		['[[1774-11|Nov. 1774]]', 'NOV 1774'],
		['[[1774|1774]]', '1774'],
		['[[1774|1774~]]', 'ABT 1774'],
		['[[1774|1774?]]', 'EST 1774'],
		['[[1774-10-10|10.10.1774~]]', 'ABT 10 OCT 1774'],
		['[[1774|../1774]]', 'BEF 1774'],
		['[[1774|../1774?]]', 'BEF 1774'],
		['[[1774|vor 1774]]', 'BEF 1774'],
		['[[1774|1774/..]]', 'AFT 1774'],
		['[[1774|1774/1779]]', 'BET 1774 AND 1779'],
		['[[1774-10-10|../10.10.1774]]', 'BEF 10 OCT 1774'],
		// GEDCOM-7-Anzeige (seit #1): unverändert
		['[[1774-10-10|ABT 10 OCT 1774]]', 'ABT 10 OCT 1774'],
		['[[1887|BEF 1887]]', 'BEF 1887'],
		['[[1774|EST 1774]]', 'EST 1774'],
		['[[1901|CAL 1901]]', 'CAL 1901'],
		['[[1636|FROM 1636 TO 1950]]', 'FROM 1636 TO 1950'],
		['[[1820|BET 1820 AND 1830]]', 'BET 1820 AND 1830'],
		['[[2026-04-13]]', '13 APR 2026'],
	])('%s → %s', (raw, expected) => {
		expect(dateLinkToGedcom(raw)).toBe(expected);
	});

	it('ignoriert leere und unbekannte Werte', () => {
		expect(dateLinkToGedcom(undefined)).toBeUndefined();
		expect(dateLinkToGedcom('XXXX-10-10')).toBeUndefined();
	});
});

describe('Namen', () => {
	it('zerlegt den Dateinamen', () => {
		expect(nameParts('Wiedenbauer, Maria Anna I0301')).toEqual({ given: 'Maria Anna', surname: 'Wiedenbauer' });
		expect(nameParts('Bunk, Anselm i0762')).toEqual({ given: 'Anselm', surname: 'Bunk' });
	});

	it('liest Heiratsnamen aus den Aliasen', () => {
		const p: VaultPerson = { path: 'p', basename: 'Wiedenbauer, Maria Anna I0301', kekule: true, xrefs: [], aliases: ['Maria Anna Wiedenbauer', 'Maria Anna Kastner', 'I0301'] };
		expect(marriedSurnames(p)).toEqual(['Kastner']);
	});
});

describe('writeGedcom', () => {
	const v = 'Mayr, Georg I0001.md', m = 'Huber, Anna I0002.md', k = 'Mayr, Josef I0003.md', priv = 'Moser, Monika I0004.md';
	const person = (path: string, extra: Partial<VaultPerson>): VaultPerson => ({ path, basename: path.replace(/\.md$/, ''), kekule: true, xrefs: [], ...extra });
	const ev = (path: string, type: string, persons: string[], date: string | undefined, extra: Partial<VaultEvent> = {}): VaultEvent => ({ path, basename: path, type, persons, date, ...extra });
	const model: VaultModel = {
		persons: new Map([
			[v, person(v, { id: 'I0001', sex: 'M', uuid: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', xrefs: ['S00239:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'S00286:EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE'] })],
			[m, person(m, { id: 'I0002', sex: 'F', uuid: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' })],
			[k, person(k, { id: 'I0003', sex: 'M', uuid: 'cccccccccccccccccccccccccccccccccccc' })],
			[priv, person(priv, { id: 'I0004', sex: 'F', privacy: '[[Privat]]', kekule: false })],
		]),
		events: [
			ev('E1', 'Geburt', [k], '[[1850-03-01|01.03.1850]]', { father: v, mother: m, place: 'Orte/Wollishausen P0047.md', placeDetails: ['Orte/Hof P0999.md'], address: '[[Wollishausen 3 P1000|Hauptstraße 3]]' }),
			ev('E2', 'Heirat', [v, m], '[[1849|1849~]]'),
			ev('E3', 'Geburt', [v], '[[1820|1820?]]'),
			ev('E4', 'Tod', [m], '[[1890-01-02|02.01.1890]]'),
			ev('E5', 'Beruf', [v], '[[1850|1850]]', { occupation: 'Bauer' }),
			ev('E6', 'Taufe', [k], '[[1850-03-02|02.03.1850]]', { religion: 'römisch-katholisch', place: 'Orte/Hof P0999.md' }),
			ev('E7', 'Heirat', [k, priv], '[[1880|1880]]'),
			ev('E8', 'Wehrdienst', [k], '[[1870|1870]]', { privacy: '[[Sensitiv]]' }),
		],
		families: [{ path: 'F1.md', basename: 'F0001', id: 'F0001', uuid: 'dddddddddddddddddddddddddddddddddddd', father: v, mother: m }],
		places: new Map([
			['Orte/Wollishausen P0047.md', { path: 'Orte/Wollishausen P0047.md', name: 'Wollishausen', address: 'DE-86459 Wollishausen', gov: 'WOLSENJN58JI', lat: 48.32, long: 10.7 }],
			['Orte/Hof P0999.md', { path: 'Orte/Hof P0999.md', name: 'Wollishausen, Schusterhof', parent: 'Orte/Wollishausen P0047.md' }],
		]),
	};
	const r = runChecks(model, { currentYear: 2026, livingYears: 100 });
	const { text, persons, families } = writeGedcom(r, { created: new Date(2026, 10, 17), version: '0.13.0', submitter: 'Test', header: { note: 'Titel', copyright: 'CC BY 4.0', www: 'https://example.org' } });
	const lines = text.split('\r\n');

	it('schreibt Personen mit UID und lässt Privat aus', () => {
		expect(persons).toBe(3);
		expect(text).not.toContain('Moser');
		expect(readGedcomIndividuals(text).map(i => i.uid)).toEqual([
			'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', 'cccccccccccccccccccccccccccccccccccc',
		]);
	});

	it('schreibt die Kopfdaten in HEAD und SUBM', () => {
		const at = lines.indexOf('1 LANG German');
		expect(lines.slice(at, at + 6)).toEqual(['1 LANG German', '1 COPR CC BY 4.0', '1 NOTE Titel', '0 @SUBM@ SUBM', '1 NAME Test', '1 WWW https://example.org']);
	});

	it('schreibt weitere UIDs aus xrefs, jede nur einmal', () => {
		expect(readGedcomIndividuals(text)[0]?.uids).toEqual(['aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee']);
	});

	it('schreibt Familien mit Kind, Heirat und UID', () => {
		expect(families).toBe(1);
		const fam = text.slice(text.indexOf('0 @F0001@ FAM'));
		expect(fam).toContain('1 HUSB @I0001@\r\n1 WIFE @I0002@\r\n1 CHIL @I0003@\r\n1 MARR\r\n2 DATE ABT 1849');
		expect(fam).toContain('1 _UID dddddddddddddddddddddddddddddddddddd');
		expect(text).toContain('1 FAMC @F0001@\r\n2 PEDI birth');
	});

	it('schreibt den Namen der Ort-Notiz mit GOV, Koordinaten und Adresse, dazu Beruf und Konfession', () => {
		expect(text).toContain('2 PLAC Wollishausen\r\n3 _GOV WOLSENJN58JI\r\n3 MAP\r\n4 LATI N48.32\r\n4 LONG E10.7\r\n2 ADDR\r\n3 ADR1 Wollishausen, Schusterhof, Hauptstraße 3\r\n3 ADR2 Wollishausen\r\n3 POST DE-86459');
		// Ereignis nennt nur den Hof: PLAC ist trotzdem die Gemeinde
		expect(text).toMatch(/1 CHR\r\n2 DATE 2 MAR 1850\r\n2 PLAC Wollishausen\r\n3 _GOV WOLSENJN58JI[^]*?3 ADR1 Wollishausen, Schusterhof\r\n3 ADR2 Wollishausen/);
		expect(lines).toContain('1 OCCU Bauer');
		expect(lines).toContain('1 RELI römisch-katholisch');
	});

	it('lässt sensible Ereignisse aus und schätzt fehlende Sterbedaten', () => {
		expect(text).not.toContain('Wehrdienst');
		const georg = text.slice(text.indexOf('0 @I0001@'), text.indexOf('0 @I0002@'));
		expect(georg).toContain('1 DEAT\r\n2 DATE BEF 1920');
	});
});

describe('writeGedcom: Freitext-Orte, sonstige Ereignisse, Wohnort', () => {
	const p = 'Domagalski, Karol I0015.md';
	const model: VaultModel = {
		persons: new Map([[p, { path: p, basename: 'Domagalski, Karol I0015', id: 'I0015', kekule: true, xrefs: [], sex: 'M', uuid: 'eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee' }]]),
		events: [
			{ path: 'E1', basename: 'E1', type: 'Geburt', persons: [p], date: '[[1922-09-17|17.09.1922]]' },
			{ path: 'E2', basename: 'E2', type: 'Inhaftierung', persons: [p], date: '[[1943-10-23|23.10.1943]]', placeText: 'KL Buchenwald (bei Weimar)', description: 'Häftlings-Nr. 30219' },
			{ path: 'E3', basename: 'E3', type: 'Sonstiges', persons: [p], date: '[[1945-04-02|02.04.1945]]', placeText: 'KL Mittelbau (Dora)', description: 'Befreiung aus KL Mittelbau' },
			{ path: 'E4', basename: 'E4', type: 'Wohnort', persons: [p], date: '[[1945-07-09|09.07.1945]]', placeText: 'Kempten (Allgäu)', description: 'DP Assembly Center Kempten (vgl. [[C01386]])' },
			{ path: 'E5', basename: 'E5', type: 'Grundbesitz', persons: [p], date: '[[1950|1950]]' },
			{ path: 'E6', basename: 'E6', type: 'Tod', persons: [p], date: '[[1996-04-22|22.04.1996]]' },
		],
		families: [],
		places: new Map(),
	};
	const { text } = writeGedcom(runChecks(model, { currentYear: 2026, livingYears: 100 }), { created: new Date(2026, 10, 19), version: 'test' });

	it('schreibt Freitext-Orte und die Beschreibung bei EVEN', () => {
		expect(text).toContain('1 EVEN Häftlings-Nr. 30219\r\n2 TYPE Inhaftierung\r\n2 DATE 23 OCT 1943\r\n2 PLAC KL Buchenwald (bei Weimar)');
		expect(text).toContain('1 EVEN Befreiung aus KL Mittelbau\r\n2 TYPE Ereignis\r\n2 DATE 2 APR 1945\r\n2 PLAC KL Mittelbau (Dora)');
	});

	it('schreibt beim Wohnort die Beschreibung als Adresse und Grundbesitz auch ohne Wert', () => {
		expect(text).toContain('1 RESI\r\n2 DATE 9 JUL 1945\r\n2 PLAC Kempten (Allgäu)\r\n2 ADDR\r\n3 ADR1 DP Assembly Center Kempten (vgl. C01386)');
		expect(text).toContain('1 PROP Grundbesitz\r\n2 DATE 1950');
	});
});

describe('writeGedcom: Zuordnung über die Typ-Notizen', () => {
	const v = 'Mayr, Georg I0001.md', m = 'Huber, Anna I0002.md', k = 'Mayr, Josef I0003.md';
	const pers = (path: string, sex: string, id: string) => ({ path, basename: path.replace(/\.md$/, ''), id, kekule: true, xrefs: [], sex });
	const model: VaultModel = {
		persons: new Map([[v, pers(v, 'M', 'I0001')], [m, pers(m, 'F', 'I0002')], [k, pers(k, 'M', 'I0003')]]),
		events: [
			{ path: 'E1', basename: 'E1', type: 'Taufe', persons: [k], date: '[[1850-03-02|02.03.1850]]', father: v, mother: m, religion: 'römisch-katholisch' },
			{ path: 'E2', basename: 'E2', type: 'Priesterweihe', persons: [k], date: '[[1875|1875]]' },
			{ path: 'E3', basename: 'E3', type: 'Mitgliedschaft', persons: [k], date: '[[1880|1880]]', fields: { Organisation: 'Kolpingverein' } },
			{ path: 'E4', basename: 'E4', type: 'Verlobung', persons: [v, m], date: '[[1848|1848]]' },
			{ path: 'E5', basename: 'E5', type: 'Stand', persons: [m], date: '[[1849|1849]]', fields: { Stand: 'Bauerstochter' } },
			{ path: 'E6', basename: 'E6', type: 'Geburt', persons: [k], date: '[[1850-03-01|01.03.1850]]', father: v, mother: m },
			{ path: 'E7', basename: 'E7', type: 'Tod', persons: [v, m, k], date: '[[1900|1900]]' },
		],
		families: [{ path: 'F1.md', basename: 'F0001', id: 'F0001', uuid: 'dddddddddddddddddddddddddddddddddddd', father: v, mother: m }],
		places: new Map(),
		eventTypes: new Map([['Stand', { gedcom: 'OCCU', gedcomValue: ['Stand'] }]]),
	};
	const { text } = writeGedcom(runChecks(model, { currentYear: 2026, livingYears: 100 }), { created: new Date(2026, 10, 19), version: 'test' });

	it('nutzt eigene Tags (ORDN), Konfession an der Taufe und FACT als EVEN', () => {
		expect(text).toContain('1 CHR\r\n2 DATE 2 MAR 1850\r\n2 RELI römisch-katholisch');
		expect(text).toContain('1 ORDN\r\n2 DATE 1875');
		expect(text).toContain('1 EVEN Kolpingverein\r\n2 TYPE Mitgliedschaft\r\n2 DATE 1880');
	});

	it('liest neue Typen aus den Typ-Notizen und schreibt Paar-Ereignisse an die Familie', () => {
		expect(text).toContain('1 OCCU Bauerstochter\r\n2 DATE 1849');
		expect(text.slice(text.indexOf('0 @F0001@ FAM'))).toContain('1 ENGA\r\n2 DATE 1848');
	});
});

const lines = (...l: string[]) => l.join('\r\n');

describe('writeGedcom: Quellen', () => {
	const p = 'Bayrle, Joseph I0453.md';
	const model: VaultModel = {
		persons: new Map([[p, { path: p, basename: 'Bayrle, Joseph I0453', id: 'I0453', kekule: true, xrefs: [], sex: 'M' }]]),
		events: [
			{ path: 'E1', basename: 'E1', type: 'Geburt', persons: [p], date: '[[1837-03-08|08.03.1837]]', evidence: ['C1', 'C3', 'S2'], confidence: 'Gesichert' },
			{ path: 'E2', basename: 'E2', type: 'Tod', persons: [p], evidence: ['C2'], confidence: 'Abgeleitet', note: 'Geboren 1837.' },
		],
		families: [],
		places: new Map(),
		citations: new Map([
			['C1', {
				path: 'C1', id: 'C00058', title: 'Heiratseintrag Joseph Bayrle u. Barbara Gumpp 27 NOV 1866', locator: 'S. 12, Nr. 4',
				source: 'S1', note: 'Datum sieht aus wie 27. Aug.', url: 'https://data.matricula-online.eu/x/?pg=28',
				urls: ['https://data.matricula-online.eu/x/?pg=28', 'https://data.matricula-online.eu/x/?pg=29'], date: '[[1866-11-27|27.11.1866]]',
			}],
			['C2', { path: 'C2', id: 'C00010', title: 'Person älter 100 Jahre (Regel)', source: 'S0', description: 'Ist kein Tod bekannt, gilt als verstorben, wer vor über 100 Jahren geboren ist.' }],
			['C3', { path: 'C3', id: 'C00999', source: 'S1', locator: 'S. 3' }],
		]),
		sources: new Map([
			['S1', { path: 'S1', id: 'S00237', title: 'Wolferstadt, Trauungen 12-01, 1851-1920', author: 'Katholische Pfarrei Wolferstadt', url: 'https://data.matricula-online.eu/x/', repository: 'R1' }],
			['S0', { path: 'S0', id: 'S00001', title: 'Basisregelwerk' }],
			['S2', { path: 'S2', id: 'S00300', title: 'Leben in Westendorf', author: 'Pöllmann, Christa', publication: 'Augsburg 2021', url: 'https://example.org/buch' }],
		]),
		repositories: new Map([['R1', { path: 'R1', id: 'R0059', name: 'Kirchenbücher Wolferstadt', url: 'https://data.matricula-online.eu/w/' }]]),
	};
	const { text } = writeGedcom(runChecks(model, { currentYear: 2026, livingYears: 100 }), { created: new Date(2026, 10, 19), version: 'test' });

	it('setzt PAGE aus erstem Alias und Stelle zusammen', () => {
		expect(text).toContain(lines('1 BIRT', '2 DATE 8 MAR 1837', '2 SOUR @S00237@',
			'3 PAGE Heiratseintrag Joseph Bayrle u. Barbara Gumpp 27 NOV 1866, S. 12, Nr. 4',
			'3 DATA', '4 DATE 27 NOV 1866', '4 TEXT Datum sieht aus wie 27. Aug.',
			'3 _LINK https://data.matricula-online.eu/x/?pg=28', '3 QUAY 2'));
	});

	it('nimmt ohne Alias nur die Stelle und den Link der Quelle', () => {
		expect(text).toContain(lines('2 SOUR @S00237@', '3 PAGE S. 3', '3 _LINK https://data.matricula-online.eu/x/', '3 QUAY 2'));
		expect(text).toContain(lines('2 SOUR @S00300@', '3 _LINK https://example.org/buch', '3 QUAY 2'));
	});

	it('schreibt Regeln kurz und die Erklärung in DATA.TEXT', () => {
		expect(text).toContain(lines('2 SOUR @S00001@', '3 PAGE Person älter 100 Jahre (Regel)', '3 DATA',
			'4 TEXT Ist kein Tod bekannt, gilt als verstorben, wer vor über 100 Jahren geboren ist. Geboren 1837.', '3 QUAY 1'));
	});

	it('lässt PAGE weg, wenn weder Alias noch Stelle da sind', () => {
		expect(citationPage({ path: 'C9' })).toBe('');
		expect(citationPage({ path: 'C9', locator: 'Bd. 3, S. 39' })).toBe('Bd. 3, S. 39');
	});

	it('schreibt Quellen mit AUTH und PUBL, ohne eigenen Link', () => {
		expect(text).toContain(lines('0 @S00237@ SOUR', '1 AUTH Katholische Pfarrei Wolferstadt', '1 TITL Wolferstadt, Trauungen 12-01, 1851-1920', '1 REPO @R0059@'));
		expect(text).toContain(lines('0 @S00300@ SOUR', '1 AUTH Pöllmann, Christa', '1 TITL Leben in Westendorf', '1 PUBL Augsburg 2021', ''));
		expect(text).toContain(lines('0 @R0059@ REPO', '1 NAME Kirchenbücher Wolferstadt', '1 WWW https://data.matricula-online.eu/w/'));
	});
});

describe('Lange GEDCOM-Zeilen', () => {
	it('teilt lange Werte mit CONC, ohne an Leerzeichen zu trennen', () => {
		const value = 'Regel: Hofübernahme – ' + 'Bäuerin übernimmt den Hof '.repeat(20);
		const out = line(3, 'PAGE', value).split('\r\n');
		expect(out.length).toBeGreaterThan(1);
		expect(out.every(l => new TextEncoder().encode(l).length <= 240)).toBe(true);
		expect(out.slice(1).every(l => l.startsWith('4 CONC '))).toBe(true);
		const joined = out[0]!.slice('3 PAGE '.length) + out.slice(1).map(l => l.slice('4 CONC '.length)).join('');
		expect(joined).toBe(value);
	});
});
