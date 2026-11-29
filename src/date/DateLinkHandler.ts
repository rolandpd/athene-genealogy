import type AtheneGenealogyPlugin from '../main';
import { dateFromLink, gedcomShortDate, isGedcomDisplay, type ShortDate } from './dateLink';

/** Matches YYYY, YYYY-MM, YYYY-MM-DD with optional EDTF qualifier (~, ?, %) */
const DATE_RE = /^\d{4}(?:-\d{2}(?:-\d{2})?)?[~?%]?$/;

function isDatumHref(href: string): boolean {
	return DATE_RE.test(href);
}

/**
 * Anzeige eines gerenderten Datumslinks: Linktext in GEDCOM-7-Form wird zur ISO-Kurzform
 * ("8 MAR 1837" → "1837-03-08", "ABT 1774" → "~1774", "BET 1790 AND 1795" → "1790‥1795"),
 * Tooltip = GEDCOM-Wert. Alte Anzeigen bleiben stehen und bekommen nur einen Tooltip.
 */
export function renderDateLink(href: string, text: string): { short?: ShortDate; tooltip?: string } {
	if (isGedcomDisplay(text)) {
		const short = gedcomShortDate(text);
		return short ? { short, tooltip: text.trim() } : {};
	}
	const date = dateFromLink(href.replace(/[~?%]$/, ''), text || undefined);
	return date ? { tooltip: date.toDisplay() } : {};
}

/** Teile als nicht umbrechende Spans; Umbruch nur dazwischen, also vor "‥" bzw. "–". */
function fillShort(el: Element, short: ShortDate): void {
	el.textContent = '';
	short.parts.forEach((part, i) => {
		if (i > 0) el.appendChild(document.createElement('wbr'));
		const span = document.createElement('span');
		span.className = 'athene-date-part';
		span.textContent = part;
		el.appendChild(span);
	});
	el.classList.toggle('athene-date-derived', short.derived);
}

function decorateIfDate(el: Element): void {
	const href = el.getAttribute('data-href') ?? el.getAttribute('href') ?? '';
	if (!isDatumHref(href)) return;
	el.classList.add('athene-date-link');
	// schon umgeschrieben (Element wurde erneut eingehängt)?
	if (el.getAttribute('data-athene-gedcom') && el.textContent !== el.getAttribute('data-athene-gedcom')) return;
	const { short, tooltip } = renderDateLink(href, el.textContent ?? '');
	// Override Obsidian's aria-label (shows raw href) with our formatted date
	if (tooltip) el.setAttribute('aria-label', tooltip);
	// Nur in gerenderter Ansicht (Lesemodus, Eigenschaften, Bases) ersetzen, nie im Editor
	if (short && !el.closest('.cm-content, [contenteditable="true"]')) {
		el.setAttribute('data-athene-gedcom', el.textContent ?? '');
		fillShort(el, short);
	}
}

function decorateDateLinks(container: HTMLElement): void {
	container.querySelectorAll('.internal-link').forEach(decorateIfDate);
}

export function setupDateLinks(plugin: AtheneGenealogyPlugin): void {
	// Markdown reading/preview views
	plugin.registerMarkdownPostProcessor(decorateDateLinks);

	// Property-View and other non-markdown contexts (MutationObserver)
	const observer = new MutationObserver(mutations => {
		for (const mutation of mutations) {
			for (const node of mutation.addedNodes) {
				if (node.nodeType !== Node.ELEMENT_NODE) continue;
				const el = node as Element;
				if (el.classList.contains('internal-link')) decorateIfDate(el);
				el.querySelectorAll('.internal-link').forEach(decorateIfDate);
			}
		}
	});
	observer.observe(document.body, { childList: true, subtree: true });
	plugin.register(() => observer.disconnect());

	// Suppress click → no file open/create
	plugin.registerDomEvent(document, 'click', (evt: MouseEvent) => {
		if ((evt.target as Element).closest('.athene-date-link')) {
			evt.preventDefault();
			evt.stopPropagation();
		}
	}, true);

	// Suppress Obsidian hover preview (workspace link-hover trigger fires on mouseover)
	plugin.registerDomEvent(document, 'mouseover', (evt: MouseEvent) => {
		if ((evt.target as Element).closest('.athene-date-link')) {
			evt.stopPropagation();
		}
	}, true);
}
