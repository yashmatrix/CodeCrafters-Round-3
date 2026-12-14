/**
 * Return the scroll position that places an element below the sticky navigation.
 *
 * Scrolling remains native: this module intentionally does not change document
 * overflow, cancel wheel/touch input, or install document-wide input handlers.
 */
export function stopFor(element: HTMLElement): number {
  const navHeight = document.querySelector<HTMLElement>('.top-nav')?.offsetHeight ?? 0;
  const top = window.scrollY + element.getBoundingClientRect().top - navHeight - 8;
  return Math.max(0, Math.round(top));
}

/** Scroll to a section without overriding the user's reduced-motion preference. */
export function scrollToStop(element: HTMLElement): void {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({
    top: stopFor(element),
    behavior: reducedMotion ? 'auto' : 'smooth',
  });
}
