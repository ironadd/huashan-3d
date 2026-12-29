import * as T from 'three';
import { noise, seedRandom, spine, pathLevel, smooth } from './height.js';
import { levelAt } from './terrain.js';
const { sin, cos, PI, abs, max, min, exp, pow } = Math;
const ramp = (t) => Math.min(1, Math.max(0, t));

// Local UVs follow the gravity axis on each exposed flake. Broad water runs,
// dark mineral inclusions and colonised seams live at different scales.
export function graniteFace() {
  const w = 512,
    h = 1024,
    buf = new Uint8Array(w * h * 4),
    rand = seedRandom(17826);
  for (let j = 0, i = 0; j < h; j++)
    for (let x = 0; x < w; x++) {
      const a = x + noise(x / 87, j / 115) * 12 + noise(x / 14, j / 19) * 1.9;
      const channel = 0.66 * noise(a / 38, j / 490) + 0.34 * noise(a / 10, j / 169);
      const flakes = noise(a / 29, j / 46) + 0.27 * noise(a / 6, j / 9);
      const line = exp(-abs(noise((a + j * 0.17) / 96, j / 292) + 0.06 * noise(x / 12, j / 21)) * 68);
      const cut = exp(-abs(noise(x / 276, (j - x * 0.67) / 132) + 0.023 * flakes) * 129);
      const dry = 0.24 * flakes + 0.13 * noise(x / 7, j / 11) + 0.34 * channel;
      const tarnish = smooth(0.09, 0.79, channel + 0.22 * flakes);
      const moss = smooth(0.17, 0.84, flakes - 0.26 * channel + 0.22 * noise(x / 4, j / 3) + line * 0.4);
      const intensity = ramp(
        0.52 +
          dry -
          0.69 * tarnish -
          0.44 * line -
          0.39 * cut -
          0.4 * pow(rand(), 8) +
          0.16 * (rand() - 0.5),
      );
      buf[i++] = min(255, 235 * intensity * (1 - 0.68 * moss) + 9);
      buf[i++] = min(255, 229 * intensity * (1 - 0.54 * moss) + 10);
      buf[i++] = min(255, 216 * intensity * (1 - 0.77 * moss) + 11);
      buf[i++] = 255;
    }
  const tex = new T.DataTexture(buf, w, h);
  tex.wrapS = tex.wrapT = T.MirroredRepeatWrapping;
  tex.generateMipmaps = tex.needsUpdate = true;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipMapLinearFilter;
  tex.anisotropy = 8;
  return new T.MeshStandardMaterial({
    name: '花岗岩 · 片状节理与渗漏痕',
    color: 0xa69f95,
    roughness: 0.93,
    map: tex,
    bumpMap: tex,
    bumpScale: 0.085,
    side: T.DoubleSide,
  });
}
export function flanks(W, height) {
  const rock = graniteFace(),
    rng = seedRandom(92323);
  const { sheet, flush } = W;
  const pockets = [];
  // The width is a half-width. Roots are set into the parent cliff. The last
  // ring contracts beneath an uneven, rounded cap rather than tapering to a cone.
  function block(x, top, z, w, h, d, lean, quality = 1) {
    const n = rng() * 88;
    const p = (a, b) => Math.sign(a) * Math.abs(a) ** b;
    sheet(
      rock,
      quality ? 34 : 14,
      quality ? 26 : 9,
      (u, v) => {
        const A = 2 * PI * u,
          X = p(cos(A), 0.63),
          Z = p(sin(A), 0.65);
        const cut =
          0.84 + 0.26 * noise(X * 4 + n, Z * 5 + v * 1.7) + 0.097 * noise(X * 9, Z * 9 + v * 5);
        const r = pow(1 - v ** 12, 0.146) * (0.81 + 0.19 * cut + 0.17 * (1 - v));
        const rib = 0.036 * noise(n + X * 9 + v * 0.38, Z * 11) + 0.014 * noise(X * 18, Z * 23 + v * 7);
        return [
          x + w * X * r * (cut * 0.39 + 0.61 + rib) + w * lean * (v - 1),
          top - h * (1 - v) + w * (0.1 * X + 0.082 * Z + 0.044 * noise(n + X * 3, Z * 4)) * r,
          z + d * Z * r * (cut * 0.42 + 0.58 + rib),
        ];
      },
      max(0.4, (d + w) / 7),
      max(0.44, h / 34),
    );
  }
  for (let i = 0; i < 58; i++) {
    const z = -15 + i * 2.78 + rng() * 2.5,
      s = spine(z);
    const off = (1 - smooth(57, 124, z)) * 12 + 6.1 + rng() * 5.6;
    const x = s - off,
      y = height(x, z);
    const top = min(pathLevel(z) - 1.7, y + 1.3 + rng() * 3);
    const w = 3.6 + 3.8 * rng();
    block(x, top, z, w, 126 + rng() * 35, 3 + rng() * 4, -0.31 - rng() * 0.42);
    if (i % 3 !== 1) pockets.push([x, top - 0.44, z, 0.38 + 0.45 * rng()]);
    // Offsets remain embedded in the parent rock at their bases.
    if (i % 3 === 1) block(x - w * 0.65, top - 9 - rng() * 19, z + 2, w * 0.65, 128, 3.4, -0.62, 0);
  }
  // Large, interlocking faces along the upper station, with a cut-out for the path.
  for (let i = 0; i < 118; i++) {
    const z = 362 + rng() * 526;
    const off = (z > 762 ? 40 : z > 520 && z < 582 ? 24 : 17.8) + rng() * 13;
    const x = spine(z) + off,
      y = height(x, z);
    const w = 3 + rng() * 4.8;
    const top = max(y, pathLevel(z)) + 5 + rng() * 14;
    block(x, top, z, w, top - min(y, pathLevel(z)) + 18, 3 + rng() * 5, 0.2, i % 3 === 0);
    if (i % 8 === 1) pockets.push([x, top - 0.31, z, 0.45 + rng() * 0.34]);
  }
  for (let i = 0; i < 690; i++) {
    const z = 100 + rng() * 673,
      s = rng() > 0.47 ? 1 : -1;
    if ((z > 435 && z < 471) || (z > 525 && z < 575) || (z > 329 && z < 387)) continue;
    const x = spine(z) + s * (5.35 + rng() ** 1.45 * 12),
      y = height(x, z);
    const w = 0.2 + rng() ** 3 * 1.82;
    block(x, y + w * 0.64, z, w, w * 3.5, w * 0.91, 0.3, 0);
  }
  flush('石壁 · 花岗岩垂直节理');
  return pockets;
}

