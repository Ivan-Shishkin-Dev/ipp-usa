import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const products = JSON.parse(readFileSync(new URL("../src/data/products.json", import.meta.url)));
const faqs = JSON.parse(readFileSync(new URL("../src/data/faqs.json", import.meta.url)));

test("the catalog has all 30 products from the live shop, each with its own address", () => {
  assert.equal(products.length, 30);
  assert.equal(new Set(products.map(product => product.slug)).size, 30);
});

test("every product photo and video is in the project", () => {
  for (const product of products) {
    assert.ok(product.media.length > 0, product.slug);
    for (const item of product.media) {
      assert.ok(existsSync(new URL(`../src/assets/products/${item.file}`, import.meta.url)), `${product.slug}: ${item.file}`);
      if (item.video) assert.ok(existsSync(new URL(`../public${item.video}`, import.meta.url)), `${product.slug}: ${item.video}`);
    }
  }
});

test("a choice that switches the photo points at a photo the product has", () => {
  for (const product of products) {
    for (const option of product.options) {
      for (const choice of option.choices) {
        if (choice.media !== undefined) assert.ok(product.media[choice.media], `${product.slug}: ${choice.label}`);
      }
    }
  }
});

test("prices match the live shop for a sample of products", () => {
  const price = slug => products.find(product => product.slug === slug).price;
  assert.equal(price("skipper-orange-unicart-fully-equipped"), 1695.95);
  assert.equal(price("skipper-wall-receiver-clip"), 14.95);
  assert.equal(price("unibank-laser-line-distance-measure-bundle"), 239.9);
});

test("the FAQ has the six topics and 21 questions from the live page", () => {
  assert.equal(faqs.length, 6);
  assert.equal(faqs.reduce((total, topic) => total + topic.questions.length, 0), 21);
});
