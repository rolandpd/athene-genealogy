import { Notice, TFile, moment, normalizePath, type App } from 'obsidian';
import type { AthenePluginSettings } from '../types';
import { t } from '../i18n';
import { exportBlockers } from './report';
import { runVaultChecks } from './reportCommand';
import { readGedcomIndividuals } from './gedcomReader';
import { writeGedcom } from './writer';
import { type GedcomHeader, headerFromNote } from './header';
import { exportFileName } from './exportFiles';

/** Kopfdaten aus der Notiz der Referenzquelle (`id` = Einstellung „Referenzquelle“, z. B. S00239). */
async function readHeader(app: App, source: string): Promise<GedcomHeader | undefined> {
	if (!source) return undefined;
	const file = app.vault.getMarkdownFiles().find(f => app.metadataCache.getFileCache(f)?.frontmatter?.['id'] === source);
	if (!(file instanceof TFile)) return undefined;
	const cache = app.metadataCache.getFileCache(file);
	const text = await app.vault.cachedRead(file);
	const body = cache?.frontmatterPosition ? text.slice(cache.frontmatterPosition.end.offset) : text;
	return headerFromNote(cache?.frontmatter, body);
}

/**
 * Schreibt den GEDCOM-Export in den Exportordner.
 * Bricht ab, solange der Prüfbericht Export-Hindernisse meldet.
 */
export async function exportGedcom(app: App, settings: AthenePluginSettings, version: string): Promise<void> {
	const { result } = await runVaultChecks(app, settings);
	const blockers = exportBlockers(result).filter(([, n]) => n > 0);
	if (blockers.length) {
		new Notice(t('gedcom.exportBlocked', { list: blockers.map(([k, n]) => `${k}: ${n}`).join(', ') }), 10000);
		return;
	}

	const { text, persons, families, estimatedDeaths } = writeGedcom(result, {
		created: new Date(),
		version,
		submitter: settings.gedcomSubmitter,
		header: await readHeader(app, settings.gedcomReferenceSource),
	});

	// Gegenprobe: jede GEDBAS-Person (außer Datenschutz/Lebend-Regel) muss mit allen ihren UIDs wieder im Export stehen
	const exportedUids = new Set(readGedcomIndividuals(text).flatMap(i => i.uids));
	const lost = (result.reference?.matches ?? []).filter(m => {
		if (!m.person || !result.scope.included.has(m.person)) return false;
		const own = result.model.persons.get(m.person)?.uuid?.toLowerCase();
		const uids = m.individual.uids.length ? m.individual.uids : own ? [own] : [];
		return !uids.length || uids.some(u => !exportedUids.has(u));
	});

	const folder = normalizePath(settings.gedcomExportFolder || '/');
	if (folder !== '/' && !app.vault.getAbstractFileByPath(folder)) await app.vault.createFolder(folder);
	const path = normalizePath(`${folder === '/' ? '' : folder + '/'}${exportFileName(moment().format('YYYY-MM-DD'))}`);
	await app.vault.adapter.write(path, text);
	new Notice(t('gedcom.exported', { path, persons, families, estimated: estimatedDeaths, lost: lost.length }), 10000);
}
