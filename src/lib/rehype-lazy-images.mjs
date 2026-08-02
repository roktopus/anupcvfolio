/**
 * Add non-blocking load attributes to markdown/MDX images so they do not
 * compete with first paint. Hero images rendered via Astro <Image> are
 * outside this tree and keep their own eager/LCP settings.
 */
export function rehypeLazyImages() {
  return function (tree) {
    walk(tree);
  };
}

function walk(node) {
  if (!node || typeof node !== 'object') return;

  if (node.type === 'element' && node.tagName === 'img') {
    node.properties ??= {};
    if (node.properties.loading == null) node.properties.loading = 'lazy';
    if (node.properties.decoding == null) node.properties.decoding = 'async';
    if (node.properties.fetchpriority == null) {
      node.properties.fetchpriority = 'low';
    }
  }

  const children = node.children;
  if (Array.isArray(children)) {
    for (const child of children) walk(child);
  }
}
