// A small QR encoder for our ticket codes: one size only (version 6, error
// correction M, up to 106 bytes). Treat it as a black box and call qrDataUrl.
const SIZE = 41;
const DATA_CODEWORDS = 108;
const BLOCKS = 4;
const EC_PER_BLOCK = 16;
const FORMAT_BITS = 0x5412; // error correction M with mask pattern 0

// Multiplication in GF(256), used by Reed-Solomon error correction.
function multiply(a, b) {
  let product = 0;
  for (let i = 7; i >= 0; i -= 1) {
    product = (product << 1) ^ ((product >>> 7) * 0x11d);
    product ^= ((b >>> i) & 1) * a;
  }
  return product;
}

function errorCorrection(data) {
  const divisor = new Array(EC_PER_BLOCK).fill(0);
  divisor[EC_PER_BLOCK - 1] = 1;
  let root = 1;
  for (let i = 0; i < EC_PER_BLOCK; i += 1) {
    for (let j = 0; j < EC_PER_BLOCK; j += 1) {
      divisor[j] = multiply(divisor[j], root) ^ (divisor[j + 1] ?? 0);
    }
    root = multiply(root, 2);
  }
  const remainder = new Array(EC_PER_BLOCK).fill(0);
  for (const byte of data) {
    const factor = byte ^ remainder.shift();
    remainder.push(0);
    divisor.forEach((coefficient, i) => (remainder[i] ^= multiply(coefficient, factor)));
  }
  return remainder;
}

function codewords(text) {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > 106) throw new Error('Text is too long for this QR code');

  const bits = [];
  const push = (value, length) => {
    for (let i = length - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1);
  };
  push(0b0100, 4); // byte mode
  push(bytes.length, 8);
  bytes.forEach((byte) => push(byte, 8));
  push(0, Math.min(4, DATA_CODEWORDS * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  for (let pad = 0xec; bits.length < DATA_CODEWORDS * 8; pad ^= 0xec ^ 0x11) push(pad, 8);

  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(Number.parseInt(bits.slice(i, i + 8).join(''), 2));

  const perBlock = DATA_CODEWORDS / BLOCKS;
  const blocks = Array.from({ length: BLOCKS }, (_, i) => data.slice(i * perBlock, (i + 1) * perBlock));
  const corrections = blocks.map(errorCorrection);
  const interleave = (groups) => groups[0].flatMap((_, i) => groups.map((group) => group[i]));
  return [...interleave(blocks), ...interleave(corrections)];
}

export function qrMatrix(text) {
  const dark = Array.from({ length: SIZE }, () => new Array(SIZE).fill(false));
  const fixed = Array.from({ length: SIZE }, () => new Array(SIZE).fill(false));
  const set = (x, y, value) => {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    dark[y][x] = Boolean(value);
    fixed[y][x] = true;
  };
  const square = (cx, cy, radius, isDark) => {
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        set(cx + dx, cy + dy, isDark(Math.max(Math.abs(dx), Math.abs(dy))));
      }
    }
  };

  // Timing lines, three finder squares and one alignment square.
  for (let i = 0; i < SIZE; i += 1) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [x, y] of [[3, 3], [SIZE - 4, 3], [3, SIZE - 4]]) square(x, y, 4, (d) => d !== 2 && d !== 4);
  square(34, 34, 2, (d) => d !== 1);

  // Format information, written twice.
  const bit = (i) => (FORMAT_BITS >>> i) & 1;
  for (let i = 0; i <= 5; i += 1) set(8, i, bit(i));
  set(8, 7, bit(6));
  set(8, 8, bit(7));
  set(7, 8, bit(8));
  for (let i = 9; i < 15; i += 1) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i += 1) set(SIZE - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i += 1) set(8, SIZE - 15 + i, bit(i));
  set(8, SIZE - 8, 1);

  // Data zig-zags up and down in two-column strips, then mask pattern 0.
  const bytes = codewords(text);
  let index = 0;
  for (let right = SIZE - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < SIZE; step += 1) {
      for (const x of [right, right - 1]) {
        const y = ((right + 1) & 2) === 0 ? SIZE - 1 - step : step;
        if (fixed[y][x]) continue;
        const value = index < bytes.length * 8 && (bytes[index >>> 3] >>> (7 - (index & 7))) & 1;
        index += 1;
        dark[y][x] = Boolean(value) !== ((x + y) % 2 === 0);
      }
    }
  }
  return dark;
}

export function qrDataUrl(text) {
  const matrix = qrMatrix(text);
  let path = '';
  matrix.forEach((row, y) => row.forEach((isDark, x) => {
    if (isDark) path += `M${x + 4} ${y + 4}h1v1h-1z`;
  }));
  const box = SIZE + 8; // a 4-module white border helps scanners
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${box * 6}" height="${box * 6}" viewBox="0 0 ${box} ${box}"><rect width="${box}" height="${box}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
