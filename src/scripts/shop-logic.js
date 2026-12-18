// Each product: { index, name, price, options: { "Colors": ["Orange", ...] } }

/** picks maps an option group to the choices ticked in it. */
export function filterProducts(products, { min, max, picks }) {
  const groups = Object.entries(picks).filter(([, labels]) => labels.length);
  return products.filter(product =>
    product.price >= min && product.price <= max &&
    groups.every(([title, labels]) => labels.some(label => product.options[title]?.includes(label))));
}

const orders = {
  // The live shop lists products newest first, so both orders match.
  recommended: (a, b) => a.index - b.index,
  newest: (a, b) => a.index - b.index,
  "price-asc": (a, b) => a.price - b.price || a.index - b.index,
  "price-desc": (a, b) => b.price - a.price || a.index - b.index,
  "name-asc": (a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base", numeric: true }),
  "name-desc": (a, b) => b.name.localeCompare(a.name, "en", { sensitivity: "base", numeric: true }),
};

export function sortProducts(products, sort) {
  return [...products].sort(orders[sort] ?? orders.recommended);
}
