import { mailtoHref, messageBody } from "./form-logic.js";

// Every form on the site works the same way. With PUBLIC_FORM_ENDPOINT set at build time,
// the form posts to that address. Without it, the visitor's email app opens with the message filled in.
const endpoint = import.meta.env.PUBLIC_FORM_ENDPOINT;
const inbox = "sales@industrialproductsplus.com";
const help = "Please try again, call 714-641-8100, or email " + inbox + ".";

// A field's label is the text that starts its <label>.
const labelOf = field => field.dataset.label || field.labels?.[0]?.firstChild?.textContent.trim() || field.name;

function fields(form) {
  return [...form.elements]
    .filter(field => field.name && !field.disabled && (field.type !== "checkbox" || field.checked))
    .map(field => [labelOf(field), field.value]);
}

for (const form of document.querySelectorAll("form[data-form]")) {
  const status = form.querySelector("[data-status]");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    if (submit.disabled) return;
    const pairs = fields(form);
    const subject = form.dataset.subject + " from ipp-usa.com";

    if (!endpoint) {
      location.href = mailtoHref(inbox, subject, messageBody(pairs));
      status.textContent = "Your email app opened with this message. Press send there to finish.";
      return;
    }

    submit.disabled = true;
    form.setAttribute("aria-busy", "true");
    status.textContent = "Sending...";
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ form: form.dataset.form, subject, page: location.href, fields: Object.fromEntries(pairs) }),
      });
      if (!response.ok) throw new Error(String(response.status));
      form.reset();
      form.dispatchEvent(new CustomEvent("form:sent", { bubbles: true }));
      if (form.dataset.redirect) location.href = form.dataset.redirect;
      else status.textContent = form.dataset.success;
    } catch {
      status.textContent = "We could not send this. " + help;
    } finally {
      submit.disabled = false;
      form.removeAttribute("aria-busy");
    }
  });
}
