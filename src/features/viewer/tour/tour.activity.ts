/**
 * Page-level tour activity flag.
 *
 * The tour is a modal spotlight over the whole reader, so exactly one place must
 * know it is running: global keyboard shortcuts and decorative chrome that would
 * otherwise fight or peek through the overlay.
 */
const ATTRIBUTE = 'data-viewer-tour';

export function setTourActive(active: boolean): void {
  if (typeof document === 'undefined') return;
  if (active) document.documentElement.setAttribute(ATTRIBUTE, 'active');
  else document.documentElement.removeAttribute(ATTRIBUTE);
}

export function isTourActive(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.hasAttribute(ATTRIBUTE);
}

export const TOUR_ACTIVE_SELECTOR = `html[${ATTRIBUTE}="active"]`;
