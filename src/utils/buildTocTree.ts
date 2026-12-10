import type { MarkdownHeading } from "astro";

export type TocItem = {
  depth: number;
  slug: string;
  text: string;
  children: TocItem[];
};

const MAX_DEPTH = 3;

function inTocRange(heading: MarkdownHeading) {
  return heading.depth >= 2 && heading.depth <= MAX_DEPTH;
}

/**
 * Nests a flat heading list (h2 at the top). A skipped level (h2 → h4) nests
 * under the closest shallower heading, and a post that starts at h3 puts it
 * at the top level, so no heading order can break the build.
 */
export function buildTocTree(headings: MarkdownHeading[]): TocItem[] {
  const root: TocItem[] = [];
  const stack: TocItem[] = [];

  for (const { depth, slug, text } of headings.filter(inTocRange)) {
    const item: TocItem = { depth, slug, text, children: [] };

    while (stack.length && stack[stack.length - 1].depth >= depth) {
      stack.pop();
    }
    (stack[stack.length - 1]?.children ?? root).push(item);
    stack.push(item);
  }

  return root;
}

/** A TOC is worth showing from 2 headings in its depth range. */
export function hasToc(headings: MarkdownHeading[]) {
  return headings.filter(inTocRange).length >= 2;
}
