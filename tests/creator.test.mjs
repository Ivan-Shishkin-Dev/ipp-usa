import test from "node:test";
import assert from "node:assert/strict";
import { products, normalize, limits, quote, quoteText, usd, feet, stairPoint, stairSteps, gatePoint, palletsPerLevel, palletPositions } from "../src/scripts/creator/products.js";
import { members, dimensions, bounds } from "../src/scripts/creator/geometry.js";
import { prices, framePrice } from "../src/scripts/creator/prices.js";

const count = (list, part) => list.filter(member => member.part === part).length;
const line = (q, name) => q.lines.find(item => item.name === name);

test("there are three products, each with defaults that are already valid", () => {
  assert.deepEqual(Object.keys(products), ["rack", "shelving", "mezzanine"]);
  for (const key of Object.keys(products)) assert.deepEqual(normalize(key, products[key].defaults), products[key].defaults);
});

test("an unknown product or missing settings fall back to the defaults", () => {
  assert.deepEqual(normalize("rack", null), products.rack.defaults);
  assert.deepEqual(normalize("rack", { depth: "banana", height: "tall" }), products.rack.defaults);
  assert.throws(() => normalize("lockers", {}));
});

test("pallet rack sizes stay inside what IPP offers", () => {
  assert.equal(normalize("rack", { depth: 40 }).depth, 42);
  assert.equal(normalize("rack", { depth: "48" }).depth, 48);
  assert.equal(normalize("rack", { height: 4 }).height, 10);
  assert.equal(normalize("rack", { height: 99 }).height, 30);
  assert.equal(normalize("rack", { height: 17 }).height, 18);
  assert.equal(normalize("rack", { bracing: "X" }).bracing, "x");
  assert.equal(normalize("rack", { bays: 0 }).bays, 1);
  assert.equal(normalize("rack", { bays: 500 }).bays, 20);
  assert.equal(normalize("rack", { beam: 11 }).beam, 8);
});

test("a short rack can't have more beam levels than fit", () => {
  assert.equal(limits("rack", { height: 10 }).levels.max, 2);
  assert.equal(limits("rack", { height: 16 }).levels.max, 4);
  assert.equal(limits("rack", { height: 30 }).levels.max, 6);
  assert.equal(normalize("rack", { height: 10, levels: 6 }).levels, 2);
  assert.equal(normalize("rack", { height: 30, levels: 6 }).levels, 6);
  assert.equal(normalize("rack", { height: 30, levels: 0 }).levels, 2);
});

test("pallet rack parts are counted from bays and levels", () => {
  const q = quote("rack", { depth: 42, height: 16, bracing: "z", bays: 3, beam: 8, levels: 3, decks: false });
  assert.equal(line(q, "Upright frames").qty, 4);
  assert.equal(line(q, "Upright frames").detail, "42 in wide, 16 ft high, Z bracing");
  assert.equal(line(q, "Beams").qty, 18);
  assert.equal(line(q, "Floor anchors").qty, 16);
  assert.equal(line(q, "Wire decks"), undefined);
  assert.equal(q.size, "25 ft long × 42 in deep × 16 ft high");
});

test("wire decking adds two decks per level, three on 12 ft beams", () => {
  assert.equal(line(quote("rack", { bays: 3, levels: 3, beam: 8, decks: true }), "Wire decks").qty, 18);
  assert.equal(line(quote("rack", { bays: 2, levels: 2, beam: 12, decks: true }), "Wire decks").qty, 12);
});

test("rack prices are the supplier list raised 3%", () => {
  assert.equal(prices.rack.increase, 0.03);
  const q = quote("rack", { depth: 42, height: 16, bays: 3, beam: 8, levels: 3, decks: true });
  assert.equal(line(q, "Upright frames").price, 16064); // $155.96 on the list
  assert.equal(line(q, "Beams").price, 3144); // $30.52
  assert.equal(line(q, "Wire decks").price, 1952); // $18.95
  assert.equal(line(q, "Wire decks").detail, "42 in deep, 46 in wide");
  assert.equal(line(q, "Floor anchors").price, 134); // $1.30
  assert.equal(q.total, 158128);
});

test("wire decks match the beam length: 46, 52 or 58 in wide", () => {
  const deck = settings => line(quote("rack", { decks: true, ...settings }), "Wire decks");
  assert.equal(deck({ depth: 48, beam: 9 }).detail, "48 in deep, 52 in wide");
  assert.equal(deck({ depth: 48, beam: 9 }).price, 2516); // $24.43
  assert.equal(deck({ depth: 36, beam: 10 }).price, 2075); // $20.15
  assert.equal(deck({ depth: 36, beam: 12 }).price, 1636); // $15.88
});

