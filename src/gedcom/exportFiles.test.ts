import { describe, expect, it } from 'vitest';
import { exportFileName, latestExport } from './exportFiles';

describe('latestExport', () => {
	it('nimmt den neuesten eigenen Export und ignoriert Reexporte', () => {
		expect(latestExport([
			'Verwaltung/Export/2026-11-29-athene-export.ged',
			'Verwaltung/Export/2026-12-03-athene-export.ged',
			'Verwaltung/Export/2026-12-24-reexport-gedbas67272.ged',
			'Verwaltung/Export/2026-12-02-athene-export.ged',
			'Verwaltung/Export/notiz.md',
		])).toBe('Verwaltung/Export/2026-12-03-athene-export.ged');
	});

	it('liefert nichts ohne Export', () => {
		expect(latestExport(['a.ged'])).toBeUndefined();
	});

	it('baut den Dateinamen', () => {
		expect(exportFileName('2026-12-04')).toBe('2026-12-04-athene-export.ged');
		expect(latestExport([exportFileName('2026-12-04')])).toBe('2026-12-04-athene-export.ged');
	});
});
