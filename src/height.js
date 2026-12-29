export const extent = 18432;
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export function seedRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const random = seedRandom(17177),
  table = Float32Array.from({ length: 65536 }, () => random() * 2 - 1);
export function noise(x, z) {
  const i = Math.floor(x),
    j = Math.floor(z),
    i1 = (i + 1) & 255,
    i0 = i & 255,
    j0 = (j & 255) << 8,
    j1 = ((j + 1) & 255) << 8;
  let a = x - i,
    b = z - j;
  a = a * a * (3 - 2 * a);
  b = b * b * (3 - 2 * b);
  return (
    ((1 - a) * table[j0 + i0] + a * table[j0 + i1]) * (1 - b) +
    ((1 - a) * table[j1 + i0] + a * table[j1 + i1]) * b
  );
}
export function createHeight(buffer) {
  const data = new Int16Array(buffer),
    size = 1537;
  if (data.length !== size * size) throw Error('高程文件不完整');
  function raw(x, z) {
    const a = clamp(x / 24 + 768, 0, 1535.99999),
      b = clamp(z / 24 + 768, 0, 1535.99999);
    const i = a | 0,
      j = b | 0,
      p = j * size + i,
      u = a - i,
      v = b - j;
    return (
      0.25 *
      ((data[p] * (1 - u) + data[p + 1] * u) * (1 - v) +
        (data[p + size] * (1 - u) + data[p + size + 1] * u) * v)
    );
  }
  function height(x, z) {
    const base = raw(x, z);
    if (Math.max(Math.abs(x), Math.abs(z)) > 5700) return base;
    // A gently dipping, exposed granite ridge links the southern saddle to the temple.
    const east = x - spine(z),
      d = Math.abs(east);
    // Keep the hiking surface and the terrace cuts in the same local frame.
    const side = Math.max(0, d - 1.9);
    const h = pathLevel(z);
    const width = (1 - smooth(54, 129, z)) * (east > 0 ? 24 : 14) + smooth(242, 351, z) * 5;
    const low = Math.max(side - width, 0);
    const detail =
      noise(x / 22, z / 31) * 5 + noise(x / 9, z / 13) * 2.4 + noise(x / 2.8, z / 3.1) * 0.65;
    const rib = Math.abs(noise(x / 15 + z / 48, z / 17)) * 12 + 5 * noise(x / 6, z / 8);
    // Furrows and fissures run down the flanks of the granite dome.
    const vein = z + 0.19 * east + 2.1 * noise(x / 19, z / 32);
    const seam = Math.max(0, 1 - Math.abs(Math.sin(0.173 * vein + 1.3 * noise(z / 19, x / 88))) * 3.35);
    const weathering =
      (seam * 7.8 + noise(east / 32, z / 22) * 8 + noise(x / 3, z / 3) * 1.2) * smooth(3, 22, low);
    const crest =
      h -
      0.19 -
      weathering -
      0.035 * side -
      low ** 1.52 * 0.178 -
      (east < 0 ? 70 * smooth(5, 24, low) * (1 - smooth(63, 150, z)) : 0) -
      Math.max(0, -z - 14) ** 1.45 * 0.59 +
      detail * smooth(2, 20, low) -
      rib * smooth(9, 36, low) +
      0.12 * noise(x / 2, z / 3) * smooth(1, 4, d);
    let valley = base + detail + noise(x / 47, z / 53) * 12;
    const fade = smooth(-160, -52, z) * (1 - smooth(879, 999, z));
    if (z > 340 && z < 1000 && d < 155) {
      const t = smooth(340, 386, z);
      const bench = 4.7 + pad(z) + (east > 0 ? 2.9 : 0);
      const over = Math.max(0, d - bench);
      const fold =
        1.3 * noise(z / 5, x / 11) + 4.6 * noise(x / 37, z / 23) + 7.8 * noise(x / 31, z / 67);
      const shoulder =
        h -
        0.28 -
        0.041 * d +
        smooth(0.3, 7, over) * (fold + (east > 0 ? Math.min(26, over * 0.89) : -over * 0.78)) -
        0.003 * over * over;
      const weight = fade * (1 - smooth(43, 139, d));
      const approach = valley + (shoulder - valley) * weight;
      const old =
        valley +
        fade * (1 - smooth(33, 119, low)) * (Math.max(crest, Math.min(h - 5, valley - 22)) - valley);
      return old * (1 - t) + approach * t;
    }
    if (fade === 0) return valley;
    const blend = fade * (1 - smooth(33, 119, low));
    if (east < 0 && z < 132 && low > 1) {
      const k = 1 - smooth(60, 132, z);
      const floor = Math.min(h - 5, valley - 22) - k * 93 * smooth(2, 30, low);
      return valley + blend * (Math.max(crest, floor) - valley);
    }
    return valley + blend * (Math.max(crest, Math.min(h - 5, valley - 22)) - valley);
  }
  return { height, raw };
}
export function spine(z) {
  if (z > 346) {
    const u = z - 346;
    const path =
      spine(346) + 18 * Math.sin(u / 36) + 8 * (1 - Math.cos(u / 16)) - 0.16 * u + 7 * Math.sin(u / 19);
    return path * (1 - flat(z, 790, 850)) + 85 * flat(z, 790, 850);
  }
  const d = Math.max(0, z - 72);
  return (0.53 * d + 7 * Math.sin(d / 23) + 7 * Math.sin(d / 51)) * smooth(0, 55, d);
}
export function pathLevel(z) {
  if (z > 346) {
    const levels = [
      [346, 0],
      [372, 1],
      [441, 22],
      [464, 22],
      [538, 38],
      [561, 38],
      [664, 63],
      [677, 63],
      [764, 86],
      [793, 90],
      [840, 90],
      [865, 96],
      [930, 96],
    ];
    for (let i = 1; i < levels.length; i++) {
      const [a, h] = levels[i - 1],
        [b, H] = levels[i];
      if (z <= b) return pathLevel(346) - h - ((z - a) / (b - a)) * (H - h);
    }
    return pathLevel(346) - 96;
  }
  if (z <= 1) return 0;
  if (z < 18) return (1 - z) * 0.49;
  if (z <= 36) return -8.33;
  if (z <= 48) return -8.33 - (z - 36) * 0.352;
  if (z <= 67) return -12.554;
  const d = z - 67;
  return -12.554 - 0.275 * d - 1.51 * Math.sin(d * 0.053) - 0.81 * Math.sin(d * 0.092);
}

function flat(z, a, b) {
  return smooth(a - 40, a, z) * (1 - smooth(b, b + 40, z));
}
function pad(z) {
  return 30 * flat(z, 781, 856) + 6 * flat(z, 437, 467) + 9 * flat(z, 530, 571) + 8 * flat(z, 341, 388);
}
