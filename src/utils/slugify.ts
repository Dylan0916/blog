import { slug as slugger } from "github-slugger";
import type { CollectionEntry } from "astro:content";

export const slugifyStr = (str: string) => slugger(str);

const slugify = (post: CollectionEntry<"posts">["data"]) =>
  post.postSlug ? slugger(post.postSlug) : slugger(post.title);

// Card (React, raw style) and PostLayout (Astro `transition:name`) must emit
// the same view-transition-name. It must be a CSS ident, which cannot start
// with a digit (every postSlug starts with its date), and Astro escapes "_"
// to "__", so underscores become hyphens.
export const postTransitionName = (postSlug: string) =>
  `post-${slugifyStr(postSlug).replaceAll("_", "-")}`;

export const slugifyAll = (arr: string[]) => arr.map(str => slugifyStr(str));

export default slugify;
