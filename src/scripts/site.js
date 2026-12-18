import { count, read } from "./cart-store.js";

// The cart count in the header, kept current across tabs.
const badges = document.querySelectorAll("[data-cart-count]");
const showCount = () => { for (const badge of badges) badge.textContent = count(read()); };
showCount();
document.addEventListener("cart:change", showCount);
addEventListener("storage", showCount);
addEventListener("pageshow", showCount);

// The phone menu closes after a tap, a click outside it, or Escape.
const menu = document.querySelector("#menu");
if (menu) {
  const close = () => { menu.open = false; };
  menu.querySelectorAll("a").forEach(link => link.addEventListener("click", close));
  document.addEventListener("click", event => { if (!menu.contains(event.target)) close(); });
  menu.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    close();
    menu.querySelector("summary").focus();
  });
}
