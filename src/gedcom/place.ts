import type { VaultPlace } from './model';

type Places = Map<string, VaultPlace> | undefined;

/**
 * Orts-Regel: Hat eine Ort-Notiz selbst einen `Ort` (Hof, Kirche, Friedhof), zählt dieser.
 * Folgt der Kette bis zum obersten Ort; Selbstverweise, Schleifen und tote Links beenden sie.
 */
export function mainPlace(places: Places, path: string | undefined): VaultPlace | undefined {
	let place = path ? places?.get(path) : undefined;
	const seen = new Set<string>();
	while (place?.parent && !seen.has(place.path)) {
		seen.add(place.path);
		const parent = places?.get(place.parent);
		if (!parent || seen.has(parent.path)) break;
		place = parent;
	}
	return place;
}

/**
 * Orte eines Ereignisses → Gemeinde und genauere Angaben. Der erste Ort bestimmt die Gemeinde.
 * Alles andere bleibt als genauere Angabe erhalten, auch wenn es in einer anderen Gemeinde liegt.
 */
export function resolvePlaces(places: Places, paths: (string | undefined)[]): { main?: VaultPlace; details: VaultPlace[] } {
	const main = mainPlace(places, paths[0]);
	const details = [...new Set(paths)]
		.map(p => (p ? places?.get(p) : undefined))
		.filter((p): p is VaultPlace => !!p && p !== main);
	return { main, details };
}
