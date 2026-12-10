import { slug as slugger } from "github-slugger";
import type { CollectionEntry } from "astro:content";

export const slugifyStr = (str: string) => slugger(str);

const slugify = (post: CollectionEntry<"posts">["data"]) =>
  post.postSlug ? slugger(post.postSlug) : slugger(post.title);

// view-transition-name must be a CSS ident, which cannot start with a digit,
// and every postSlug starts with its date.
export const postTransitionName = (postSlug: string) =>
  `post-${slugifyStr(postSlug)}`;

export const slugifyAll = (arr: string[]) => arr.map(str => slugifyStr(str));

export default slugify;
