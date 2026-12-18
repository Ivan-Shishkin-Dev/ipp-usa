import test from "node:test";
import assert from "node:assert/strict";
import { products, normalize, limits, quote, quoteText, usd, feet, ladderPoint } from "../src/scripts/creator/products.js";
import { members, bounds } from "../src/scripts/creator/geometry.js";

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

test("upright price grows with height and width", () => {
  const price = settings => line(quote("rack", settings), "Upright frames").price;
  assert.equal(price({ depth: 42, height: 16 }), 28000);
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

test("a mezzanine is priced by its floor area, rail, ladder and gate", () => {
  const q = quote("mezzanine", { height: 10, width: 20, length: 30, ladderSide: "front", ladderAt: 50 });
  assert.equal(line(q, "Platform").qty, 600);
  assert.equal(line(q, "Platform").unit, "sq ft");
  assert.equal(line(q, "Handrail").qty, 97);
  assert.equal(line(q, "Ladder").qty, 1);
  assert.equal(line(q, "Ladder").price, 160000);
  assert.equal(line(q, "Safety gate").qty, 1);
  assert.equal(q.size, "30 ft long × 20 ft wide × 10 ft high");
  const tall = quote("mezzanine", { height: 14, width: 20, length: 30 });
  assert.ok(line(tall, "Platform").price > line(q, "Platform").price);
  assert.ok(line(tall, "Ladder").price > line(q, "Ladder").price);
});

test("mezzanine sizes are clamped", () => {
  const m = normalize("mezzanine", { height: 2, width: 500, length: 3, ladderSide: "roof", ladderAt: 180 });
  assert.deepEqual(m, { height: 8, width: 60, length: 10, ladderSide: "front", ladderAt: 100 });
});

test("the ladder stays at least 2 ft from a corner", () => {
  assert.deepEqual(ladderPoint({ height: 10, width: 20, length: 30, ladderSide: "front", ladderAt: 50 }), { side: "front", along: 15, span: 30 });
  assert.equal(ladderPoint({ width: 20, length: 30, ladderSide: "back", ladderAt: 0 }).along, 2);
  assert.equal(ladderPoint({ width: 20, length: 30, ladderSide: "back", ladderAt: 100 }).along, 28);
  assert.deepEqual(ladderPoint({ width: 20, length: 30, ladderSide: "left", ladderAt: 100 }), { side: "left", along: 18, span: 20 });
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
  assert.match(text, /^Pallet rack\n/);
  assert.match(text, /Overall size: 25 ft long × 42 in deep × 16 ft high/);
  assert.match(text, /4 × Upright frames \(42 in wide, 16 ft high, Z bracing\) at \$280\.00 = \$1,120\.00/);
  assert.ok(text.includes("Estimated total: " + usd(q.total)));
  assert.match(text, /estimate/i);
});

test("the pallet rack model has two columns per upright and two beams per level", () => {
  const list = members("rack", { depth: 42, height: 16, bracing: "z", bays: 3, beam: 8, levels: 3, decks: false });
  assert.equal(count(list, "column"), 8);
  assert.equal(count(list, "beam"), 18);
  assert.equal(count(list, "wire"), 0);
  const box = bounds(list.filter(member => member.part !== "person"));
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

test("wire decking shows one deck surface per bay and level", () => {
  assert.equal(count(members("rack", { ...products.rack.defaults, bays: 2, levels: 3, decks: true }), "wire"), 6);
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

test("the mezzanine model has a deck, one ladder and a gap in the rail for it", () => {
  const settings = { height: 10, width: 20, length: 30, ladderSide: "front", ladderAt: 50 };
  const list = members("mezzanine", settings);
  assert.equal(count(list, "deck"), 1);
  assert.equal(count(list, "ladder-rail"), 2);
  assert.ok(count(list, "rung") >= 10);
  assert.ok(count(list, "gate") >= 1);
  assert.ok(count(list, "leg") >= 4);
  const deck = list.find(member => member.part === "deck");
  assert.equal(deck.max[1], 10);
  assert.equal(deck.max[0] - deck.min[0], 30);
  assert.equal(deck.max[2] - deck.min[2], 20);
  // No top rail runs through the 3 ft ladder opening at the middle of the front edge.
  const crossing = list.filter(member => member.part === "rail" && member.min[2] > 19 && member.min[0] < 14.9 && member.max[0] > 15.1 && member.max[1] > 10.5);
  assert.equal(crossing.length, 0);
});

test("moving the ladder to another side moves it in the model", () => {
  const at = side => bounds(members("mezzanine", { height: 10, width: 20, length: 30, ladderSide: side, ladderAt: 50 }).filter(member => member.part === "rung"));
  assert.ok(at("front").max[2] > 20);
  assert.ok(at("back").min[2] < 0);
  assert.ok(at("left").min[0] < 0);
  assert.ok(at("right").max[0] > 30);
});

test("every model includes a 6 ft person for scale", () => {
  for (const key of Object.keys(products)) {
    const person = bounds(members(key, products[key].defaults).filter(member => member.part === "person"));
    assert.equal(person.min[1], 0);
    assert.equal(person.max[1], 6);
  }
});
