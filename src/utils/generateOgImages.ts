import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import satori, { type SatoriOptions } from "satori";
import satoriPackage from "satori/package.json";
import { Resvg } from "@resvg/resvg-js";
import resvgPackage from "@resvg/resvg-js/package.json";
import type { ReactNode } from "react";
import { type CollectionEntry } from "astro:content";

import postOgImage from "./og-templates/post";
import siteOgImage from "./og-templates/site";

// ---------------------------------------------------------------------------
// Local fonts (no more network fetch at build time)
// ---------------------------------------------------------------------------
const FONTS_DIR = join(process.cwd(), "src", "assets", "fonts");
const fontRegular = readFileSync(join(FONTS_DIR, "IBMPlexMono-Regular.ttf"));
const fontBold = readFileSync(join(FONTS_DIR, "IBMPlexMono-Bold.ttf"));

const options: SatoriOptions = {
  width: 1200,
  height: 630,
  embedFont: true,
  fonts: [
    {
      name: "IBM Plex Mono",
      data: fontRegular,
      weight: 400,
      style: "normal",
    },
    {
      name: "IBM Plex Mono",
      data: fontBold,
      weight: 600,
      style: "normal",
    },
  ],
};

// ---------------------------------------------------------------------------
// File-based OG image cache
// ---------------------------------------------------------------------------
const CACHE_DIR = join(process.cwd(), ".cache", "og-images");

function ensureCacheDir() {
  if (!existsSync(CACHE_DIR)) {
    mkdirSync(CACHE_DIR, { recursive: true });
  }
}

// The key must cover everything that decides the pixels: the element tree
// (template layout plus post data), the satori options, the renderer versions
// and the fonts. Templates use built-in tags only, because JSON.stringify
// drops function components and their bodies would not reach the key.
// Anything left out serves a stale image after it changes, and only local
// builds have this cache, so Cloudflare would render something else.
const RENDERER_FINGERPRINT = createHash("sha256")
  .update(`satori@${satoriPackage.version}`)
  .update(`resvg@${resvgPackage.version}`)
  .update(fontRegular)
  .update(fontBold)
  .update(
    JSON.stringify({
      ...options,
      fonts: options.fonts.map(({ data: _data, ...meta }) => meta),
    })
  )
  .digest("hex");

function cacheKey(element: ReactNode): string {
  return createHash("sha256")
    .update(RENDERER_FINGERPRINT)
    .update(JSON.stringify(element))
    .digest("hex")
    .slice(0, 16);
}

function getCached(key: string): Buffer | null {
  const filePath = join(CACHE_DIR, `${key}.png`);
  if (existsSync(filePath)) {
    return readFileSync(filePath);
  }
  return null;
}

function setCache(key: string, data: Buffer): void {
  ensureCacheDir();
  writeFileSync(join(CACHE_DIR, `${key}.png`), data);
}

// ---------------------------------------------------------------------------
// SVG → PNG
// ---------------------------------------------------------------------------
function svgBufferToPngBuffer(svg: string) {
  const resvg = new Resvg(svg);
  const pngData = resvg.render();
  return pngData.asPng();
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------
export async function generateOgImageForPost(post: CollectionEntry<"posts">) {
  const element = postOgImage(post);
  const key = cacheKey(element);

  const cached = getCached(key);
  if (cached) return cached;

  const svg = await satori(element, options);
  const png = svgBufferToPngBuffer(svg);

  setCache(key, png);
  return png;
}

export async function generateOgImageForSite() {
  const element = siteOgImage();
  const key = cacheKey(element);

  const cached = getCached(key);
  if (cached) return cached;

  const svg = await satori(element, options);
  const png = svgBufferToPngBuffer(svg);

  setCache(key, png);
  return png;
}
