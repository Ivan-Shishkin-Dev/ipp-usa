import { addItem, read, write } from "./cart-store.js";

// Photos: one large picture at a time, picked from the row of small ones.
const slides = [...document.querySelectorAll("#photos [data-slide]")];
const thumbs = [...document.querySelectorAll("#photos [data-thumb]")];
function showSlide(index) {
  slides.forEach((slide, i) => {
    slide.hidden = i !== index;
    if (i !== index) slide.querySelector("video")?.pause();
  });
  thumbs.forEach((thumb, i) => (i === index ? thumb.setAttribute("aria-current", "true") : thumb.removeAttribute("aria-current")));
}
thumbs.forEach((thumb, index) => thumb.addEventListener("click", () => showSlide(index)));

const form = document.querySelector("#buy");
const qty = form.elements.qty;
const selects = [...form.querySelectorAll("[data-option]")];

// Picking a color shows the photo of that color.
for (const select of selects) {
  select.addEventListener("change", () => {
    const media = select.selectedOptions[0]?.dataset.media;
    if (media !== undefined) showSlide(Number(media));
  });
}

for (const button of form.querySelectorAll("[data-step]")) {
  button.addEventListener("click", () => {
    qty.value = Math.min(999, Math.max(1, (Number(qty.value) || 1) + Number(button.dataset.step)));
  });
}

form.addEventListener("submit", event => {
  event.preventDefault();
  const option = selects.map(select => `${select.name}: ${select.value}`).join(", ");
  const amount = Math.min(999, Math.max(1, Math.floor(Number(qty.value)) || 1));
  write(addItem(read(), { slug: form.dataset.slug, option, qty: amount }));
  const status = document.querySelector("#buy-status");
  status.querySelector("[data-text]").textContent = `Added ${amount} × ${form.dataset.name} to your cart.`;
  status.hidden = false;
});
