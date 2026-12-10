import { postTransitionName } from "@/utils/slugify";
import Datetime from "./Datetime";
import type { CollectionEntry } from "astro:content";

export interface Props {
  href?: string;
  frontmatter: CollectionEntry<"posts">["data"];
  secHeading?: boolean;
  locale?: string;
}

export default function Card({
  href,
  frontmatter,
  secHeading = true,
  locale = "zh-TW",
}: Props) {
  const { title, postSlug, pubDatetime, description } = frontmatter;

  const headerProps = {
    // postSlug is unique per post (it is the URL); titles can repeat.
    style: { viewTransitionName: postTransitionName(postSlug) },
    className: "text-lg font-medium decoration-dashed hover:underline",
  };

  return (
    <li className="my-6">
      <a
        href={href}
        className="inline-block text-lg font-medium text-skin-accent decoration-dashed underline-offset-4 focus-visible:no-underline focus-visible:underline-offset-0"
      >
        {secHeading ? (
          <h2 {...headerProps}>{title}</h2>
        ) : (
          <h3 {...headerProps}>{title}</h3>
        )}
      </a>
      <Datetime datetime={pubDatetime} locale={locale} />
      <p>{description}</p>
    </li>
  );
}
