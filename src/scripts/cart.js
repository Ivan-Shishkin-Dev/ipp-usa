import { lineId, read, removeItem, setQty, subtotal, write } from "./cart-store.js";

const catalog = JSON.parse(document.querySelector("#cart-products").textContent);
const prices = Object.fromEntries(Object.entries(catalog).map(([slug, product]) => [slug, product.price]));
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = amount => usd.format(amount);

const list = document.querySelector("#cart-lines");
const template = document.querySelector("#cart-line");
const full = document.querySelector("#cart-full");
const empty = document.querySelector("#cart-empty");
const checkout = document.querySelector("#checkout");
const open = document.querySelector("#checkout-open");

// A product removed from the shop since it was added is dropped from the cart.
const current = () => read().filter(item => catalog[item.slug]);

function render() {
  const items = current();
  // Redrawing replaces every row, so remember which control had the keyboard.
  const active = document.activeElement;
  const focus = active?.closest?.("[data-id]") && { id: active.closest("[data-id]").dataset.id, control: active.dataset.control };
  list.replaceChildren(...items.map(item => {
    const product = catalog[item.slug];
    const id = lineId(item.slug, item.option);
    const row = template.content.firstElementChild.cloneNode(true);
    row.dataset.id = id;
    row.querySelectorAll("[data-href]").forEach(link => { link.href = product.href; });
    row.querySelector("[data-name]").textContent = product.name;
    row.querySelector("[data-image]").src = product.image;
    row.querySelector("[data-price]").textContent = money(product.price);
    row.querySelector("[data-option]").textContent = item.option;
    row.querySelector("[data-total]").textContent = money(subtotal([item], prices));

    const qty = row.querySelector("[data-qty]");
    qty.value = item.qty;
    qty.setAttribute("aria-label", `Quantity of ${product.name}`);
    qty.addEventListener("change", () => write(setQty(current(), id, qty.value)));
    for (const button of row.querySelectorAll("[data-step]")) {
      button.setAttribute("aria-label", `${button.dataset.step > 0 ? "Increase" : "Decrease"} quantity of ${product.name}`);
      button.addEventListener("click", () => write(setQty(current(), id, item.qty + Number(button.dataset.step))));
    }
    const remove = row.querySelector("[data-remove]");
    remove.setAttribute("aria-label", `Remove ${product.name}`);
    remove.addEventListener("click", () => write(removeItem(current(), id)));
    return row;
  }));

  if (focus) [...list.children].find(row => row.dataset.id === focus.id)?.querySelector(`[data-control="${focus.control}"]`)?.focus();

  const total = money(subtotal(items, prices));
  document.querySelector("#cart-subtotal").textContent = total;
  document.querySelector("#cart-total").textContent = total;
  full.hidden = items.length === 0;
  empty.hidden = items.length > 0;

  // The order sent with the checkout form.
  checkout.elements.order.value = [
    ...items.map(item => `${item.qty} × ${catalog[item.slug].name}${item.option ? ` (${item.option})` : ""} at ${money(catalog[item.slug].price)} = ${money(subtotal([item], prices))}`),
    `Total: ${total}`,
  ].join("\n");
}

open.addEventListener("click", () => {
  checkout.hidden = false;
  open.setAttribute("aria-expanded", "true");
  checkout.querySelector("input").focus();
});
// Once the order is confirmed sent, the cart starts over.
checkout.addEventListener("form:sent", () => {
  empty.querySelector("h2").textContent = checkout.dataset.success;
  write([]);
});

document.addEventListener("cart:change", render);
addEventListener("storage", render);
render();
