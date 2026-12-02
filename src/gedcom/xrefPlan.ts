import { type CheckResult, referenceXref } from './checks';

export interface XrefUpdate {
	path: string;
	/** neue Liste für `xrefs` */
	xrefs: string[];
	/** bisheriger Eintrag derselben Quelle, falls er ersetzt oder entfernt wird */
	previous?: string;
}

/**
 * Rückabgleich: Personen, die in der Referenz stehen, bekommen `xrefs: - S00239:<uid>`.
 * Nur Zuordnungen über eine UID, damit keine unsichere Namenszuordnung festgeschrieben wird.
 *
 * `S00239:<uid>` heißt „unter dieser UID in der Referenz-DB veröffentlicht“:
 * - gesetzt wird immer die eigene `uuid`, wenn die Referenz sie führt;
 * - weitere Einträge der Quelle (z. B. eine ältere eigene UID nach dem Zusammenlegen) bleiben,
 *   solange die Referenz sie bei dieser Person noch führt; andere (alte GEDBAS-IDs) werden ersetzt;
 * - fremde UIDs (Einträge anderer Quellen) werden nie zu Einträgen dieser Quelle, auch wenn sie
 *   nach dem Upload in der Referenz stehen.
 * Personen, die nicht mehr in der Referenz stehen, verlieren den Eintrag.
 */
export function planXrefUpdates(r: CheckResult, source: string): XrefUpdate[] {
	const prefix = `${source}:`;
	const valueOf = (x: string) => x.slice(prefix.length).toLowerCase();
	const updates: XrefUpdate[] = [];

	// Eine Person kann mehreren Referenzpersonen zugeordnet sein (zusammengelegte Personen)
	const byPerson = new Map<string, NonNullable<CheckResult['reference']>['matches']>();
	for (const m of r.reference?.matches ?? []) {
		if (m.via !== 'uid' || !m.person) continue;
		byPerson.set(m.person, [...(byPerson.get(m.person) ?? []), m]);
	}

	for (const [path, matches] of byPerson) {
		const person = r.model.persons.get(path);
		if (!person) continue;
		const refUids = new Set(matches.flatMap(m => m.individual.uids));
		const same = person.xrefs.filter(x => x.startsWith(prefix));
		const keep = same.filter(x => refUids.has(valueOf(x)));
		const own = person.uuid?.toLowerCase();
		const main = own && refUids.has(own) ? `${prefix}${own}` : referenceXref(source, matches[0]!.individual);
		if (!keep.some(x => valueOf(x) === valueOf(main))) keep.unshift(main);
		if (keep.length === same.length && keep.every(x => same.includes(x))) continue;
		updates.push({
			path,
			xrefs: [...person.xrefs.filter(x => !x.startsWith(prefix)), ...keep],
			previous: same.find(x => !keep.includes(x)),
		});
	}
	for (const path of r.reference?.staleRef ?? []) {
		const person = r.model.persons.get(path);
		if (!person) continue;
		updates.push({
			path,
			xrefs: person.xrefs.filter(x => !x.startsWith(prefix)),
			previous: person.xrefs.find(x => x.startsWith(prefix)),
		});
	}
	return updates;
}
