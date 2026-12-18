/** One "Label: value" line per filled field. */
export function messageBody(pairs) {
  return pairs.filter(([, value]) => String(value).trim()).map(([label, value]) => `${label}: ${String(value).trim()}`).join("\n");
}

export function mailtoHref(to, subject, body) {
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
