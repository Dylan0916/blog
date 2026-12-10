function isPlainClick(event: MouseEvent) {
  return (
    !event.defaultPrevented &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    event.button === 0
  );
}

// Following a skip link only scrolls; focus stays on the link, so the next
// Tab lands back before the skipped block. Move focus to the target instead.
function focusSkipTarget(event: MouseEvent, link: HTMLAnchorElement) {
  const target = document.getElementById(
    decodeURIComponent(link.hash.slice(1))
  );

  if (!isPlainClick(event) || !target) {
    return;
  }

  event.preventDefault();
  target.setAttribute("tabindex", "-1");
  target.addEventListener("blur", () => target.removeAttribute("tabindex"), {
    once: true,
  });
  target.focus();
  target.scrollIntoView();
}

/** Binds every `a[data-skip-link]` on the current page. */
export function bindSkipLinks() {
  const links =
    document.querySelectorAll<HTMLAnchorElement>("a[data-skip-link]");

  for (const link of links) {
    link.addEventListener("click", event => focusSkipTarget(event, link));
  }
}
