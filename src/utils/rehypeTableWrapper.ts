import type { Element, Root, RootContent } from "hast";

type Parent = Root | Element;

function wrapTable(table: Element): Element {
  return {
    type: "element",
    tagName: "div",
    properties: { className: ["table-wrapper"], tabIndex: 0 },
    children: [table],
  };
}

// Rehype plugins change the tree in place; that is the unified idiom.
function wrapTablesIn(node: Parent) {
  node.children = node.children.map((child: RootContent) => {
    if (child.type !== "element") {
      return child;
    }

    if (child.tagName === "table") {
      return wrapTable(child);
    }

    wrapTablesIn(child);

    return child;
  }) as Parent["children"];
}

/**
 * Wraps each table in a focusable, horizontally scrollable `div.table-wrapper`,
 * so wide tables scroll inside the post on small screens instead of widening
 * the page. `tabindex="0"` lets keyboard users scroll it.
 */
export function rehypeTableWrapper() {
  return (tree: Root) => wrapTablesIn(tree);
}
