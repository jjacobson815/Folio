import { describe, expect, it } from "vitest";
import { crc32, zipFiles } from "./zip";

const encode = (text: string) => new TextEncoder().encode(text);
const html = "<!doctype html><title>Zoë 履歴書 🎻</title>\r\n<p>Fictional page</p>\n";

/** Reads the archive back from the end record, as an unzip program does. */
function read(archive: Uint8Array) {
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
  const u16 = (at: number) => view.getUint16(at, true);
  const u32 = (at: number) => view.getUint32(at, true);
  const shared = (at: number) => ({ version: u16(at), flags: u16(at + 2), method: u16(at + 4), time: u16(at + 6), day: u16(at + 8), crc: u32(at + 10), packed: u32(at + 14), size: u32(at + 18), nameLength: u16(at + 22), extra: u16(at + 24) });
  const name = (at: number, length: number) => new TextDecoder().decode(archive.subarray(at, at + length));
  const endAt = archive.length - 22;
  const end = { signature: u32(endAt), disk: u16(endAt + 4), centralDisk: u16(endAt + 6), here: u16(endAt + 8), total: u16(endAt + 10), centralLength: u32(endAt + 12), centralAt: u32(endAt + 16), comment: u16(endAt + 20) };
  let at = end.centralAt;
  const entries = Array.from({ length: end.total }, () => {
    const central = { signature: u32(at), made: u16(at + 4), ...shared(at + 6), comment: u16(at + 32), disk: u16(at + 34), internal: u16(at + 36), external: u32(at + 38), localAt: u32(at + 42) };
    const centralName = name(at + 46, central.nameLength);
    at += 46 + central.nameLength + central.extra + central.comment;
    const localAt = central.localAt;
    const local = { signature: u32(localAt), ...shared(localAt + 4) };
    const contentAt = localAt + 30 + local.nameLength + local.extra;
    return { central, local, centralName, localName: name(localAt + 30, local.nameLength), content: archive.subarray(contentAt, contentAt + local.packed), endsAt: contentAt + local.packed };
  });
  return { endAt, end, entries, centralEndsAt: at };
}

describe("ZIP writer", () => {
  it("computes the standard CRC-32", () => {
    expect(crc32(encode("123456789"))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });

  it("holds two stored files in order with the same bytes, each described the same way twice", () => {
    const files = [
      { name: "index.html", content: encode(html) },
      { name: "lisez-moi é.txt", content: encode("A short note.\n") },
    ];
    const zip = read(zipFiles(files, new Date(2026, 11, 26, 14, 35, 58)));
    const [first, second] = zip.entries;
    const nameLengths = files.map((file) => encode(file.name).length);

    expect(zip.end).toEqual({ signature: 0x06054b50, disk: 0, centralDisk: 0, here: 2, total: 2, centralLength: 92 + nameLengths[0]! + nameLengths[1]!, centralAt: second!.endsAt, comment: 0 });
    expect(zip.centralEndsAt).toBe(zip.endAt);
    expect(zip.end.centralAt + zip.end.centralLength).toBe(zip.endAt);
    // The files sit back to back from the start of the archive.
    expect([first!.central.localAt, second!.central.localAt]).toEqual([0, first!.endsAt]);
    for (const [index, entry] of zip.entries.entries()) {
      const { name, content } = files[index]!;
      const described = {
        version: 20, flags: 0x0800, method: 0, extra: 0, nameLength: nameLengths[index],
        time: (14 << 11) | (35 << 5) | 29, day: (46 << 9) | (12 << 5) | 26,
        crc: crc32(content), packed: content.length, size: content.length,
      };
      expect(entry.local).toMatchObject({ signature: 0x04034b50, ...described });
      expect(entry.central).toMatchObject({ signature: 0x02014b50, made: 20, comment: 0, disk: 0, internal: 0, external: 0, ...described });
      expect([entry.localName, entry.centralName]).toEqual([name, name]);
      expect(entry.content).toEqual(content);
    }
  });

  it.each(["", ".", "..", "../index.html", "a..b", "folder/index.html", "/index.html", "folder\\index.html", "index.html\0.txt"])(
    "rejects the unsafe name %j",
    (name) => {
      const files = [{ name: "index.html", content: encode(html) }, { name, content: new Uint8Array() }];
      expect(() => zipFiles(files, new Date())).toThrow("Unsafe ZIP entry name");
    },
  );

  it.each(["index.html", "Index.HTML"])("rejects %s as a second entry of the same name", (name) => {
    const files = [{ name: "index.html", content: encode(html) }, { name, content: new Uint8Array() }];
    expect(() => zipFiles(files, new Date())).toThrow("Duplicate ZIP entry name");
  });

  it("keeps an empty file and a date outside ZIP's range readable", () => {
    const [entry] = read(zipFiles([{ name: "index.html", content: new Uint8Array() }], new Date(1970, 5, 15))).entries;
    expect(entry!.central).toMatchObject({ size: 0, crc: 0, day: (6 << 5) | 15 });
    expect(entry!.content).toHaveLength(0);
  });
});