test("a frame size the list lacks is priced from its neighbours", () => {
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.005, `${actual} is not ${expected}`);
  assert.equal(framePrice(48, 20), 204.28);
  close(framePrice(42, 14), (120.41 + 155.96) / 2); // halfway between 12 and 16 ft
  assert.equal(framePrice(42, 24), 301.39); // heavy duty above 20 ft
  close(framePrice(42, 22), (256.5 + 301.39) / 2);
  close(framePrice(48, 30), 308.14 + 6 * ((308.14 - 260.31) / 4)); // past the list, same rate per foot
  close(framePrice(36, 20), 150.12 + 4 * ((150.12 - 116.9) / 4));
  close(framePrice(36, 24), 301.39 * 0.967); // no 36 in heavy frame on the list
  for (const depth of [36, 42, 48]) {
    for (let height = 12; height < 30; height += 2) assert.ok(framePrice(depth, height + 2) > framePrice(depth, height), `${depth} in, ${height} ft`);
  }
});

test("upright price grows with height and width", () => {
  const price = settings => line(quote("rack", settings), "Upright frames").price;
  assert.equal(price({ depth: 42, height: 16 }), 16064);
  assert.ok(price({ depth: 48, height: 16 }) > price({ depth: 36, height: 16 }));
  assert.ok(price({ depth: 42, height: 30 }) > price({ depth: 42, height: 10 }));
  assert.equal(price({ depth: 42, height: 16, bracing: "x" }), price({ depth: 42, height: 16, bracing: "z" }));
});

test("every quote's total is the sum of its lines", () => {
  for (const key of Object.keys(products)) {
    const q = quote(key, products[key].defaults);
    assert.ok(q.lines.length >= 3);
    for (const item of q.lines) assert.equal(item.total, item.qty * item.price);
    assert.equal(q.total, q.lines.reduce((sum, item) => sum + item.total, 0));
    assert.ok(Number.isInteger(q.total) && q.total > 0);
  }
});

test("shelving sizes stay inside what IPP offers", () => {
  assert.equal(normalize("shelving", { height: 7 }).height, 8);
  assert.equal(normalize("shelving", { height: 12 }).height, 12);
  assert.equal(normalize("shelving", { width: 24 }).width, 36);
  assert.equal(normalize("shelving", { width: 48 }).width, 48);
  assert.equal(normalize("shelving", { depth: 36 }).depth, 18);
  assert.equal(normalize("shelving", { depth: 12 }).depth, 12);
  assert.equal(normalize("shelving", { sides: "glass" }).sides, "x");
  assert.equal(normalize("shelving", { height: 6, shelves: 40 }).shelves, 7);
  assert.equal(normalize("shelving", { units: 0 }).units, 1);
});

test("shelving units in a row share posts", () => {
  const open = quote("shelving", { height: 8, width: 36, depth: 18, sides: "x", shelves: 5, units: 2 });
  assert.equal(line(open, "Posts").qty, 6);
  assert.equal(line(open, "Shelves").qty, 10);
  assert.equal(line(open, "X braces").qty, 5);
  assert.equal(line(open, "Back panels"), undefined);
  assert.equal(open.size, "6 ft wide × 18 in deep × 8 ft high");

  const closed = quote("shelving", { height: 8, width: 36, depth: 18, sides: "solid", shelves: 5, units: 2 });
  assert.equal(line(closed, "Back panels").qty, 2);
  assert.equal(line(closed, "Side panels").qty, 3);
  assert.equal(line(closed, "X braces"), undefined);
  assert.ok(closed.total > open.total);
});

test("a mezzanine is priced by its floor area, rail, stairs and gate", () => {
  const q = quote("mezzanine", { height: 10, width: 20, length: 30, stairSide: "front", stairAt: 50, gate: true });
  assert.equal(line(q, "Platform").qty, 600);
  assert.equal(line(q, "Platform").unit, "sq ft");
  assert.equal(line(q, "Handrail").qty, 91);
  assert.equal(line(q, "Stairs").qty, 1);
  assert.equal(line(q, "Stairs").price, 540000);
  assert.match(line(q, "Stairs").detail, /^16 steps beside the deck to a landing at 10 ft/);
  assert.equal(line(q, "Pallet gate").qty, 1);
  assert.equal(q.size, "30 ft long × 20 ft wide × 10 ft high");
  const tall = quote("mezzanine", { height: 14, width: 20, length: 30 });
  assert.ok(line(tall, "Platform").price > line(q, "Platform").price);
  assert.ok(line(tall, "Stairs").price > line(q, "Stairs").price);
});

