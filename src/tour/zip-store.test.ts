import { describe, expect, it } from "vitest";
import { crc32, zipChunks } from "./zip-store";

describe("stored zip writer", () => {
  it("computes the standard CRC-32 check value", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });
  it("writes one local header, one directory entry and the end record per file", () => {
    const a = new TextEncoder().encode("hello"), name = "a/b.png";
    const chunks = zipChunks([{ name, data: a }]);
    const bytes = new Uint8Array(chunks.reduce((s, c) => s + c.length, 0));
    let o = 0; for (const c of chunks) { bytes.set(c, o); o += c.length; }
    expect(bytes.length).toBe(30 + name.length + a.length + 46 + name.length + 22);
    const v = new DataView(bytes.buffer);
    expect(v.getUint32(0, true)).toBe(0x04034b50);
    expect(v.getUint32(bytes.length - 22, true)).toBe(0x06054b50);
    expect(v.getUint16(bytes.length - 22 + 10, true)).toBe(1);
  });
});
