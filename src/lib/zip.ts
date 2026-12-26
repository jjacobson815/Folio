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

/** A ZIP archive holding one uncompressed file: local header, content, central directory, end record. */
export function zipSingleFile(filename: string, content: Uint8Array, modified: Date): FileBytes {
  const name = new TextEncoder().encode(filename);
  const { time, day } = dosTimestamp(modified);
  const centralStart = 30 + name.length + content.length;
  const centralLength = 46 + name.length;
  const archive = new Uint8Array(centralStart + centralLength + 22);
  const view = new DataView(archive.buffer);

  /** The 26 bytes that the local header and the central directory have in common. */
  const describe = (offset: number) => {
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
  const crc = crc32(content);

  view.setUint32(0, 0x04034b50, true);
  describe(4);
  archive.set(name, 30);
  archive.set(content, 30 + name.length);

  view.setUint32(centralStart, 0x02014b50, true);
  view.setUint16(centralStart + 4, VERSION, true);
  describe(centralStart + 6);
  // Comment, disk number, attributes and the local header's offset all stay zero.
  archive.set(name, centralStart + 46);

  const end = centralStart + centralLength;
  view.setUint32(end, 0x06054b50, true);
  view.setUint16(end + 8, 1, true); // Files on this disk.
  view.setUint16(end + 10, 1, true); // Files in all.
  view.setUint32(end + 12, centralLength, true);
  view.setUint32(end + 16, centralStart, true);
  return archive;
}