// A coarse tree card alone reads as a floating fir at close range. Each small
// clump has a branch fan with local warm shoots and dark leaves at its base.
export function brush(W, height) {
  const rand = seedRandom(41279),
    { sheet, tube, flush } = W;
  const mats = [0x28341b, 0x435026, 0x515e31, 0x6c6e39, 0x494e2b, 0x373e26, 0x9a8544].map(
    (c, i) =>
      new T.MeshStandardMaterial({
        name: '岩缝灌丛 ' + i,
        color: c,
        side: T.DoubleSide,
        roughness: 0.94,
      }),
  );
  const bark = new T.MeshStandardMaterial({ color: 0x392f26, name: '枯枝' });
  for (let i = 0; i < 1870; i++) {
    const z = rand() * 872;
    if (z < 80 || z > 775 || (z > 430 && z < 474) || (z > 524 && z < 572) || (z > 330 && z < 380))
      continue;
    const x = spine(z) + (rand() > 0.48 ? 1 : -1) * (3.44 + rand() ** 1.6 * 12.5);
    if (noise(x / 14, z / 15) < -0.42) continue;
    const y = levelAt(x, z, height, true) - 0.18;
    if (Math.abs(height(x + 0.55, z) - height(x - 0.55, z)) > 2) continue;
    const S = 0.27 + rand() ** 1.6 * 1.11;
    for (let n = 0; n < 5; n++) {
      const a = n * 2.4 + rand(),
        X = cos(a),
        Z = sin(a),
        h = S * (0.62 + rand() * 0.64);
      const px = x + h * 0.39 * X,
        py = y + h,
        pz = z + h * 0.39 * Z;
      tube(
        bark,
        [
          [x, y - 0.26, z],
          [px, py, pz],
        ],
        [0.023, 0.005],
        3,
      );
      for (let j = 0; j < 6; j++) {
        const A = a + (j % 2 ? 1 : -1) * (1 + rand()),
          dx = cos(A),
          dz = sin(A),
          f = 0.43 + 0.099 * j,
          d = 0.12 * h + 0.039;
        const c = mats[Math.floor(rand() * 5) + (j === 5 ? 1 : 0)];
        sheet(c, 2, 2, (u, v) => {
          const t = d * 2.13 * v,
            b = (u - 0.5) * d * 0.94 * (1 - abs(v - 0.5) * 1.89);
          return [
            x + (px - x) * f + t * dx + b * dz,
            y + h * f + v * d * (1.93 - 1.38 * v) - 0.45 * abs(b),
            z + (pz - z) * f + t * dz - b * dx,
          ];
        });
      }
    }
  }
  flush('路肩 · 灌木与落叶');
}
