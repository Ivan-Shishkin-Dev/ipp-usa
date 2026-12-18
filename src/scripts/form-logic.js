/** One "Label: value" line per filled field. An answer that runs over several lines gets a block of its own. */
export function messageBody(pairs) {
  return pairs
    .map(([label, value]) => [label, String(value).trim()])
    .filter(([, value]) => value)
    .map(([label, value]) => (value.includes("\n") ? `\n${label}:\n${value}` : `${label}: ${value}`))
    .join("\n")
    .trim();
}

export function mailtoHref(to, subject, body) {
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
