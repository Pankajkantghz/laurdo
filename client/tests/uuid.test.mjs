import test from "node:test";
import assert from "node:assert/strict";
import { createRequestId } from "../src/lib/uuid.ts";

test("creates a UUID v4 when randomUUID is unavailable on HTTP", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  try {
    Object.defineProperty(globalThis, "crypto", { configurable: true, value: {
      getRandomValues(bytes) { bytes.fill(255); return bytes; },
    } });
    assert.equal(createRequestId(), "ffffffff-ffff-4fff-bfff-ffffffffffff");
  } finally {
    if (original) Object.defineProperty(globalThis, "crypto", original);
    else delete globalThis.crypto;
  }
});