test("leaving out the pallet gate closes the rail and drops the line", () => {
  const q = quote("mezzanine", { height: 10, width: 20, length: 30, gate: false });
  assert.equal(line(q, "Handrail").qty, 97);
  assert.equal(line(q, "Pallet gate"), undefined);
  assert.equal(gatePoint(q.config), null);
});

test("mezzanine sizes are clamped", () => {
  const m = normalize("mezzanine", { height: 2, width: 500, length: 3, stairSide: "roof", stairAt: 180 });
  assert.deepEqual(m, { height: 8, width: 60, length: 10, stairSide: "right", stairAt: 100, gate: true });
  assert.equal(normalize("mezzanine", null).stairAt, 0);
});

test("the landing stays on its side of the deck and the stairs run toward the roomier end", () => {
  assert.deepEqual(stairPoint({ width: 20, length: 30, stairSide: "front", stairAt: 50 }), { side: "front", along: 15, span: 30, down: 1 });
  assert.deepEqual(stairPoint({ width: 20, length: 30, stairSide: "back", stairAt: 0 }), { side: "back", along: 2, span: 30, down: 1 });
  assert.deepEqual(stairPoint({ width: 20, length: 30, stairSide: "back", stairAt: 100 }), { side: "back", along: 28, span: 30, down: -1 });
  assert.deepEqual(stairPoint({ width: 20, length: 30, stairSide: "left", stairAt: 100 }), { side: "left", along: 18, span: 20, down: -1 });
});

test("steps are never higher than 7.5 in", () => {
  for (const height of [8, 10, 13, 16]) {
    const { steps, riser, run } = stairSteps({ height });
    assert.ok(riser * 12 <= 7.5 && riser * 12 > 6.5);
    assert.equal(Math.round(steps * riser * 1000), height * 1000);
    assert.ok(run > height);
  }
});

test("the pallet gate moves off the front edge when the stairs are there", () => {
  assert.equal(gatePoint({ width: 20, length: 30, stairSide: "right", gate: true }).side, "front");
  assert.equal(gatePoint({ width: 20, length: 30, stairSide: "front", gate: true }).side, "left");
});

test("money and lengths read naturally", () => {
  assert.equal(usd(28000), "$280.00");
  assert.equal(usd(2316500), "$23,165.00");
  assert.equal(feet(25), "25 ft");
  assert.equal(feet(24.75), "24 ft 9 in");
  assert.equal(feet(0.5), "6 in");
});

test("the quote text lists every part and says it is an estimate", () => {
  const q = quote("rack", products.rack.defaults);
  const text = quoteText(q);
  assert.match(text, /^Pallet rack quote\n/);
  assert.match(text, /Overall size: 25 ft long × 42 in deep × 16 ft high/);
  assert.ok(text.includes("1. Upright frames: 42 in wide, 16 ft high, Z bracing\n   4 at $160.64 each = $642.56"));
  assert.ok(text.includes("Chosen in the designer\nWidth: 42 in\nHeight: 16 ft\nSide bracing: Z\nBays in a row: 3\nBeam length: 8 ft\nBeam levels: 3\nWire decking on every level: Yes\n"));
  assert.ok(!text.includes("Show pallets"));
  const deck = quoteText(quote("mezzanine", products.mezzanine.defaults));
  assert.ok(deck.includes("Stairs side: Right\nLanding position: 2 ft from the back corner\nPallet gate for loading the deck: Yes"));
  assert.ok(deck.includes("1. Platform: Steel frame and decking on 9 columns\n   600 sq ft at $28.00 per sq ft = $16,800.00"));
  assert.ok(text.includes("Estimated total: " + usd(q.total)));
  assert.match(text, /estimate/i);
});

test("the pallet rack model has two columns per upright and two beams per level", () => {
  const list = members("rack", { depth: 42, height: 16, bracing: "z", bays: 3, beam: 8, levels: 3, decks: false, loads: false });
  assert.equal(count(list, "column"), 8);
  assert.equal(count(list, "foot"), 8);
  assert.equal(count(list, "clip"), 36);
  assert.equal(count(list, "pallet"), 0);
  assert.equal(count(list, "beam"), 18);
  assert.equal(count(list, "wire"), 0);
  const box = bounds(list.filter(member => member.part === "column"));
  assert.equal(box.max[1], 16);
  assert.equal(box.max[0] - box.min[0], 25);
  assert.equal(Math.round((box.max[2] - box.min[2]) * 12), 42);
});

