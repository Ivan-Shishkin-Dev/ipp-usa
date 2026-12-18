import assert from "node:assert/strict";
import { test } from "node:test";
import { filterProducts, sortProducts } from "../src/scripts/shop-logic.js";

const products = [
  { index: 0, name: "Unibank Light Bundle", price: 165.9, options: { "Jacket Color": ["purple", "yellow"] } },
  { index: 1, name: "Skipper KIT13", price: 159.95, options: { Colors: ["orange with red/white tape", "yellow with black/yellow tape"] } },
  { index: 2, name: "Wall Receiver Clip", price: 14.95, options: {} },
  { index: 3, name: "Dock Boards and Plates", price: 0, options: { Material: ["aluminum", "steel"] } },
  { index: 4, name: "Dummy Unit", price: 56.5, options: { Colors: ["Orange", "Yellow"] } },
];
const names = list => list.map(item => item.name);

test("no filters keeps every product", () => {
  assert.equal(filterProducts(products, { min: 0, max: 1696, picks: {} }).length, 5);
});

test("the price range includes both ends", () => {
  assert.deepEqual(names(filterProducts(products, { min: 14.95, max: 56.5, picks: {} })), ["Wall Receiver Clip", "Dummy Unit"]);
});

test("choices in one group widen the result", () => {
  const picks = { Colors: ["Orange", "orange with red/white tape"] };
  assert.deepEqual(names(filterProducts(products, { min: 0, max: 1696, picks })), ["Skipper KIT13", "Dummy Unit"]);
});

test("choices in two groups must both match", () => {
  const picks = { Colors: ["Orange"], Material: ["steel"] };
  assert.deepEqual(filterProducts(products, { min: 0, max: 1696, picks }), []);
});

test("an empty group is ignored", () => {
  assert.equal(filterProducts(products, { min: 0, max: 1696, picks: { Colors: [] } }).length, 5);
});

test("each sort order", () => {
  assert.deepEqual(sortProducts(products, "recommended").map(p => p.index), [0, 1, 2, 3, 4]);
  assert.deepEqual(sortProducts(products, "newest").map(p => p.index), [0, 1, 2, 3, 4]);
  assert.deepEqual(sortProducts(products, "price-asc").map(p => p.price), [0, 14.95, 56.5, 159.95, 165.9]);
  assert.deepEqual(sortProducts(products, "price-desc").map(p => p.price), [165.9, 159.95, 56.5, 14.95, 0]);
  assert.deepEqual(names(sortProducts(products, "name-asc")), ["Dock Boards and Plates", "Dummy Unit", "Skipper KIT13", "Unibank Light Bundle", "Wall Receiver Clip"]);
  assert.equal(names(sortProducts(products, "name-desc"))[0], "Wall Receiver Clip");
});

test("sorting leaves the original list alone", () => {
  sortProducts(products, "price-asc");
  assert.equal(products[0].index, 0);
});
