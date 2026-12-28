import assert from "node:assert/strict";
import test from "node:test";
import { formatSize, shortenName } from "./format.js";

test("sizes read naturally at every scale", () => {
  assert.equal(formatSize(0), "0 B");
  assert.equal(formatSize(1), "1 B");
  assert.equal(formatSize(1023), "1023 B");
  assert.equal(formatSize(1024), "1 KB");
  assert.equal(formatSize(48.2 * 1024 ** 2), "48.2 MB");
  assert.equal(formatSize(3 * 1024 ** 3), "3.0 GB");
});

test("long names keep their ending", () => {
  assert.equal(shortenName("photo.jpg"), "photo.jpg");
  const short = shortenName(`${"invoice".repeat(30)}.pdf.exe`);
  assert.equal([...short].length, 57);
  assert.ok(short.endsWith(".pdf.exe"));
  assert.ok(!shortenName("😀".repeat(80)).includes("\uFFFD"));
});
