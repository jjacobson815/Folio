import { describe, expect, it } from "vitest";
import { crc32, zipSingleFile } from "./zip";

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
  const at = end.centralAt;
  const central = { signature: u32(at), ...shared(at + 6), comment: u16(at + 32), localAt: u32(at + 42) };
  const localAt = central.localAt;
  const local = { signature: u32(localAt), ...shared(localAt + 4) };
  const contentAt = localAt + 30 + local.nameLength + local.extra;
  return {
    endAt, end, central, local, contentAt,
    centralName: name(at + 46, central.nameLength),
    localName: name(localAt + 30, local.nameLength),
    content: archive.subarray(contentAt, contentAt + local.packed),
  };
}

describe("ZIP writer", () => {
  it("computes the standard CRC-32", () => {
    expect(crc32(encode("123456789"))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });

  it("holds one stored index.html with the same bytes, described the same way twice", () => {
    const bytes = encode(html);
    const zip = read(zipSingleFile("index.html", bytes, new Date(2026, 11, 26, 14, 35, 58)));

    expect(zip.end).toEqual({ signature: 0x06054b50, disk: 0, centralDisk: 0, here: 1, total: 1, centralLength: 46 + 10, centralAt: zip.contentAt + bytes.length, comment: 0 });
    expect(zip.end.centralAt + zip.end.centralLength).toBe(zip.endAt);
    expect(zip.central).toMatchObject({ signature: 0x02014b50, comment: 0, localAt: 0 });
    expect(zip.local.signature).toBe(0x04034b50);
    const described = {
      version: 20, flags: 0x0800, method: 0, extra: 0, nameLength: 10,
      time: (14 << 11) | (35 << 5) | 29, day: (46 << 9) | (12 << 5) | 26,
      crc: crc32(bytes), packed: bytes.length, size: bytes.length,
    };
    expect(zip.local).toMatchObject(described);
    expect(zip.central).toMatchObject(described);
    expect([zip.localName, zip.centralName]).toEqual(["index.html", "index.html"]);
    expect(zip.content).toEqual(bytes);
  });

  it("keeps an empty file and a date outside ZIP's range readable", () => {
    const zip = read(zipSingleFile("index.html", new Uint8Array(), new Date(1970, 5, 15)));
    expect(zip.central).toMatchObject({ size: 0, crc: 0, day: (6 << 5) | 15 });
    expect(zip.content).toHaveLength(0);
  });
});
