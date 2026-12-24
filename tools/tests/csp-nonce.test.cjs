"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

// The middleware is an ES module; load it from source so the test needs no build step or package.json.
const source = readFileSync(join(__dirname, "../../functions/_middleware.js"), "utf8");
const load = () => import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));

test("one policy gets the nonce in script-src only", async () => {
  const { addNonce } = await load();
  assert.equal(
    addNonce("default-src 'none'; script-src 'self'; script-src-elem 'self'; style-src 'self'", "abc"),
    "default-src 'none'; script-src 'nonce-abc' 'self'; script-src-elem 'self'; style-src 'self'");
});

test("every comma-joined policy gets the nonce", async () => {
  const { addNonce } = await load();
  const joined = "default-src 'none'; script-src 'self', script-src 'self'; style-src 'self', default-src 'none'; script-src 'self'";
  assert.equal(addNonce(joined, "abc").match(/script-src 'nonce-abc' 'self'/g).length, 3);
});
