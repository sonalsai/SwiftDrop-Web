import { test } from "node:test";
import assert from "node:assert/strict";
import { checkCode } from "./checkCode.js";

const sdp = (fingerprint) => `v=0\r\na=fingerprint:sha-256 ${fingerprint}\r\na=setup:actpass\r\n`;
const A = sdp("A1:B2:C3:D4:E5:F6:07:18");
const B = sdp("00:11:22:33:44:55:66:77");
const C = sdp("FF:EE:DD:CC:BB:AA:99:88");

test("both devices compute the same six digits", () => {
  assert.match(checkCode(A, B), /^\d{3} \d{3}$/);
  assert.equal(checkCode(A, B), checkCode(B, A));
});

test("a different device gives a different code", () => {
  assert.notEqual(checkCode(A, B), checkCode(A, C));
});

test("refuses a connection without a fingerprint", () => {
  assert.throws(() => checkCode(A, "v=0\r\n"));
});
