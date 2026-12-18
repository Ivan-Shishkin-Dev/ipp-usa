import assert from "node:assert/strict";
import { test } from "node:test";
import { mailtoHref, messageBody } from "../src/scripts/form-logic.js";

test("the message lists each filled field and skips empty ones", () => {
  const body = messageBody([["First Name", "Ana"], ["Phone Number", ""], ["Message", "Need 40 ft of pallet rack.\nThanks"]]);
  assert.equal(body, "First Name: Ana\n\nMessage:\nNeed 40 ft of pallet rack.\nThanks");
  assert.equal(messageBody([["Email", " a@b.co "], ["Company", "  "]]), "Email: a@b.co");
});

test("the email link encodes the subject and body", () => {
  const href = mailtoHref("sales@industrialproductsplus.com", "Quote request & more", "Name: Ana\nQty: 2");
  assert.equal(href, "mailto:sales@industrialproductsplus.com?subject=Quote%20request%20%26%20more&body=Name%3A%20Ana%0AQty%3A%202");
});
