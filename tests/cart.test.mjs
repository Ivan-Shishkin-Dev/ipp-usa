import assert from "node:assert/strict";
import { test } from "node:test";
import { addItem, count, lineId, parse, removeItem, setQty, subtotal } from "../src/scripts/cart-store.js";

test("adding the same product and option again raises its quantity", () => {
  let items = addItem([], { slug: "skipper-kit13", option: "Colors: orange with red/white tape", qty: 1 });
  items = addItem(items, { slug: "skipper-kit13", option: "Colors: orange with red/white tape", qty: 2 });
  assert.equal(items.length, 1);
  assert.equal(items[0].qty, 3);
});

test("a different option is its own line", () => {
  let items = addItem([], { slug: "skipper-kit13", option: "Colors: orange with red/white tape" });
  items = addItem(items, { slug: "skipper-kit13", option: "Colors: yellow with black/yellow tape" });
  assert.equal(items.length, 2);
  assert.equal(count(items), 2);
});

test("adding does not change the list it was given", () => {
  const before = [];
  addItem(before, { slug: "xs", qty: 1 });
  assert.deepEqual(before, []);
});

test("quantity stays between 1 and 999", () => {
  let items = addItem([], { slug: "clip", qty: 0 });
  assert.equal(items[0].qty, 1);
  items = setQty(items, lineId("clip"), 5000);
  assert.equal(items[0].qty, 999);
  items = setQty(items, lineId("clip"), "abc");
  assert.equal(items[0].qty, 1);
});

test("removing a line leaves the others", () => {
  let items = addItem([], { slug: "a" });
  items = addItem(items, { slug: "b", qty: 4 });
  items = removeItem(items, lineId("a"));
  assert.deepEqual(items, [{ slug: "b", option: "", qty: 4 }]);
});

test("subtotal multiplies price by quantity and skips products that no longer exist", () => {
  const items = [{ slug: "a", option: "", qty: 2 }, { slug: "gone", option: "", qty: 1 }, { slug: "b", option: "", qty: 3 }];
  assert.equal(subtotal(items, { a: 14.95, b: 20 }), 89.9);
});

test("a damaged saved cart reads as empty or drops the bad lines", () => {
  assert.deepEqual(parse("not json"), []);
  assert.deepEqual(parse(null), []);
  assert.deepEqual(parse('{"slug":"a"}'), []);
  assert.deepEqual(parse('[{"slug":"a","qty":2},{"qty":1},{"slug":"b","option":7,"qty":"x"}]'), [
    { slug: "a", option: "", qty: 2 },
    { slug: "b", option: "", qty: 1 },
  ]);
});
