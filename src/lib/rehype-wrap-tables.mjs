/**
 * Wrap markdown/MDX tables so wide grids scroll inside the article
 * instead of overflowing the card.
 */
export function rehypeWrapTables() {
  return function (tree) {
    wrapTables(tree);
  };
}

function wrapTables(node) {
  if (!node || typeof node !== 'object' || !Array.isArray(node.children)) return;

  for (let i = 0; i < node.children.length; i++) {
    const child = node.children[i];
    if (child?.type === 'element' && child.tagName === 'table') {
      const alreadyWrapped =
        node.type === 'element' &&
        node.tagName === 'div' &&
        Array.isArray(node.properties?.className) &&
        node.properties.className.includes('cv-table-scroll');

      if (!alreadyWrapped) {
        node.children[i] = {
          type: 'element',
          tagName: 'div',
          properties: { className: ['cv-table-scroll'] },
          children: [child],
        };
      }
    } else {
      wrapTables(child);
    }
  }
}
