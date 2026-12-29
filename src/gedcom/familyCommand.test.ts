import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { App } from 'obsidian';
import type { IdRegistry } from '../registry/IdRegistry';
import type { AthenePluginSettings } from '../types';
import { createMissingFamilies } from './familyCommand';

const state = vi.hoisted(() => ({
	confirms: [] as (() => Promise<void>)[],
	files: new Map<string, string>(),
}));

vi.mock('obsidian', () => ({
	Notice: class {},
	TFile: class {},
	Modal: class {},
	Setting: class {},
	getLanguage: () => 'de',
	moment: Object.assign(() => ({ format: () => '2026-12-29 21:36' }), { locale: () => 'de' }),
	normalizePath: (p: string) => p,
}));
vi.mock('../i18n', () => ({ t: (key: string) => key }));
vi.mock('../modal/ConfirmModal', () => ({
	ConfirmModal: class {
		constructor(_app: unknown, _title: string, _message: string, _btn: string, private onConfirm: () => Promise<void>) {}
		open() { state.confirms.push(this.onConfirm); }
	},
}));
const father = 'Personen/Zw-FalDur/Durner, Josef I0908.md';
const mother = 'Personen/Zw-FalDur/Rueff, Franziska I0909.md';
vi.mock('./reportCommand', () => ({
	runVaultChecks: async () => ({
		result: {
			model: { persons: new Map([father, mother].map(p => [p, { path: p, basename: p.split('/').pop()!.replace('.md', '') }])) },
			families: { missing: state.files.size ? [] : [{ father, mother }], withoutUuid: [], incomplete: [] },
		},
	}),
}));

describe('Fehlende Familien anlegen', () => {
	beforeEach(() => { state.confirms.length = 0; state.files.clear(); });

	it('legt bei zwei gleichzeitig bestätigten Dialogen nur eine Familie an', async () => {
		let next = 1354;
		const registry = { commitNextId: async () => `F${next++}` } as unknown as IdRegistry;
		const settings = { gedcomFamilyType: 'Familie', idTypes: [{ name: 'Familie', folder: 'Familien' }] } as unknown as AthenePluginSettings;
		const app = {
			vault: {
				getAbstractFileByPath: (p: string) => (p.endsWith('.md') ? null : {}),
				create: async (path: string, content: string) => {
					await Promise.resolve();
					state.files.set(path, content);
					return { path };
				},
			},
			metadataCache: { getFileCache: () => ({ frontmatter: {} }) },
		} as unknown as App;

		await createMissingFamilies(app, registry, settings);
		await createMissingFamilies(app, registry, settings);
		expect(state.confirms).toHaveLength(2);
		await Promise.all(state.confirms.map(confirm => confirm()));

		expect([...state.files.keys()]).toEqual(['Familien/Zw-FalDur/F1354.md']);
	});
});
