// What a customer can choose for each product, and the parts and price that follow.
// Sizes come from IPP. Nothing here touches the page, so it runs in tests as well.
import { prices, framePrice } from "./prices.js";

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

const BEAMS = [8, 9, 10, 12];
/**
 * How many pallets sit side by side on one beam level. `pallet` is the pallet's length along
 * the beam in inches, and each pallet needs 4 in clear on both sides.
 */
export const palletsPerLevel = c => Math.max(1, Math.floor((c.beam * 12 - 4) / (c.pallet + 4)));
/** Every place a pallet can go: the floor and each beam level, in every bay. */
export const palletPositions = c => c.bays * (c.levels + 1) * palletsPerLevel(c);

const SIDES = { front: "Front", back: "Back", left: "Left", right: "Right" };
const sideSpan = (c, side) => (side === "left" || side === "right" ? c.width : c.length);

/**
 * Where the stair landing meets the deck: which side, how far along it, how long that side is,
 * and which way the stairs run down beside the deck (1 is away from the left or back corner).
 * They run toward the end with more room.
 */
export function stairPoint(c) {
  const span = sideSpan(c, c.stairSide);
  const along = clamp(Math.round((span * c.stairAt) / 50) / 2, 2, span - 2);
  return { side: c.stairSide, along, span, down: along <= span / 2 ? 1 : -1 };
}

/** Steps are 7.5 in high or a little less, and 10 in deep. */
export function stairSteps(c) {
  const steps = Math.ceil((c.height * 12) / 7.5);
  return { steps, riser: c.height / steps, tread: 10 / 12, run: ((steps - 1) * 10) / 12 };
}

/** The 6 ft pallet gate sits on the front edge, or on the left when the stairs take the front. */
export function gatePoint(c) {
  if (!c.gate) return null;
  const side = c.stairSide === "front" ? "left" : "front";
  const span = sideSpan(c, side);
  return { side, span, along: clamp(Math.round(span * 0.3), 4, span - 4) };
}

/** Columns along the length and across the width: one every 15 ft or less. */
export const mezzanineGrid = c => [Math.ceil(c.length / 15) + 1, Math.ceil(c.width / 15) + 1];

