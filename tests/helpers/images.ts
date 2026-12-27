// En-têtes d'images minimaux pour les tests de reconnaissance (specs/05 §10).
// Seuls les octets lus par sniffImage sont significatifs.

function bytes(length: number): Uint8Array {
  return new Uint8Array(length);
}

function put(target: Uint8Array, at: number, values: number[] | string): void {
  const list = typeof values === "string" ? [...values].map((c) => c.charCodeAt(0)) : values;
  target.set(list, at);
}

export function makePng(width: number, height: number): Uint8Array {
  const b = bytes(33);
  put(b, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  put(b, 8, [0, 0, 0, 13]);
  put(b, 12, "IHDR");
  const view = new DataView(b.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  put(b, 24, [8, 6, 0, 0, 0]);
  return b;
}

/** JPEG avec un segment APP0 puis un DQT avant le segment SOF0. */
export function makeJpeg(width: number, height: number, sof = 0xc0): Uint8Array {
  const b = bytes(2 + 18 + 6 + 19);
  const view = new DataView(b.buffer);
  put(b, 0, [0xff, 0xd8]);
  put(b, 2, [0xff, 0xe0, 0x00, 0x10]);
  put(b, 6, "JFIF\0");
  put(b, 20, [0xff, 0xdb, 0x00, 0x04, 0x00, 0x00]);
  put(b, 26, [0xff, sof, 0x00, 0x11, 0x08]);
  view.setUint16(31, height);
  view.setUint16(33, width);
  return b;
}

function riff(chunk: string, size: number): Uint8Array {
  const b = bytes(size);
  put(b, 0, "RIFF");
  new DataView(b.buffer).setUint32(4, size - 8, true);
  put(b, 8, "WEBP");
  put(b, 12, chunk);
  return b;
}

export function makeWebpVp8x(width: number, height: number): Uint8Array {
  const b = riff("VP8X", 30);
  const w = width - 1;
  const h = height - 1;
  put(b, 24, [w & 0xff, (w >> 8) & 0xff, (w >> 16) & 0xff]);
  put(b, 27, [h & 0xff, (h >> 8) & 0xff, (h >> 16) & 0xff]);
  return b;
}

export function makeWebpVp8l(width: number, height: number): Uint8Array {
  const b = riff("VP8L", 25);
  b[20] = 0x2f;
  const bits = ((width - 1) & 0x3fff) | (((height - 1) & 0x3fff) << 14);
  new DataView(b.buffer).setUint32(21, bits >>> 0, true);
  return b;
}

export function makeWebpVp8(width: number, height: number): Uint8Array {
  const b = riff("VP8 ", 30);
  put(b, 23, [0x9d, 0x01, 0x2a]);
  const view = new DataView(b.buffer);
  view.setUint16(26, width & 0x3fff, true);
  view.setUint16(28, height & 0x3fff, true);
  return b;
}

export const SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>');
export const GIF = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 10, 0, 10, 0, 0, 0, 0]);
