// The Design & Quote page: reads the controls, keeps each product's settings,
// and redraws the model and the quote on every change.
import { products, normalize, limits, quote, quoteText, usd, amount } from "./products.js";
import { members, dimensions } from "./geometry.js";

const KEY = "ipp-creator";
const keys = Object.keys(products);
const $ = selector => document.querySelector(selector);
const form = key => $(`form[data-product="${key}"]`);

function saved() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
}
const start = saved();
const linked = location.hash.slice(1);
let active = keys.includes(linked) ? linked : keys.includes(start.active) ? start.active : keys[0];
const configs = Object.fromEntries(keys.map(key => [key, normalize(key, start.configs?.[key])]));

let scene = null;
const canvas = $("#model");

// What the visitor has set in a product's form, before it is checked.
function read(key) {
  const data = new FormData(form(key));
  return Object.fromEntries(products[key].fields.map(field => [field.key, field.type === "toggle" ? data.has(field.key) : data.get(field.key)]));
}

// Put the checked settings back into the controls, so a corrected value shows.
function write(key) {
  const config = configs[key];
  const limit = limits(key, config);
  for (const field of products[key].fields) {
    const value = config[field.key];
    const inputs = [...form(key).elements].filter(input => input.name === field.key);
    if (field.type === "choice") inputs.forEach(input => (input.checked = input.value === String(value)));
    else if (field.type === "toggle") inputs[0].checked = value;
    else {
      const [input] = inputs;
      const max = limit[field.key]?.max ?? field.max;
      input.max = max;
      input.value = value;
      if (field.type === "count") {
        form(key).querySelector(`[data-step="-1"][data-for="${field.key}"]`).disabled = value <= field.min;
        form(key).querySelector(`[data-step="1"][data-for="${field.key}"]`).disabled = value >= max;
      }
    }
    const output = form(key).querySelector(`output[data-for="${field.key}"]`);
    if (output) output.textContent = field.show(config);
    const note = form(key).querySelector(`[data-note="${field.key}"]`);
    if (note) note.textContent = field.note(config);
  }
}

function draw({ reset = false } = {}) {
  const q = quote(active, configs[active]);

  $("#model-name").textContent = q.name;
  $("#quote-name").textContent = `${q.name}, ${q.size}`;
  $("#quote-size").textContent = q.size;
  $("#quote-lines").replaceChildren(...q.lines.map(item => {
    const row = $("#quote-line").content.firstElementChild.cloneNode(true);
    row.querySelector("[data-name]").textContent = item.name;
    row.querySelector("[data-detail]").textContent = item.detail;
    row.querySelector("[data-qty]").textContent = amount(item);
    row.querySelector("[data-price]").textContent = usd(item.price);
    row.querySelector("[data-total]").textContent = usd(item.total);
    return row;
  }));
  $("#quote-total").textContent = usd(q.total);
  $("#request-summary").textContent = `${q.name}, ${q.size}. Estimated total ${usd(q.total)}.`;
  $("#request-design").value = quoteText(q);
  // The email subject names the product and the total, so it stands out in the sales inbox.
  $("#request-design").form.dataset.subject = `${q.name} quote request, ${usd(q.total)}`;
  canvas.setAttribute("aria-label", `3D model of a ${q.name.toLowerCase()}, ${q.size}. Drag to turn it.`);

  scene?.show(members(active, q.config), { reset, dimensions: dimensions(active, q.config) });
  try {
    localStorage.setItem(KEY, JSON.stringify({ active, configs }));
  } catch {
    // Private browsing can refuse storage. The design still works for this visit.
  }
}

function change(key) {
  const next = normalize(key, read(key));
  // Changing the pallet length turns the pallets on, so the change shows in the model.
  for (const field of products[key].fields) if (field.reveals && next[field.key] !== configs[key][field.key]) next[field.reveals] = true;
  configs[key] = next;
  write(key);
  draw();
}

function open(key, { focus = false } = {}) {
  active = key;
  for (const tab of document.querySelectorAll('[role="tab"]')) {
    const selected = tab.dataset.tab === key;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected && focus) tab.focus();
  }
  for (const item of keys) form(item).hidden = item !== key;
  history.replaceState(null, "", "#" + key);
  draw({ reset: true });
}

for (const key of keys) {
  write(key);
  const el = form(key);
  el.addEventListener("submit", event => event.preventDefault());
  // Typed numbers are checked when the visitor leaves the box, so a half-typed number isn't corrected.
  el.addEventListener("input", event => { if (event.target.type !== "number") change(key); });
  el.addEventListener("change", () => change(key));
  el.addEventListener("click", event => {
    const button = event.target.closest("[data-step]");
    if (button) {
      const input = el.elements[button.dataset.for];
      input.value = Number(input.value) + Number(button.dataset.step);
      change(key);
    }
    if (event.target.closest("[data-reset]")) {
      configs[key] = normalize(key, null);
      write(key);
      draw();
    }
  });
}

const tabs = [...document.querySelectorAll('[role="tab"]')];
for (const tab of tabs) {
  tab.addEventListener("click", () => open(tab.dataset.tab));
  tab.addEventListener("keydown", event => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!move) return;
    event.preventDefault();
    open(keys[(keys.indexOf(active) + move + keys.length) % keys.length], { focus: true });
  });
}
addEventListener("hashchange", () => {
  const key = location.hash.slice(1);
  if (keys.includes(key) && key !== active) open(key);
});

open(active);

// The quote request opens over the designer and closes with its button, Escape or a click outside.
const request = $("#request-dialog");
$("#request-open").addEventListener("click", () => request.showModal());
$("#request-close").addEventListener("click", () => request.close());
request.addEventListener("click", event => { if (event.target === request) request.close(); });

// The 3D view loads after the controls and the quote, which work without it.
try {
  const [{ createScene }] = await Promise.all([
    import("./scene.js"),
    // The labels in the model are drawn with the page's typeface, so wait for it.
    document.fonts.load('600 30px "Archivo Variable"').catch(() => {}),
  ]);
  const viewButtons = [...document.querySelectorAll("[data-view]")];
  scene = createScene(canvas, {
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    onView: name => viewButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.view === name))),
  });
  $("#view-tools").hidden = false;
  for (const button of viewButtons) button.addEventListener("click", () => scene.view(button.dataset.view));
  $("#zoom-in").addEventListener("click", () => scene.zoomBy(0.8));
  $("#zoom-out").addEventListener("click", () => scene.zoomBy(1.25));
  draw({ reset: true });
} catch {
  canvas.hidden = true;
  $("#model-missing").hidden = false;
}