test("X bracing draws more diagonals than Z bracing", () => {
  const z = members("rack", { ...products.rack.defaults, bracing: "z" });
  const x = members("rack", { ...products.rack.defaults, bracing: "x" });
  assert.ok(count(x, "brace") > count(z, "brace"));
  assert.equal(count(x, "column"), count(z, "column"));
});

test("wire decking shows one deck of wires per bay and level", () => {
  const list = members("rack", { ...products.rack.defaults, bays: 2, levels: 3, decks: true });
  assert.equal(count(list, "wire"), 6);
  assert.ok(count(list, "rod") > 6 * 20);
  assert.equal(count(members("rack", { ...products.rack.defaults, decks: false }), "rod"), 0);
});

test("showing pallets puts loads on the floor and on every level without changing the quote", () => {
  const settings = { ...products.rack.defaults, bays: 2, levels: 3, beam: 8 };
  const list = members("rack", { ...settings, loads: true });
  assert.equal(count(list, "pallet"), 2 * 4 * 2);
  assert.equal(count(list, "load"), count(list, "pallet"));
  assert.equal(count(members("rack", { ...settings, beam: 12, loads: true }), "pallet"), 2 * 4 * 3);
  assert.equal(quote("rack", { ...settings, loads: true }).total, quote("rack", { ...settings, loads: false }).total);
});

test("longer pallets take up beam length, so fewer fit on a level", () => {
  const fits = (pallet, beam) => palletsPerLevel({ pallet, beam });
  assert.deepEqual([8, 9, 10, 12].map(beam => fits(40, beam)), [2, 2, 2, 3]);
  assert.deepEqual([8, 9, 10, 12].map(beam => fits(48, beam)), [1, 2, 2, 2]);
  assert.deepEqual([8, 9, 10, 12].map(beam => fits(60, beam)), [1, 1, 1, 2]);
  assert.deepEqual([8, 9, 10, 12].map(beam => fits(72, beam)), [1, 1, 1, 1]);
  assert.equal(palletPositions(products.rack.defaults), 3 * 4 * 2);
  assert.equal(normalize("rack", { pallet: "60" }).pallet, 60);
  assert.equal(normalize("rack", { pallet: 55 }).pallet, 40);
});

test("the model draws pallets at the chosen length and the quote says how many fit", () => {
  const settings = { ...products.rack.defaults, bays: 2, levels: 3, beam: 8, loads: true };
  const long = members("rack", { ...settings, pallet: 72 }).filter(member => member.part === "pallet");
  assert.equal(long.length, 2 * 4 * 1);
  for (const pallet of long) assert.ok(Math.abs(pallet.max[0] - pallet.min[0] - 6) < 1e-9);
  assert.equal(count(members("rack", { ...settings, pallet: 60, beam: 12 }), "pallet"), 2 * 4 * 2);
  assert.equal(quote("rack", { ...settings, pallet: 72 }).total, quote("rack", settings).total);

  const note = products.rack.fields.find(field => field.key === "pallet").note;
  assert.equal(note(products.rack.defaults), "2 fit on each 8 ft beam level, 24 pallet positions with the floor. A 12 ft beam fits 3.");
  assert.equal(note({ ...products.rack.defaults, pallet: 72, beam: 12 }), "1 fits on each 12 ft beam level, 12 pallet positions with the floor.");
  const text = quoteText(quote("rack", { ...products.rack.defaults, pallet: 60 }));
  assert.ok(text.includes("Pallet length: 5 ft\nPallets per beam level: 1\nPallet positions: 12, counting the floor\n"));
});

test("the shelving model swaps braces for panels", () => {
  const open = members("shelving", { height: 8, width: 36, depth: 18, sides: "x", shelves: 5, units: 2 });
  assert.equal(count(open, "post"), 6);
  assert.equal(count(open, "shelf"), 10);
  assert.ok(count(open, "strap") > 0);
  assert.equal(count(open, "panel"), 0);

  const closed = members("shelving", { height: 8, width: 36, depth: 18, sides: "solid", shelves: 5, units: 2 });
  assert.equal(count(closed, "panel"), 5);
  assert.equal(count(closed, "strap"), 0);
  const box = bounds(closed.filter(member => member.part !== "person"));
  assert.equal(box.max[1], 8);
  assert.equal(Math.round(box.max[0] - box.min[0]), 6);
});

