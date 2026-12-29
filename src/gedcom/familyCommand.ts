import { Notice, TFile, moment, normalizePath, type App } from 'obsidian';
import type { IdRegistry } from '../registry/IdRegistry';
import type { AthenePluginSettings } from '../types';
import { t } from '../i18n';
import { ConfirmModal } from '../modal/ConfirmModal';
import { renderFamilyNote, stillMissing } from './family';
import { runVaultChecks } from './reportCommand';
import { createUid, isValidUid } from './uid';

/** Bestätigte Läufe nacheinander, damit zwei offene Dialoge nicht dieselbe Familie anlegen */
let queue: Promise<void> = Promise.resolve();

function enqueue(work: () => Promise<void>): Promise<void> {
	const run = queue.then(work);
	queue = run.catch(() => undefined);
	return run;
}

/** Wartet (höchstens 3 s), bis Obsidian die neuen Notizen eingelesen hat und die nächste Prüfung sie sieht. */
async function waitForCache(app: App, files: TFile[]): Promise<void> {
	for (let i = 0; i < 30 && files.some(f => !app.metadataCache.getFileCache(f)?.frontmatter); i++) {
		await new Promise(resolve => window.setTimeout(resolve, 100));
	}
}

/**
 * Legt für alle Elternpaare im Export-Umfang fehlende Familien-Datensätze an
 * und ergänzt vorhandenen Familien eine UID. Fragt vorher nach.
 */
export async function createMissingFamilies(app: App, registry: IdRegistry, settings: AthenePluginSettings): Promise<void> {
	const config = settings.idTypes.find(type => type.name === settings.gedcomFamilyType);
	if (!config) {
		new Notice(t('family.typeMissing', { name: settings.gedcomFamilyType }));
		return;
	}
	const { result } = await runVaultChecks(app, settings);
	const missing = result.families.missing;
	const withoutUuid = result.families.withoutUuid;
	const incomplete = result.families.incomplete;
	if (missing.length === 0 && withoutUuid.length === 0 && incomplete.length === 0) {
		new Notice(t('family.nothingToDo'));
		return;
	}

	new ConfirmModal(
		app,
		t('family.confirm.title'),
		t('family.confirm.message', { missing: missing.length, complete: incomplete.length, uuid: withoutUuid.length }),
		t('family.confirm.btnConfirm'),
		() => enqueue(async () => {
			// Neu prüfen: seit der Rückfrage kann sich der Vault geändert haben
			const { result: now } = await runVaultChecks(app, settings);
			const model = now.model;
			const open = stillMissing(missing, now.families.missing);
			const toComplete = now.families.incomplete.filter(f => incomplete.some(c => c.family === f.family));
			const toIdentify = now.families.withoutUuid.filter(p => withoutUuid.includes(p));
			if (open.length === 0 && toComplete.length === 0 && toIdentify.length === 0) {
				new Notice(t('family.nothingToDo'));
				return;
			}
			const createdFiles: TFile[] = [];
			const created = moment().format('YYYY-MM-DD HH:mm');
			for (const pair of open) {
				const id = await registry.commitNextId(config);
				const note = renderFamilyNote(
					id,
					createUid(),
					created,
					pair.father ? model.persons.get(pair.father) : undefined,
					pair.mother ? model.persons.get(pair.mother) : undefined,
					normalizePath(config.folder),
				);
				if (!app.vault.getAbstractFileByPath(note.folder)) await app.vault.createFolder(note.folder);
				if (app.vault.getAbstractFileByPath(note.path)) continue;
				createdFiles.push(await app.vault.create(note.path, note.content));
			}
			const basename = (p: string) => model.persons.get(p)?.basename ?? p;
			for (const fix of toComplete) {
				const file = app.vault.getAbstractFileByPath(fix.family);
				if (!(file instanceof TFile)) continue;
				await app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
					if (!fm['Vater']) fm['Vater'] = `[[${basename(fix.father)}]]`;
					if (!fm['Mutter']) fm['Mutter'] = `[[${basename(fix.mother)}]]`;
				});
			}
			let uids = 0;
			for (const path of toIdentify) {
				const file = app.vault.getAbstractFileByPath(path);
				if (!(file instanceof TFile)) continue;
				await app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
					if (!isValidUid(fm['uuid'])) {
						fm['uuid'] = createUid();
						uids++;
					}
				});
			}
			await waitForCache(app, createdFiles);
			new Notice(t('family.done', { created: createdFiles.length, complete: toComplete.length, uuid: uids }));
		}),
	).open();
}
