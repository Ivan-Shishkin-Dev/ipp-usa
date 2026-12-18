// What a customer can choose for each product, and the parts and price that follow.
// Sizes come from IPP. Nothing here touches the page, so it runs in tests as well.
import { prices } from "./prices.js";

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const cents = dollars => Math.round(dollars * 100);
const choices = (values, unit) => values.map(value => ({ value, label: `${value} ${unit}` }));

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const usd = amount => dollars.format(amount / 100);

/** 24.75 becomes "24 ft 9 in". */
export function feet(length) {
  const inches = Math.round(length * 12);
  const ft = Math.floor(inches / 12);
  const rest = inches % 12;
  return [ft && `${ft} ft`, (rest || !ft) && `${rest} in`].filter(Boolean).join(" ");
}

const part = (name, detail, qty, price, unit = "each") => ({ name, detail, qty, unit, price: cents(price), total: qty * cents(price) });

// A rack's top beam sits 2 ft below the top of the uprights, and levels need 4 ft each.
const rackLevels = height => Math.min(6, Math.floor(height / 4));
export const rackLength = c => c.bays * c.beam + (c.bays + 1) * 0.25;

const SIDES = { front: "Front", back: "Back", left: "Left", right: "Right" };

/** Where the ladder meets the deck: which side, how far along it, and how long that side is. */
export function ladderPoint(c) {
  const span = c.ladderSide === "left" || c.ladderSide === "right" ? c.width : c.length;
  const along = clamp(Math.round((span * c.ladderAt) / 50) / 2, 2, span - 2);
  return { side: c.ladderSide, along, span };
}

/** Columns along the length and across the width: one every 15 ft or less. */
export const mezzanineGrid = c => [Math.ceil(c.length / 15) + 1, Math.ceil(c.width / 15) + 1];

export const products = {
  rack: {
    name: "Pallet rack",
    blurb: "Selective pallet rack: upright frames joined by beams, with wire decking if you want it.",
    brochure: "/docs/pallet-racks.pdf",
    defaults: { depth: 42, height: 16, bracing: "z", bays: 3, beam: 8, levels: 3, decks: false },
    fields: [
      { key: "depth", label: "Upright width", hint: "Front to back", type: "choice", options: choices([36, 42, 48], "in") },
      { key: "height", label: "Upright height", type: "range", min: 10, max: 30, step: 2, show: c => `${c.height} ft` },
      { key: "bracing", label: "Side bracing", type: "choice", options: [{ value: "z", label: "Z" }, { value: "x", label: "X" }] },
      { key: "bays", label: "Bays in a row", type: "count", min: 1, max: 20 },
      { key: "beam", label: "Beam length", type: "choice", options: choices([8, 9, 10, 12], "ft") },
      { key: "levels", label: "Beam levels", hint: "A taller rack fits more", type: "count", min: 2, max: 6 },
      { key: "decks", label: "Wire decking on every level", type: "toggle" },
    ],
    limits: c => ({ levels: { max: rackLevels(c.height) } }),
    size: c => `${feet(rackLength(c))} long × ${c.depth} in deep × ${c.height} ft high`,
    parts(c) {
      const p = prices.rack;
      const uprights = c.bays + 1;
      return [
        part("Upright frames", `${c.depth} in wide, ${c.height} ft high, ${c.bracing.toUpperCase()} bracing`, uprights,
          p.upright.base + p.upright.perFoot * c.height + p.upright.depth[c.depth]),
        part("Beams", `${c.beam} ft long, ${c.levels} levels`, c.bays * c.levels * 2, p.beam[c.beam]),
        c.decks && part("Wire decks", `${c.depth} in deep`, c.bays * c.levels * (c.beam === 12 ? 3 : 2), p.deck[c.depth]),
        part("Floor anchors", "4 per upright frame", uprights * 4, p.anchor),
      ];
    },
  },

  shelving: {
    name: "Shelving",
    blurb: "Steel shelving, open with X braces or closed with solid sides and backs.",
    brochure: "/docs/shelving-and-catwalk-systems.pdf",
    defaults: { height: 8, width: 36, depth: 18, sides: "x", shelves: 5, units: 3 },
    fields: [
      { key: "height", label: "Height", type: "choice", options: choices([6, 8, 10, 12], "ft") },
      { key: "width", label: "Width", hint: "Of one unit", type: "choice", options: choices([36, 48], "in") },
      { key: "depth", label: "Depth", type: "choice", options: choices([12, 18, 24], "in") },
      { key: "sides", label: "Sides and back", type: "choice", options: [{ value: "x", label: "X braces" }, { value: "solid", label: "Solid panels" }] },
      { key: "shelves", label: "Shelves per unit", type: "count", min: 2, max: 13 },
      { key: "units", label: "Units in a row", type: "count", min: 1, max: 20 },
    ],
    // Shelves can sit as close as 1 ft apart.
    limits: c => ({ shelves: { max: c.height + 1 } }),
    size: c => `${feet((c.units * c.width) / 12)} wide × ${c.depth} in deep × ${c.height} ft high`,
    parts(c) {
      const p = prices.shelving;
      const panel = inches => p.panelPerSquareFoot * (inches / 12) * c.height;
      return [
        part("Posts", `${c.height} ft high`, 2 * (c.units + 1), p.postPerFoot * c.height),
        part("Shelves", `${c.width} × ${c.depth} in`, c.units * c.shelves, p.shelf.base + p.shelf.perSquareInch * c.width * c.depth),
        ...(c.sides === "solid"
          ? [part("Back panels", `${c.width} in × ${c.height} ft`, c.units, panel(c.width)),
            part("Side panels", `${c.depth} in × ${c.height} ft`, c.units + 1, panel(c.depth))]
          : [part("X braces", "One on each back and each side", 2 * c.units + 1, p.brace)]),
      ];
    },
  },

  mezzanine: {
    name: "Mezzanine",
    blurb: "A steel platform with decking, handrail, a ladder and a safety gate.",
    brochure: "/docs/mezzanine.pdf",
    defaults: { height: 10, width: 20, length: 30, ladderSide: "front", ladderAt: 50 },
    fields: [
      { key: "height", label: "Height", hint: "Floor to deck", type: "range", min: 8, max: 16, step: 1, show: c => `${c.height} ft` },
      { key: "width", label: "Width", type: "range", min: 10, max: 60, step: 1, show: c => `${c.width} ft` },
      { key: "length", label: "Length", type: "range", min: 10, max: 100, step: 1, show: c => `${c.length} ft` },
      { key: "ladderSide", label: "Ladder side", type: "choice", options: Object.entries(SIDES).map(([value, label]) => ({ value, label })) },
      { key: "ladderAt", label: "Ladder position", type: "range", min: 0, max: 100, step: 5,
        show(c) {
          const { side, along } = ladderPoint(c);
          return `${feet(along)} from the ${side === "left" || side === "right" ? "back" : "left"} corner`;
        } },
    ],
    limits: () => ({}),
    size: c => `${c.length} ft long × ${c.width} ft wide × ${c.height} ft high`,
    parts(c) {
      const p = prices.mezzanine;
      const [across, deep] = mezzanineGrid(c);
      return [
        part("Platform", `Steel frame and decking on ${across * deep} columns`, c.width * c.length,
          p.perSquareFoot + p.tallPerSquareFoot * Math.max(0, c.height - 10), "sq ft"),
        part("Handrail", "42 in high, around the open edges", 2 * (c.width + c.length) - 3, p.railPerFoot, "ft"),
        part("Ladder", `Fixed steel, to a ${c.height} ft deck on the ${SIDES[c.ladderSide].toLowerCase()} side`, 1, p.ladder.base + p.ladder.perFoot * c.height),
        part("Safety gate", "Self-closing, at the top of the ladder", 1, p.gate),
      ];
    },
  },
};

