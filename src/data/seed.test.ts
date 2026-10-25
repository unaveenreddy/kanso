import { afterEach, describe, expect, it, vi } from "vitest";
import { uid } from "./seed";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("uid", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("returns v4 UUIDs that don't repeat", () => {
    const ids = Array.from({ length: 500 }, uid);
    expect(ids.every((i) => UUID_V4.test(i))).toBe(true);
    expect(new Set(ids).size).toBe(500);
  });

  it("still works where crypto.randomUUID is missing (plain http, older browsers)", () => {
    vi.stubGlobal("crypto", { getRandomValues: globalThis.crypto.getRandomValues.bind(globalThis.crypto) });
    const ids = Array.from({ length: 500 }, uid);
    expect(ids.every((i) => UUID_V4.test(i))).toBe(true);
    expect(new Set(ids).size).toBe(500);
  });
});
