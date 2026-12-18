// The cart lives in the visitor's browser. Each line is one product with one chosen option.
export const KEY = "ipp-cart";
export const MAX = 999;

export const lineId = (slug, option = "") => `${slug}|${option}`;
const idOf = item => lineId(item.slug, item.option);
const clamp = qty => Math.min(MAX, Math.max(1, Math.floor(Number(qty)) || 1));

export function addItem(items, { slug, option = "", qty = 1 }) {
  const id = lineId(slug, option);
  if (items.some(item => idOf(item) === id)) {
    return items.map(item => (idOf(item) === id ? { ...item, qty: clamp(item.qty + clamp(qty)) } : item));
  }
  return [...items, { slug, option, qty: clamp(qty) }];
}

export function setQty(items, id, qty) {
  return items.map(item => (idOf(item) === id ? { ...item, qty: clamp(qty) } : item));
}

export function removeItem(items, id) {
  return items.filter(item => idOf(item) !== id);
}

export const count = items => items.reduce((total, item) => total + item.qty, 0);

/** prices maps a product's slug to its price. A product that left the catalog adds nothing. */
export function subtotal(items, prices) {
  const cents = items.reduce((total, item) => total + Math.round((prices[item.slug] ?? 0) * 100) * item.qty, 0);
  return cents / 100;
}

/** Reads saved cart text. Anything that isn't a valid cart line is dropped. */
export function parse(text) {
  let saved;
  try { saved = JSON.parse(text); } catch { return []; }
  if (!Array.isArray(saved)) return [];
  return saved
    .filter(item => item && typeof item.slug === "string")
    .map(item => ({ slug: item.slug, option: typeof item.option === "string" ? item.option : "", qty: clamp(item.qty) }));
}

export function read() {
  try { return parse(localStorage.getItem(KEY)); } catch { return []; }
}

export function write(items) {
  try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* Private browsing: the cart lasts for this page only. */ }
  document.dispatchEvent(new CustomEvent("cart:change", { detail: items }));
}
