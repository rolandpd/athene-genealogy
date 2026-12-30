import { describe, expect, it } from 'vitest';
import type { VaultPlace } from './model';
import { mainPlace, resolvePlaces } from './place';

const places = new Map<string, VaultPlace>(([
	['Horgau', undefined], ['Horgauergreut', undefined],
	['Kirche Horgau', 'Horgau'], ['Hof', 'Horgauergreut'], ['Kapelle', 'Hof'],
	['Selbst', 'Selbst'], ['A', 'B'], ['B', 'A'], ['Tot', 'gibt es nicht'],
] as [string, string | undefined][]).map(([path, parent]) => [path, { path, name: path, parent }]));
const names = (...paths: (string | undefined)[]) => {
	const { main, details } = resolvePlaces(places, paths);
	return [main?.name, ...details.map(d => d.name)];
};

describe('Orts-Regel', () => {
	it('ermittelt die Gemeinde und behält Hof oder Kirche als genauere Angabe', () => {
		expect(names('Horgau')).toEqual(['Horgau']);
		expect(names('Kirche Horgau')).toEqual(['Horgau', 'Kirche Horgau']);
		expect(names('Kapelle')).toEqual(['Horgauergreut', 'Kapelle']);
	});

	it('liefert dasselbe, wenn die Gemeinde zusätzlich am Ereignis steht', () => {
		expect(names('Horgau', 'Kirche Horgau')).toEqual(['Horgau', 'Kirche Horgau']);
		expect(names('Kirche Horgau', 'Horgau')).toEqual(['Horgau', 'Kirche Horgau']);
	});

	it('lässt die ausdrücklich genannte Gemeinde stehen, wenn die Kirche woanders liegt', () => {
		expect(names('Horgauergreut', 'Kirche Horgau')).toEqual(['Horgauergreut', 'Kirche Horgau']);
	});

	it('verkraftet Selbstverweis, Schleife, toten Link und fehlenden Ort', () => {
		expect(mainPlace(places, 'Selbst')?.name).toBe('Selbst');
		expect(mainPlace(places, 'A')?.name).toBe('B');
		expect(mainPlace(places, 'Tot')?.name).toBe('Tot');
		expect(names(undefined)).toEqual([undefined]);
	});
});
