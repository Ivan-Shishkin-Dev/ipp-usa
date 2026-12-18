import { filterProducts, sortProducts } from "./shop-logic.js";

const form = document.querySelector("#filters");
const grid = document.querySelector("#catalog");

// A category with nothing in it has no filters to run.
if (form && grid) {
  const cards = [...grid.querySelectorAll(".card")];
  const products = cards.map(card => ({
    card,
    index: Number(card.dataset.index),
    name: card.dataset.name,
    price: Number(card.dataset.price),
    options: JSON.parse(card.dataset.options),
  }));
  const sort = document.querySelector("#sort");
  const count = document.querySelector("#result-count");
  const empty = document.querySelector("#no-products");
  const clear = document.querySelector("#clear-filters");
  const { min, max } = form.elements;
  const top = max ? Number(max.max) : Infinity;
  const dollars = amount => "$" + Number(amount).toLocaleString("en-US");

  function update() {
    // The two price sliders can't cross.
    if (min && Number(min.value) > Number(max.value)) {
      if (document.activeElement === min) max.value = min.value;
      else min.value = max.value;
    }
    const picks = {};
    for (const box of form.querySelectorAll('input[type="checkbox"]:checked')) (picks[box.name] ??= []).push(box.value);
    const range = { min: min ? Number(min.value) : 0, max: max ? Number(max.value) : Infinity };
    const shown = sortProducts(filterProducts(products, { ...range, picks }), sort.value);

    for (const product of products) product.card.hidden = !shown.includes(product);
    for (const product of shown) grid.append(product.card);
    if (min) {
      document.querySelector("#price-min").textContent = dollars(min.value);
      document.querySelector("#price-max").textContent = dollars(max.value);
    }
    count.textContent = shown.length + (shown.length === 1 ? " product" : " products");
    empty.hidden = shown.length > 0;
    clear.hidden = !(Object.keys(picks).length || range.min > 0 || range.max < top);
  }

  form.addEventListener("input", update);
  // A reset puts the fields back first, then the list follows.
  form.addEventListener("reset", () => setTimeout(update));
  form.addEventListener("submit", event => event.preventDefault());
  sort.addEventListener("change", update);
  update();
}