export const products = {
  rack: {
    name: "Pallet rack",
    blurb: "Selective pallet rack: upright frames joined by beams, with wire decking if you want it.",
    brochure: "/docs/pallet-racks.pdf",
    defaults: { depth: 42, height: 16, bracing: "z", bays: 3, beam: 8, levels: 3, decks: true, pallet: 40, loads: false },
    fields: [
      { key: "depth", group: "Uprights", label: "Width", hint: "Front to back", type: "choice", options: choices([36, 42, 48], "in") },
      { key: "height", group: "Uprights", label: "Height", type: "range", min: 10, max: 30, step: 2, ends: ["10 ft", "30 ft"], show: c => `${c.height} ft` },
      { key: "bracing", group: "Uprights", label: "Side bracing", type: "choice", options: [{ value: "z", label: "Z" }, { value: "x", label: "X" }] },
      { key: "bays", group: "Beams", label: "Bays in a row", type: "count", min: 1, max: 20 },
      { key: "beam", group: "Beams", label: "Beam length", type: "choice", options: choices(BEAMS, "ft") },
      { key: "levels", group: "Beams", label: "Beam levels", hint: "A taller rack fits more", type: "count", min: 2, max: 6 },
      { key: "decks", group: "Options", label: "Wire decking on every level", type: "toggle" },
      // A standard pallet is 48 x 40 in and goes in with its 40 in side along the beam. Longer
      // loads, up to 6 ft, go in sideways, so they take up beam length and not upright depth.
      { key: "pallet", group: "Pallets", label: "Pallet length", hint: "Along the beam", type: "choice", reveals: "loads",
        options: [{ value: 40, label: "40 in" }, { value: 48, label: "4 ft" }, { value: 60, label: "5 ft" }, { value: 72, label: "6 ft" }],
        note(c) {
          const fits = palletsPerLevel(c);
          const longer = BEAMS.find(beam => beam > c.beam && palletsPerLevel({ ...c, beam }) > fits);
          return `${fits} ${fits === 1 ? "fits" : "fit"} on each ${c.beam} ft beam level, ${palletPositions(c)} pallet positions with the floor.`
            + (longer ? ` A ${longer} ft beam fits ${palletsPerLevel({ ...c, beam: longer })}.` : "");
        } },
      { key: "loads", group: "Pallets", label: "Show pallets in the model", hint: "Not part of the quote", type: "toggle", quoted: false },
    ],
    limits: c => ({ levels: { max: rackLevels(c.height) } }),
    size: c => `${feet(rackLength(c))} long × ${c.depth} in deep × ${c.height} ft high`,
    facts: c => [`Pallets per beam level: ${palletsPerLevel(c)}`, `Pallet positions: ${palletPositions(c)}, counting the floor`],
    parts(c) {
      const p = prices.rack;
      // The price list is old, so each price on it is raised by the same share.
      const raised = listed => listed * (1 + p.increase);
      const uprights = c.bays + 1;
      const [decks, deckWidth] = p.decksPerLevel[c.beam];
      return [
        part("Upright frames", `${c.depth} in wide, ${c.height} ft high, ${c.bracing.toUpperCase()} bracing`, uprights,
          raised(framePrice(c.depth, c.height))),
        part("Beams", `${c.beam} ft long, ${c.levels} levels`, c.bays * c.levels * 2, raised(p.beam[c.beam])),
        c.decks && part("Wire decks", `${c.depth} in deep, ${deckWidth} in wide`, c.bays * c.levels * decks, raised(p.deck[c.depth][deckWidth])),
        part("Floor anchors", "1/2 in wedge anchors, 4 per upright frame", uprights * 4, raised(p.anchor)),
      ];
    },
  },

  shelving: {
    name: "Shelving",
    blurb: "Steel shelving, open with X braces or closed with solid sides and backs.",
    brochure: "/docs/shelving-and-catwalk-systems.pdf",
    defaults: { height: 8, width: 36, depth: 18, sides: "x", shelves: 5, units: 3 },
    fields: [
      { key: "height", group: "Unit size", label: "Height", type: "choice", options: choices([6, 8, 10, 12], "ft") },
      { key: "width", group: "Unit size", label: "Width", hint: "Of one unit", type: "choice", options: choices([36, 48], "in") },
      { key: "depth", group: "Unit size", label: "Depth", type: "choice", options: choices([12, 18, 24], "in") },
      { key: "sides", group: "Build", label: "Sides and back", type: "choice", options: [{ value: "x", label: "X braces" }, { value: "solid", label: "Solid panels" }] },
      { key: "shelves", group: "Build", label: "Shelves per unit", type: "count", min: 2, max: 13 },
      { key: "units", group: "Build", label: "Units in a row", type: "count", min: 1, max: 20 },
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
    blurb: "A steel platform with decking, handrail, stairs to a landing and a pallet gate.",
    brochure: "/docs/mezzanine.pdf",
    defaults: { height: 10, width: 20, length: 30, stairSide: "right", stairAt: 0, gate: true },
    fields: [
      { key: "height", group: "Platform", label: "Height", hint: "Floor to deck", type: "range", min: 8, max: 16, step: 1, ends: ["8 ft", "16 ft"], show: c => `${c.height} ft` },
      { key: "width", group: "Platform", label: "Width", type: "range", min: 10, max: 60, step: 1, ends: ["10 ft", "60 ft"], show: c => `${c.width} ft` },
      { key: "length", group: "Platform", label: "Length", type: "range", min: 10, max: 100, step: 1, ends: ["10 ft", "100 ft"], show: c => `${c.length} ft` },
      { key: "stairSide", group: "Stairs", label: "Stairs side", type: "choice", options: Object.entries(SIDES).map(([value, label]) => ({ value, label })) },
      { key: "stairAt", group: "Stairs", label: "Landing position", type: "range", min: 0, max: 100, step: 5,
        show(c) {
          const { side, along } = stairPoint(c);
          return `${feet(along)} from the ${side === "left" || side === "right" ? "back" : "left"} corner`;
        } },
      { key: "gate", group: "Options", label: "Pallet gate for loading the deck", type: "toggle" },
    ],
    limits: () => ({}),
    size: c => `${c.length} ft long × ${c.width} ft wide × ${c.height} ft high`,
    parts(c) {
      const p = prices.mezzanine;
      const [across, deep] = mezzanineGrid(c);
      return [
        part("Platform", `Steel frame and decking on ${across * deep} columns`, c.width * c.length,
          p.perSquareFoot + p.tallPerSquareFoot * Math.max(0, c.height - 10), "sq ft"),
        part("Handrail", "42 in high, two rails, around the open edges", 2 * (c.width + c.length) - 3 - (c.gate ? 6 : 0), p.railPerFoot, "ft"),
        part("Stairs", `${stairSteps(c).steps} steps beside the deck to a landing at ${c.height} ft, 36 in wide, handrails on both sides`, 1, p.stairs.base + p.stairs.perFoot * c.height),
        c.gate && part("Pallet gate", "6 ft wide safety gate on the deck edge", 1, p.gate),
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

/** A setting as the designer shows it: "42 in", "Z", "Yes". */
function chosen(field, config) {
  if (field.show) return field.show(config);
  if (field.type === "toggle") return config[field.key] ? "Yes" : "No";
  if (field.type === "choice") return field.options.find(option => option.value === config[field.key]).label;
  return String(config[field.key]);
}

/**
 * The quote as plain text, for the request that goes to IPP: every setting the customer chose,
 * then every part with its quantity, unit price and line total.
 */
export function quoteText(q) {
  const settings = product(q.key).fields.filter(field => field.quoted !== false);
  return [
    `${q.name} quote`,
    `Overall size: ${q.size}`,
    "",
    "Chosen in the designer",
    ...settings.map(field => `${field.label}: ${chosen(field, q.config)}`),
    ...(product(q.key).facts?.(q.config) ?? []),
    "",
    "Parts",
    ...q.lines.flatMap((item, index) => [
      `${index + 1}. ${item.name}: ${item.detail}`,
      `   ${amount(item)} at ${usd(item.price)} ${item.unit === "each" ? "each" : "per " + item.unit} = ${usd(item.total)}`,
    ]),
    "",
    `Estimated total: ${usd(q.total)}`,
    "This is an estimate. Freight, installation and tax are not included.",
  ].join("\n");
}

export { amount };
