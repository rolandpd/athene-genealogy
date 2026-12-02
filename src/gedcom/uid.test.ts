import { describe, expect, it } from 'vitest';
import { createUid, isValidUid, personUids, uidChecksum } from './uid';
import { checkUids } from './checks';
import type { VaultModel, VaultPerson } from './model';

describe('UID', () => {
	it('erzeugt 36 Hex-Zeichen mit Prüfsumme', () => {
		const uid = createUid();
		expect(uid).toMatch(/^[0-9a-f]{36}$/);
		expect(uid.slice(32)).toBe(uidChecksum(uid.slice(0, 32)));
		expect(uid[12]).toBe('4');
	});

	it('erzeugt verschiedene UIDs', () => {
		expect(new Set(Array.from({ length: 100 }, () => createUid())).size).toBe(100);
	});

	it('berechnet die Prüfsumme deterministisch', () => {
		const zero = new Uint8Array(16);
		expect(createUid(() => zero).slice(32)).toBe(uidChecksum('00000000000040008000000000000000'));
		expect(uidChecksum('ff'.repeat(16))).toBe('f078');
	});

	it('akzeptiert vorhandene UIDs ohne PAF-Prüfsumme', () => {
		expect(isValidUid('5b64fdb391c32f387546aae3f709e7b927ea')).toBe(true);
		expect(isValidUid('CF502118DB07F43B795D3F4923BDE5DE')).toBe(true);
		expect(isValidUid('5b64-fdb3')).toBe(false);
		expect(isValidUid(undefined)).toBe(false);
		expect(isValidUid(42)).toBe(false);
	});

	it('findet doppelte und ungültige UIDs', () => {
		const p = (path: string, uuid?: string): [string, VaultPerson] => [path, { path, basename: path, kekule: false, xrefs: [], uuid }];
		const model: VaultModel = {
			persons: new Map([p('a', 'df1621d5fa7d9408553ade253ce269184089'), p('b', 'DF1621D5FA7D9408553ADE253CE269184089'), p('c', 'xyz'), p('d')]),
			events: [],
			families: [],
		};
		expect(checkUids(model)).toEqual({ duplicateUids: [['a', 'b']], invalidUids: ['c'] });
	});

	it('findet dieselbe UID in uuid und xrefs zweier Personen', () => {
		const anita = '1FEB25D4AF2844FAACC437C0B05DED148D68';
		const model: VaultModel = {
			persons: new Map<string, VaultPerson>([
				['a', { path: 'a', basename: 'a', kekule: false, xrefs: [], uuid: anita.toLowerCase() }],
				['b', { path: 'b', basename: 'b', kekule: false, xrefs: [`S00286:${anita}`], uuid: 'df1621d5fa7d9408553ade253ce269184089' }],
				['c', { path: 'c', basename: 'c', kekule: false, xrefs: [`S00239:${anita.toLowerCase()}`, `S00286:${anita}`], uuid: anita }],
			]),
			events: [],
			families: [],
		};
		expect(checkUids(model).duplicateUids).toEqual([['a', 'b', 'c']]);
	});
});

describe('personUids', () => {
	it('sammelt uuid und UIDs aus xrefs, klein und ohne Dubletten', () => {
		expect(personUids({
			uuid: '65c8efc6758b46fda967a27a5e395d9fe401',
			xrefs: [
				'S00239:65c8efc6758b46fda967a27a5e395d9fe401',
				'S00286:21BB99D1FA5F4D638C22D981960A4FB4FAFB',
				'S00239:8d9e190655a84a74920bcd3d4416e3776055',
				'S00239:1482398462',
				'S00010:http://gov.genealogy.net/BEHGEN_W8871',
			],
		})).toEqual([
			'65c8efc6758b46fda967a27a5e395d9fe401',
			'21bb99d1fa5f4d638c22d981960a4fb4fafb',
			'8d9e190655a84a74920bcd3d4416e3776055',
		]);
	});

	it('zählt eine übernommene fremde UID nur einmal', () => {
		const uid = '1FEB25D4AF2844FAACC437C0B05DED148D68';
		expect(personUids({ uuid: uid, xrefs: [`S00286:${uid}`, `S00239:${uid.toLowerCase()}`] })).toEqual([uid.toLowerCase()]);
	});
});