const product = key => {
  if (!Object.hasOwn(products, key)) throw new Error(`Unknown product: ${key}`);
  return products[key];
};

/** The limits that depend on other settings, such as beam levels on rack height. */
export const limits = (key, settings) => product(key).limits({ ...product(key).defaults, ...settings });

function fit(field, value, fallback, limit = {}) {
  if (field.type === "toggle") return value === true || value === "true" || value === "on";
  if (field.type === "choice") {
    const found = field.options.find(option => String(option.value) === String(value).toLowerCase());
    return found ? found.value : fallback;
  }
  const n = Number(value);
  if (value === null || value === "" || !Number.isFinite(n)) return fallback;
  const step = field.step ?? 1;
  return clamp(field.min + Math.round((n - field.min) / step) * step, limit.min ?? field.min, limit.max ?? field.max);
}

/** Settings that are safe to draw and price: anything missing or out of range is corrected. */
export function normalize(key, settings) {
  const { defaults, fields, limits: limit } = product(key);
  const result = { ...defaults };
  for (const field of fields) {
    const value = settings?.[field.key];
    const fitted = fit(field, value ?? defaults[field.key], defaults[field.key], limit(result)[field.key]);
    // A default that no longer fits, such as 3 beam levels on a 10 ft rack, is clamped too.
    result[field.key] = fitted;
  }
  return result;
}

export function quote(key, settings) {
  const config = normalize(key, settings);
  const lines = product(key).parts(config).filter(Boolean);
  return {
    key,
    name: product(key).name,
    config,
    size: product(key).size(config),
    lines,
    total: lines.reduce((sum, item) => sum + item.total, 0),
  };
}

const amount = item => `${item.qty.toLocaleString("en-US")}${item.unit === "each" ? "" : " " + item.unit}`;

/** The quote as plain text, for the request that goes to IPP. */
export function quoteText(q) {
  return [
    q.name,
    `Overall size: ${q.size}`,
    ...q.lines.map(item => `${amount(item)} × ${item.name} (${item.detail}) at ${usd(item.price)} = ${usd(item.total)}`),
    `Estimated total: ${usd(q.total)}`,
    "This is a rough estimate. Freight, installation and tax are not included.",
  ].join("\n");
}

export { amount };
