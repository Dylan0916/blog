export function prefersReducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function scrollToTop() {
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0; // Safari
}