test("the mezzanine model has a deck, a landing, and open stairs beside the deck", () => {
  const settings = { height: 10, width: 20, length: 30, stairSide: "front", stairAt: 50, gate: true };
  const list = members("mezzanine", settings);
  assert.equal(count(list, "deck"), 1);
  assert.equal(count(list, "landing"), 1);
  assert.equal(count(list, "stringer"), 2);
  assert.equal(count(list, "tread"), 15);
  assert.equal(count(list, "riser"), 0);
  assert.ok(count(list, "stair-rail") >= 8);
  assert.ok(count(list, "gate") >= 4);
  assert.ok(count(list, "leg") >= 4);
  assert.equal(count(list, "leg"), count(list, "plate"));
  assert.ok(count(list, "knee") >= 4);
  const deck = list.find(member => member.part === "deck");
  assert.equal(deck.max[1], 10);
  assert.equal(deck.max[0] - deck.min[0], 30);
  assert.equal(deck.max[2] - deck.min[2], 20);
  // The landing sits outside the front edge at deck height, 3.5 ft square, at the middle.
  const landing = list.find(member => member.part === "landing");
  assert.deepEqual([landing.min[0], landing.max[0], landing.min[2], landing.max[2], landing.max[1]], [13.25, 16.75, 20, 23.5, 10]);
  // No deck rail runs through the 3 ft opening onto the landing.
  const crossing = list.filter(member => member.part === "rail" && member.min[2] > 19 && member.min[0] < 14.9 && member.max[0] > 15.1);
  assert.equal(crossing.length, 0);
  // The treads climb from the floor to one step below the landing, beside the deck and not out from it.
  const treads = bounds(list.filter(member => member.part === "tread"));
  assert.ok(treads.max[1] < 10 && treads.max[1] > 9.3);
  assert.ok(treads.min[2] >= 20 && treads.max[2] <= 23.5);
  assert.equal(treads.min[0], 16.75);
  assert.equal(Math.round((treads.max[0] - treads.min[0]) * 100), 1250);
});

test("the stairs turn to run toward the end of the side with more room", () => {
  const treads = stairAt => bounds(members("mezzanine", { height: 10, width: 20, length: 30, stairSide: "right", stairAt }).filter(member => member.part === "tread"));
  // From a landing at the back corner, down toward the front.
  assert.ok(treads(0).min[2] > 3.7 && treads(0).max[2] < 20);
  // From a landing at the front corner, down toward the back.
  assert.ok(treads(100).max[2] < 16.3 && treads(100).min[2] > 0);
});

test("without the pallet gate the model has no gate", () => {
  assert.equal(count(members("mezzanine", { gate: false }), "gate"), 0);
});

test("moving the stairs to another side moves them in the model", () => {
  const at = side => bounds(members("mezzanine", { height: 10, width: 20, length: 30, stairSide: side, stairAt: 50 }).filter(member => member.part === "tread"));
  assert.ok(at("front").max[2] > 20);
  assert.ok(at("back").min[2] < 0);
  assert.ok(at("left").min[0] < 0);
  assert.ok(at("right").max[0] > 30);
});

test("each model is labelled with its length, depth and height", () => {
  assert.deepEqual(dimensions("rack", products.rack.defaults).map(item => item.text), ["25 ft", "42 in", "16 ft"]);
  assert.deepEqual(dimensions("shelving", products.shelving.defaults).map(item => item.text), ["9 ft", "18 in", "8 ft"]);
  assert.deepEqual(dimensions("mezzanine", products.mezzanine.defaults).map(item => item.text), ["30 ft", "20 ft", "10 ft"]);
  for (const key of Object.keys(products)) {
    for (const item of dimensions(key, products[key].defaults)) {
      assert.equal(item.from.length, 3);
      assert.equal(Math.hypot(...item.out), 1);
    }
  }
});

test("dimension lines stay clear of the stairs", () => {
  const lines = side => dimensions("mezzanine", { height: 10, width: 20, length: 30, stairSide: side });
  // Along the front, and beyond the foot of the stairs when they come down the front.
  assert.ok(lines("right")[0].from[2] > 20 && lines("right")[0].from[2] < 25);
  assert.ok(lines("front")[0].from[2] > 20 + 3.5);
  // On the left, or on the right when the stairs take the left.
  assert.ok(lines("right")[1].from[0] < 0);
  assert.ok(lines("left")[1].from[0] > 30);
});

test("every model includes a 6 ft person for scale", () => {
  for (const key of Object.keys(products)) {
    const person = bounds(members(key, products[key].defaults).filter(member => member.part === "person"));
    assert.equal(person.min[1], 0);
    assert.equal(person.max[1], 6);
  }
});
