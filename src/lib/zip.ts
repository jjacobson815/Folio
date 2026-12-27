/** Bytes that can go straight into a Blob. */
export type FileBytes = Uint8Array<ArrayBuffer>;

/** CRC-32 as ZIP defines it (reflected polynomial 0xEDB88320). */
export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

const VERSION = 20;
/** Bit 11: the file name is UTF-8. */
const UTF8_NAME = 0x0800;
const STORED = 0;

/** ZIP keeps local time in two-second steps and knows only the years 1980 to 2107. */
function dosTimestamp(date: Date): { time: number; day: number } {
  const year = Math.min(Math.max(date.getFullYear(), 1980), 2107);
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    day: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

export type ZipEntry = { name: string; content: Uint8Array };

/** Every entry is a plain file at the top level: a name must not be able to reach outside the folder it unpacks to. */
function checkNames(entries: readonly ZipEntry[]): void {
  const seen = new Set<string>();
  for (const { name } of entries) {
    if (!name || name === "." || name.includes("..") || /[/\\\0]/.test(name)) throw new Error("Unsafe ZIP entry name");
    // Mac and Windows folders ignore letter case, so "A.txt" would overwrite "a.txt".
    const key = name.toLowerCase();
    if (seen.has(key)) throw new Error("Duplicate ZIP entry name");
    seen.add(key);
  }
}

/** A ZIP archive of uncompressed files, in the order given: each local header and content, then the central directory and end record. */
export function zipFiles(entries: readonly ZipEntry[], modified: Date): FileBytes {
  checkNames(entries);
  const { time, day } = dosTimestamp(modified);
  let centralStart = 0;
  let centralLength = 0;
  const files = entries.map(({ name, content }) => {
    const file = { name: new TextEncoder().encode(name), content, crc: crc32(content), localAt: centralStart };
    centralStart += 30 + file.name.length + content.length;
    centralLength += 46 + file.name.length;
    return file;
  });
  const archive = new Uint8Array(centralStart + centralLength + 22);
  const view = new DataView(archive.buffer);

  /** The 26 bytes that the local header and the central directory have in common. */
  const describe = (offset: number, { name, content, crc }: (typeof files)[number]) => {
    view.setUint16(offset, VERSION, true);
    view.setUint16(offset + 2, UTF8_NAME, true);
    view.setUint16(offset + 4, STORED, true);
    view.setUint16(offset + 6, time, true);
    view.setUint16(offset + 8, day, true);
    view.setUint32(offset + 10, crc, true);
    view.setUint32(offset + 14, content.length, true); // Compressed size: the same, nothing is compressed.
    view.setUint32(offset + 18, content.length, true);
    view.setUint16(offset + 22, name.length, true);
    view.setUint16(offset + 24, 0, true); // No extra field.
  };

  let at = centralStart;
  for (const file of files) {
    view.setUint32(file.localAt, 0x04034b50, true);
    describe(file.localAt + 4, file);
    archive.set(file.name, file.localAt + 30);
    archive.set(file.content, file.localAt + 30 + file.name.length);

    view.setUint32(at, 0x02014b50, true);
    view.setUint16(at + 4, VERSION, true);
    describe(at + 6, file);
    // Comment, disk number and attributes stay zero.
    view.setUint32(at + 42, file.localAt, true);
    archive.set(file.name, at + 46);
    at += 46 + file.name.length;
  }

  view.setUint32(at, 0x06054b50, true);
  view.setUint16(at + 8, files.length, true); // Files on this disk.
  view.setUint16(at + 10, files.length, true); // Files in all.
  view.setUint32(at + 12, centralLength, true);
  view.setUint32(at + 16, centralStart, true);
  return archive;
}
