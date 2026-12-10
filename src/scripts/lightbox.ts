/**
 * Accessible image lightbox for images in `#article`: click, Enter or Space
 * opens the image in a modal dialog. Wheel zoom and drag-to-pan on desktop,
 * pinch and double-tap zoom on touch screens. Images inside links are left
 * alone so the link still works.
 */

import { prefersReducedMotion } from "@/scripts/scroll";

const MAX_SCALE = 4;
// Close enough to fit size to snap back to it.
const SNAP_SCALE = 1.05;
const DOUBLE_TAP_MS = 300;

type Zoom = {
  scale: number;
  x: number;
  y: number;
};

/** Screen reader labels, read from `data-lightbox-*` on `#article`. */
type Labels = {
  zoom: string;
  preview: string;
  close: string;
};

type Lightbox = {
  overlay: HTMLDivElement;
  closeButton: HTMLButtonElement;
  image: HTMLImageElement;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function withAlt(label: string, alt: string) {
  return alt ? `${label}: ${alt}` : label;
}

function buildLightbox(src: string, alt: string, labels: Labels): Lightbox {
  const overlay = document.createElement("div");
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", withAlt(labels.preview, alt));
  overlay.className =
    "fixed inset-0 z-50 flex cursor-zoom-out items-center justify-center bg-black/70 opacity-0 backdrop-blur-sm transition-opacity duration-200 motion-reduce:transition-none";

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", labels.close);
  closeButton.className =
    "focus-outline focus-visible:outline-white absolute end-4 top-4 z-1 flex size-11 items-center justify-center rounded bg-black/50 text-3xl leading-none text-white";
  closeButton.textContent = "✕";

  const image = document.createElement("img");
  image.src = src;
  // The dialog's label already names the image.
  image.alt = "";
  image.className =
    "max-h-[90dvh] max-w-[90dvw] cursor-default object-contain transition-transform duration-100 ease-out motion-reduce:transition-none data-[zoom=drag]:cursor-grabbing data-[zoom=drag]:transition-none data-[zoom=in]:cursor-grab";

  overlay.append(closeButton, image);
  return { overlay, closeButton, image };
}

/**
 * Wires zoom and pan on an open lightbox. Returns a cleanup that removes the
 * listeners set on `document` (the overlay's own go away with it).
 */
function attachZoom({ overlay, image }: Lightbox): () => void {
  const zoom: Zoom = { scale: 1, x: 0, y: 0 };
  const pan = { startX: 0, startY: 0, fromX: 0, fromY: 0 };
  let pinchStartDist = 0;
  let pinchStartScale = 1;
  let lastTapTime = 0;
  let isMouseDown = false;

  const setMode = (mode: "in" | "drag" | null) => {
    if (mode) {
      image.setAttribute("data-zoom", mode);
    } else {
      image.removeAttribute("data-zoom");
    }
  };

  const apply = () => {
    image.style.transform = `scale(${zoom.scale}) translate(${zoom.x}px, ${zoom.y}px)`;
    // A backdrop click only closes at fit size, so drop the zoom-out cursor while zoomed.
    overlay.classList.toggle("cursor-zoom-out", zoom.scale <= 1);
  };

  const reset = () => {
    zoom.scale = 1;
    zoom.x = 0;
    zoom.y = 0;
    image.style.transform = "";
    setMode(null);
    overlay.classList.add("cursor-zoom-out");
  };

  // Keep the zoomed image from being panned past its edges.
  const clampPan = () => {
    const maxX = Math.max(
      0,
      (image.clientWidth - overlay.clientWidth / zoom.scale) / 2
    );
    const maxY = Math.max(
      0,
      (image.clientHeight - overlay.clientHeight / zoom.scale) / 2
    );
    zoom.x = clamp(zoom.x, -maxX, maxX);
    zoom.y = clamp(zoom.y, -maxY, maxY);
  };

  // Change the scale while the point (clientX, clientY) stays under the pointer.
  const zoomAt = (scale: number, clientX: number, clientY: number) => {
    const oldScale = zoom.scale;
    zoom.scale = clamp(scale, 1, MAX_SCALE);
    const factor = 1 / zoom.scale - 1 / oldScale;
    zoom.x += (clientX - overlay.clientWidth / 2) * factor;
    zoom.y += (clientY - overlay.clientHeight / 2) * factor;
    clampPan();
    apply();
  };

  const startPan = (clientX: number, clientY: number) => {
    pan.startX = clientX;
    pan.startY = clientY;
    pan.fromX = zoom.x;
    pan.fromY = zoom.y;
  };

  const panTo = (clientX: number, clientY: number) => {
    zoom.x = pan.fromX + (clientX - pan.startX) / zoom.scale;
    zoom.y = pan.fromY + (clientY - pan.startY) / zoom.scale;
    clampPan();
    apply();
  };

  const settle = () => {
    setMode(zoom.scale > 1 ? "in" : null);
    if (zoom.scale <= SNAP_SCALE) {
      reset();
    }
  };

  const toggleDoubleTapZoom = () => {
    if (zoom.scale > 1) {
      reset();
      return;
    }
    zoom.scale = 2;
    zoom.x = 0;
    zoom.y = 0;
    apply();
    setMode("in");
  };

  const touchDistance = (touches: TouchList) =>
    Math.hypot(
      touches[1].clientX - touches[0].clientX,
      touches[1].clientY - touches[0].clientY
    );

  overlay.addEventListener(
    "touchstart",
    event => {
      const touches = event.touches;

      if (touches.length === 2) {
        setMode("drag");
        pinchStartDist = touchDistance(touches);
        pinchStartScale = zoom.scale;
        return;
      }
      if (touches.length !== 1) {
        return;
      }
      const now = Date.now();

      if (now - lastTapTime < DOUBLE_TAP_MS) {
        event.preventDefault();
        toggleDoubleTapZoom();
        lastTapTime = 0;
        startPan(touches[0].clientX, touches[0].clientY);
        return;
      }
      lastTapTime = now;
      if (zoom.scale > 1) {
        setMode("drag");
        startPan(touches[0].clientX, touches[0].clientY);
      }
    },
    { passive: false }
  );

  overlay.addEventListener(
    "touchmove",
    event => {
      const touches = event.touches;
      // The page behind is locked, so a touch here never scrolls anything.
      event.preventDefault();
      if (touches.length === 2) {
        const midX = (touches[0].clientX + touches[1].clientX) / 2;
        const midY = (touches[0].clientY + touches[1].clientY) / 2;
        zoomAt(
          pinchStartScale * (touchDistance(touches) / pinchStartDist),
          midX,
          midY
        );
      } else if (touches.length === 1 && zoom.scale > 1) {
        setMode("drag");
        panTo(touches[0].clientX, touches[0].clientY);
      }
    },
    { passive: false }
  );

  const onTouchEnd = (event: TouchEvent) => {
    const remaining = event.touches;

    if (remaining.length === 0) {
      settle();
      return;
    }

    // Restart the gesture from the fingers still down; otherwise it uses the
    // start point or pinch distance of fingers that have lifted, and jumps.
    if (remaining.length === 1 && zoom.scale > 1) {
      startPan(remaining[0].clientX, remaining[0].clientY);
    } else if (remaining.length === 2) {
      pinchStartDist = touchDistance(remaining);
      pinchStartScale = zoom.scale;
    }
  };
  overlay.addEventListener("touchend", onTouchEnd);
  overlay.addEventListener("touchcancel", onTouchEnd);

  overlay.addEventListener(
    "wheel",
    event => {
      event.preventDefault();
      const scale = zoom.scale * (1 - event.deltaY * 0.001);

      if (scale <= SNAP_SCALE) {
        reset();
        return;
      }
      setMode("in");
      zoomAt(scale, event.clientX, event.clientY);
    },
    { passive: false }
  );

  overlay.addEventListener("mousedown", event => {
    const onButton =
      event.target instanceof Element && event.target.closest("button");

    if (event.button !== 0 || zoom.scale <= 1 || onButton) {
      return;
    }
    isMouseDown = true;
    startPan(event.clientX, event.clientY);
    setMode("drag");
    event.preventDefault();
  });

  const onMouseMove = (event: MouseEvent) => {
    if (isMouseDown) {
      panTo(event.clientX, event.clientY);
    }
  };
  const onMouseUp = () => {
    if (!isMouseDown) {
      return;
    }
    isMouseDown = false;
    setMode(zoom.scale > 1 ? "in" : null);
  };
  document.addEventListener("mousemove", onMouseMove);
  document.addEventListener("mouseup", onMouseUp);

  overlay.addEventListener("click", event => {
    if (event.target === overlay && zoom.scale <= 1) {
      closeLightbox();
    }
  });

  return () => {
    document.removeEventListener("mousemove", onMouseMove);
    document.removeEventListener("mouseup", onMouseUp);
  };
}

let current: {
  overlay: HTMLDivElement;
  trigger: HTMLImageElement;
  cleanup: () => void;
} | null = null;

// Keep keyboard focus inside the open dialog.
function trapFocus(event: KeyboardEvent, overlay: HTMLElement) {
  const focusables = overlay.querySelectorAll<HTMLElement>(
    'a[href], button, [tabindex]:not([tabindex="-1"])'
  );

  if (focusables.length === 0) {
    return;
  }
  const first = focusables[0];
  const last = focusables[focusables.length - 1];

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function onKeyDown(event: KeyboardEvent) {
  if (!current) {
    return;
  }
  if (event.key === "Escape") {
    closeLightbox();
  } else if (event.key === "Tab") {
    trapFocus(event, current.overlay);
  }
}

function openLightbox(trigger: HTMLImageElement, labels: Labels) {
  if (current) {
    return;
  }

  const lightbox = buildLightbox(
    trigger.currentSrc || trigger.src,
    trigger.alt,
    labels
  );
  const cleanupZoom = attachZoom(lightbox);
  lightbox.closeButton.addEventListener("click", closeLightbox);

  current = { overlay: lightbox.overlay, trigger, cleanup: cleanupZoom };
  document.body.appendChild(lightbox.overlay);
  document.documentElement.style.overflow = "hidden";
  document.addEventListener("keydown", onKeyDown);

  requestAnimationFrame(() => lightbox.overlay.classList.add("opacity-100"));
  lightbox.closeButton.focus();
}

export function closeLightbox() {
  if (!current) {
    return;
  }
  const { overlay, trigger, cleanup } = current;

  current = null;
  cleanup();
  overlay.classList.add("pointer-events-none");
  document.removeEventListener("keydown", onKeyDown);
  document.documentElement.style.overflow = "";
  trigger.focus();

  if (prefersReducedMotion()) {
    overlay.remove();
    return;
  }
  const remove = () => overlay.remove();

  overlay.addEventListener("transitionend", remove, { once: true });
  // In case transitionend never fires.
  setTimeout(remove, 250);
  overlay.classList.remove("opacity-100");
}

// Images inside links keep the link's behaviour.
function isZoomable(image: HTMLImageElement) {
  return !image.closest("a");
}

function zoomableImage(target: EventTarget | null, article: HTMLElement) {
  if (!(target instanceof Element)) {
    return null;
  }

  const image = target.closest("img");

  if (!image || !article.contains(image) || !isZoomable(image)) {
    return null;
  }

  return image;
}

function markZoomable(article: HTMLElement, labels: Labels) {
  for (const image of article.querySelectorAll("img")) {
    if (!isZoomable(image)) {
      continue;
    }

    image.setAttribute("role", "button");
    image.setAttribute("tabindex", "0");
    image.setAttribute("aria-haspopup", "dialog");
    image.setAttribute("aria-label", withAlt(labels.zoom, image.alt));
  }
}

// PostLayout always sets these; a missing one means the wiring broke, so
// the lightbox stays off instead of reading out English on a zh-TW page.
function readLabels(article: HTMLElement): Labels | null {
  const { lightboxZoom, lightboxPreview, lightboxClose } = article.dataset;

  if (!lightboxZoom || !lightboxPreview || !lightboxClose) {
    return null;
  }

  return { zoom: lightboxZoom, preview: lightboxPreview, close: lightboxClose };
}

export function initLightbox() {
  const article = document.getElementById("article");

  if (!article) {
    return;
  }

  const labels = readLabels(article);

  if (!labels) {
    return;
  }

  // Deferred so the attribute changes do not push back the LCP timestamp.
  // The listeners below are delegated and do not need them yet.
  requestAnimationFrame(() => markZoomable(article, labels));

  article.addEventListener("click", event => {
    const image = zoomableImage(event.target, article);

    if (image) {
      event.preventDefault();
      openLightbox(image, labels);
    }
  });

  article.addEventListener("keydown", event => {
    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }

    const image = zoomableImage(event.target, article);

    if (image) {
      event.preventDefault();
      openLightbox(image, labels);
    }
  });
}
