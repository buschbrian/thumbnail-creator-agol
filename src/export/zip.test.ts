import { describe, expect, it } from "vitest";
import { createZip, csvCell, uniqueNames } from "./zip";

describe("createZip", () => {
  it("writes a directory that points at every file", async () => {
    const files = [
      { name: "a.txt", bytes: new TextEncoder().encode("trail map") },
      { name: "café.txt", bytes: new Uint8Array(70000).fill(7) },
    ];
    const data = new Uint8Array(await createZip(files).arrayBuffer());
    const view = new DataView(data.buffer);
    const end = data.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    expect(view.getUint16(end + 10, true)).toBe(2);

    let at = view.getUint32(end + 16, true);
    for (const file of files) {
      expect(view.getUint32(at, true)).toBe(0x02014b50);
      const nameLength = view.getUint16(at + 28, true);
      const name = new TextDecoder().decode(data.subarray(at + 46, at + 46 + nameLength));
      expect(name).toBe(file.name);
      const local = view.getUint32(at + 42, true);
      expect(view.getUint32(local, true)).toBe(0x04034b50);
      const start = local + 30 + nameLength;
      const size = view.getUint32(at + 24, true);
      expect(data.slice(start, start + size)).toEqual(file.bytes);
      at += 46 + nameLength;
    }
    expect(at).toBe(end);
  });
});

describe("uniqueNames", () => {
  it("numbers repeats, ignoring case", () => {
    expect(uniqueNames(["a.png", "A.png", "a.png", "b.png"])).toEqual([
      "a.png",
      "A-2.png",
      "a-3.png",
      "b.png",
    ]);
  });
});

describe("csvCell", () => {
  it("quotes and defuses formulas", () => {
    expect(csvCell('say "hi", now')).toBe('"say ""hi"", now"');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("plain")).toBe("plain");
  });
});
