import type { Element, Root, RootContent } from "hast";

type Parent = Root | Element;

const wrapTable = (table: Element): Element => ({
  type: "element",
  tagName: "div",
  properties: { className: ["table-wrapper"], tabIndex: 0 },
  children: [table],
});

/**
 * Wraps each table in a focusable, horizontally scrollable `div.table-wrapper`,
 * so wide tables scroll inside the post on small screens instead of widening
 * the page. `tabindex="0"` lets keyboard users scroll it.
 */
export const rehypeTableWrapper = () => (tree: Root) => {
  const wrap = (node: Parent) => {
    node.children = node.children.map((child: RootContent) => {
      if (child.type !== "element") {
        return child;
      }
      if (child.tagName === "table") {
        return wrapTable(child);
      }
      wrap(child);
      return child;
    }) as Parent["children"];
  };

  wrap(tree);
};
