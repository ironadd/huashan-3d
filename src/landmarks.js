import { flanks, brush } from './erosion.js';
import { westTrail } from './westTrail.js';
import { grove } from './pines.js';
import * as T from 'three';
import { workshop, finishes, TAU, sides } from './workshop.js';
import { spine, pathLevel, smooth, noise, seedRandom } from './height.js';
const { sin, cos, abs, PI, exp, sqrt, max, min, round } = Math;
const point = (z, dx = 0) => [spine(z) + dx, pathLevel(z), z];

// Coarse crystalline granite. Keep a repeatable albedo/relief map for offline exports too.
function granite() {
  const n = 512,
    data = new Uint8Array(n * n * 4),
    rng = seedRandom(6001);
  for (let j = 0, t = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const grain = rng() ** 3;
      const streak = abs(noise(i / 19 + j / 78, j / 88));
      const veins = abs(noise(i / 113, j / 69) + noise(i / 16, j / 21) * 0.067);
      const crust = noise(i / 65, j / 42) * 0.13 + noise(i / 7, j / 9) * 0.078;
      const v = min(239, max(39, 157 - grain * 114 + crust * 280 - streak * 37 - 68 * exp(-veins * 39)));
      data[t++] = v;
      data[t++] = v * 0.947;
      data[t++] = v * 0.866;
      data[t++] = 255;
    }
  const tex = new T.DataTexture(data, n, n);
  tex.wrapS = tex.wrapT = T.MirroredRepeatWrapping;
  tex.generateMipmaps = tex.needsUpdate = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.anisotropy = 8;
  return new T.MeshStandardMaterial({
    name: '浅色花岗岩',
    map: tex,
    bumpMap: tex,
    bumpScale: 0.071,
    color: 0xd1cec7,
    roughness: 0.88,
    side: T.DoubleSide,
  });
}
function lettering(text, colour, background) {
  const m = new T.MeshStandardMaterial({
    name: '题刻 ' + text,
    color: colour,
    roughness: 0.84,
    alphaTest: 0.45,
    side: T.DoubleSide,
  });
  if (typeof document === 'undefined') return m;
  const cv = document.createElement('canvas');
  cv.width = 204 * text.length;
  cv.height = 234;
  const ctx = cv.getContext('2d');
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, cv.width, cv.height);
    m.color.set(0xffffff);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 190px STKaiti,KaiTi,"Noto Serif SC",serif';
  ctx.shadowColor = '#131508';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = -5;
  ctx.fillStyle = background ? colour : '#ffffff';
  [...text].forEach((c, k) => ctx.fillText(c, k * 204 + 102, 124));
  m.map = new T.CanvasTexture(cv);
  m.map.colorSpace = T.SRGBColorSpace;
  m.map.anisotropy = 8;
  return m;
}
export function buildLandmarks({ scene, random, height }) {
  const W = workshop(scene),
    m = finishes(random);
  const { at, sheet, box, panel, oval, turn, pillar, tube, flush } = W;
  const mat = (name, color, roughness = 0.84, metalness = 0) =>
    new T.MeshStandardMaterial({ name, color, roughness, metalness, side: T.DoubleSide });
  const rock = granite(),
    iron = mat('铁索', 0x342c24, 0.59, 0.69),
    wood = mat('槛窗', 0x763d2c);
  const flag = [0xca221a, 0x9e1514, 0xed3e26, 0xa6341b, 0xc75234].map((c, i) => mat('祈愿绸 ' + i, c));
  const tiles = mat('青筒瓦', 0x555556);
  const obstacles = [],
    walk = [];
  const low = -11,
    high = 870;
  function ribbon(x, y, z, L, dx = 0) {
    const a = 2 * PI * random(),
      s = 0.017 + 0.032 * random(),
      c = flag[Math.floor(random() * flag.length)];
    sheet(c, 1, 7, (u, v) => [
      x + s * (2 * u - 1) * cos(6 * v + a) + v * L * (0.17 * sin(v * 4 + a) + dx),
      y - v * L,
      z + s * (2 * u - 1) * sin(6 * v + a) + v * L * 0.26 * sin(3 * v + a),
    ]);
    if (L > 0.49) box(c, x, y, z, s * 2.5, 0.075, 0.087, a);
  }
  function fence(p, q, bows = 0.52, links = false) {
    const [x, y, z] = p,
      [X, Y, Z] = q;
    const cable = (u, t) => [
      x + (X - x) * u,
      y + (Y - y) * u + t - 0.123 * 4 * u * (1 - u),
      z + (Z - z) * u,
    ];
    tube(
      iron,
      [
        [x, y - 0.51, z],
        [x, y + 1.12, z],
      ],
      0.036,
      7,
    );
    for (const t of [0.42, 0.98]) {
      const pts = Array.from({ length: 6 }, (_, i) => cable(i / 5, t));
      if (!links || t < 0.9) tube(iron, pts, 0.019, 5);
      else {
        const l = Math.hypot(X - x, Y - y, Z - z),
          N = round(l / 0.123),
          r = (l / N) * 0.658;
        for (let k = 0; k < N; k++) {
          const a = cable((k + 0.5) / N, t),
            b = cable((k + 0.6) / N, t);
          const d = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize();
          const side = new T.Vector3().crossVectors(d, new T.Vector3(0, 1, 0)).normalize();
          if (k % 2) side.cross(d).normalize();
          tube(
            iron,
            Array.from({ length: 11 }, (_, i) =>
              new T.Vector3()
                .fromArray(a)
                .addScaledVector(d, cos((i * PI) / 5) * r)
                .addScaledVector(side, sin((i * PI) / 5) * 0.032)
                .toArray(),
            ),
            0.009,
            4,
          );
        }
      }
    }
    for (let i = 0, N = random() < bows ? 2 + Math.floor(random() * 6) : 0; i < N; i++) {
      const a = cable(random() ** 2, 0.98);
      ribbon(...a, 0.16 + random() * 0.54, (random() - 0.5) * 0.31);
    }
  }
  // Step spans are in the east-west direction. Compensate for oblique
  // crossings to keep the clear width perpendicular to the centreline.
  function halfWidth(z) {
    const grade = (spine(z + 0.75) - spine(z - 0.75)) / 1.5;
    return Math.max(z > 346 ? 1.68 : z < 67 ? 1.54 : 1.31, 1.22 * Math.hypot(1, grade));
  }
  const rail = (z, side) => point(z, side * (halfWidth(z) + 0.068));
  // The slab edge and chain posts use the same curve as the camera path.
  const runs = [
    [870, 346, 1320],
    [346, 67, 586],
    [67, 48, 32],
    [48, 36, 25],
    [36, 18, 32],
    [18, 1, 45],
    [1, -11, 18],
  ];
  for (const [z0, z1, count] of runs) {
    for (let k = 0; k < count; k++) {
      const a = T.MathUtils.lerp(z0, z1, k / count),
        b = T.MathUtils.lerp(z0, z1, (k + 1) / count);
      const z = (a + b) * 0.5,
        y = pathLevel(z);
      const width = halfWidth(z) + (z < 67 ? 0 : random() * 0.035);
      const A = spine(a),
        B = spine(b);
      const epsilon = 0.004;
      sheet(
        rock,
        4,
        1,
        (u, v) => [
          T.MathUtils.lerp(A, B, v) + (2 * u - 1) * width,
          y + 0.019 * abs(2 * u - 1) ** 2,
          a + v * (b - a) - epsilon * v,
        ],
        1,
        0.22,
      );
      sheet(
        rock,
        4,
        1,
        (u, v) => [A + (2 * u - 1) * width, y - 0.53 * (1 - v) + 0.019 * abs(2 * u - 1) ** 2, a],
        1,
        0.18,
      );
      for (const side of sides)
        sheet(
          rock,
          1,
          1,
          (u, v) => [
            T.MathUtils.lerp(A, B, u) + side * width,
            y - 0.53 * (1 - v) + 0.019,
            T.MathUtils.lerp(a, b, u),
          ],
          0.4,
          0.15,
        );
      walk.push(point(z));
    }
  }
  for (const [south, north] of [
    [870, 841],
    [794, 561],
    [538, 346],
    [346, 67],
    [48, 36],
    [18, 1],
  ]) {
    const N = round((south - north) / 2.28);
    for (let i = 0; i < N; i++)
      for (const side of sides) {
        const z = south + ((north - south) * i) / N;
        fence(
          rail(z, side),
          rail(z + (north - south) / N, side),
          z > 346 ? 0.135 : 0.59,
          z < 104 || abs(z - 197) < 8 || (z > 335 && z < 355),
        );
      }
  }
  for (const side of sides)
    for (let k = 0; k < 9; k++) fence([6.8 * side, 0, 1 - 2 * k], [6.8 * side, 0, -1 - 2 * k], 0.91);
  for (let k = 0; k < 8; k++) fence([6.8 - 1.7 * k, 0, -17], [5.1 - 1.7 * k, 0, -17], 1);
  for (const [z, w, d] of [
    [57.5, 27, 19],
    [27, 34, 18],
    [-8, 15, 18],
  ]) {
    const y = pathLevel(z) - 0.033;
    const x = z < 0 ? 0 : 3.7;
    box(m.base, x, y - 1.65, z, w, 3.22, d);
    sheet(
      z < 0 ? rock : m.paving,
      6,
      6,
      (u, v) => [x + w * (u - 0.5), y, z + d * (0.5 - v)],
      w / 5,
      d / 5,
    );
  }
  flush('屈岭 · 双链凿阶');
  // Rounded joint blocks share the same parametric surface for the inscriptions.
  const signedPow = (v, n) => Math.sign(v) * abs(v) ** n;
  function boulder(x, y, z, w, h, d, tilt, rough, labels = []) {
    const phi = random() * 7;
    const face = (a, b, off = 0) => {
      const r = signedPow(cos(b), 0.64);
      let X = r * signedPow(sin(a), 0.63),
        Y = signedPow(sin(b), 0.68),
        Z = r * signedPow(cos(a), 0.68);
      const grain =
        noise(3 * X + phi, 4 * Y + Z) * 0.71 +
        noise(9 * Z + X * 4, 8 * Y) * 0.24 +
        noise(31 * X, 25 * Y) * 0.09;
      const f = 1 + rough * grain;
      return [x + w * X * f + h * Y * tilt, y + h * Y * f - w * X * tilt * 0.21, z + d * Z * f + off];
    };
    // Sample the face of the rock directly when conforming lettering.
    sheet(rock, 88, 50, (u, v) => face((u - 0.5) * TAU, (v - 0.5) * PI), w * 1.25, h * 0.63);
    for (const [label, A, B, W, H] of labels) {
      const ink = lettering(label, 0x214633);
      sheet(ink, 52, 22, (u, v) => face(A + W * (u - 0.5), B + H * (v - 0.5), 0.064));
    }
  }
  boulder(-8, -9.58, 55, 5.9, 6.67, 5.88, -0.08, 0.089, [
    ['蓮峰', 0.16, 0.71, 0.81, 0.39],
    ['金天重鎮', -0.47, 0.097, 0.94, 0.21],
    ['人間天上', 0.7, 0.26, 0.75, 0.16],
    ['洞花蓮', 0.063, 0.002, 0.42, 0.13],
  ]);
  boulder(-8.15, -3.65, 55, 6.68, 1.23, 4.72, -0.23, 0.15);
  // Arched stone doorway and recessed wooden leaves on the southern face.
  at(-7.4, -12.59, 61.11, 0, () => {
    box(m.ink, 0, 1.02, 0, 1.66, 2.12, 0.26);
    oval(m.ink, 0, 2, 0.015, 0.83, 0.76, 0.154, 0, 22, 16);
    for (const s of sides) {
      box(wood, s * 0.344, 1.01, 0.142, 0.68, 2, 0.07);
      box(m.base, 0.856 * s, 0.97, 0.105, 0.25, 2, 0.54);
      oval(iron, 0.14 * s, 1.13, 0.195, 0.053, 0.053, 0.062);
    }
    for (let i = 0; i < 13; i++) {
      const t = (PI * (i + 0.5)) / 13;
      box(m.base, 0.848 * cos(t), 1.97 + 0.837 * sin(t), 0.105, 0.25, 0.203, 0.54, t);
    }
  });
  obstacles.push([-14.98, 49, -1.88, 61.54, -2.2]);
  boulder(-6.52, -7.1, 17, 4.41, 3.11, 4.14, -0.28, 0.12, [['崖身守', 0.014, 0.16, 0.89, 0.29]]);
  boulder(-7.21, -2.26, 16, 5.12, 2.67, 4.21, 0.36, 0.13, [['石劈斧', 0.12, 0.19, 1.15, 0.37]]);
  boulder(-10.9, -4.6, 18, 2.43, 3.66, 3.27, -0.02, 0.23);
  obstacles.push([-13, 12, -1.69, 22, 1.38]);
  flush('莲花洞与斧劈石');
  // Weathered two-storey timber gallery over a masonry retaining wall.
  function roof(x, y, z, w, d, pavilion, tileMat = tiles) {
    for (const s of sides) {
      const surf = (u, v) => [
        x + u * w,
        y + 2.18 * (1 - v) ** 1.52 + 0.78 * abs(u) ** 5 * (0.4 + v * 0.6),
        z + s * v * d * (0.98 + 0.02 * u * u),
      ];
      sheet(tileMat, 34, 14, (u, v) => surf(u * 2 - 1, v), 2, 1);
      // Curved eave ends and horizontal overlaps of successive tile courses.
      if (tileMat !== tiles) {
        for (let k = 1; k < 13; k++) {
          const t = k / 13;
          tube(
            tileMat,
            Array.from({ length: 35 }, (_, i) => surf(i / 17 - 1, t)),
            0.026,
            5,
          );
        }
      }
      const n = round(w * 10);
      if (tileMat !== tiles)
        for (let i = 0; i <= n; i++) {
          const [a, b, c] = surf((i * 2) / n - 1, 1);
          oval(tileMat, a, b - 0.027, c + s * 0.118, 0.078, 0.085, 0.046, 0, 7, 4);
          oval(m.copper, a, b - 0.023, c + s * 0.155, 0.025, 0.025, 0.012, 0, 6, 3);
        }
      for (let i = 0; i <= n; i++)
        tube(
          tileMat,
          Array.from({ length: 9 }, (_, k) => surf((i * 2) / n - 1, k / 8)),
          0.057,
          6,
        );
      tube(
        tileMat,
        Array.from({ length: 35 }, (_, i) => surf(i / 17 - 1, 1)),
        0.125,
        8,
      );
      for (const k of sides)
        tube(
          tileMat,
          Array.from({ length: 11 }, (_, i) => surf(k, i / 10)),
          0.166,
          9,
        );
      sheet(wood, 1, 14, (u, v) => [
        x + s * (w - 0.82),
        y - 0.07 + u * (0.15 + 2.19 * (1 - abs(v * 2 - 1)) ** 1.55),
        z + d * (2 * v - 1),
      ]);
    }
    tube(
      tileMat,
      [
        [-w + x, y + 2.97, z],
        [x - 0.69 * w, y + 2.45, z],
        [x, y + 2.34, z],
        [x + 0.69 * w, y + 2.45, z],
        [w + x, y + 2.97, z],
      ],
      pavilion ? 0.136 : 0.217,
      9,
      6,
    );
    for (const s of sides) oval(tileMat, x + s * w, y + 3.05, z, 0.21, 0.31, 0.26);
  }
  at(11.42, -8.36, 27, 0, () => {
    box(m.base, 0, -3.96, 0, 17.5, 7.8, 9);
    box(wood, 0, 3.2, -0.74, 17, 6.4, 6.97);
    for (let j = 0; j < 2; j++) {
      const y = j * 3.24;
      box(m.dark, 0, y, 0, 17.72, 0.28, 9.23);
      box(wood, 0, y + 3.11, 4.19, 17.56, 0.27, 0.34);
      for (let i = 0; i <= 6; i++) {
        const x = (i - 3) * 2.78;
        pillar(wood, x, y + 1.58, 4.19, 0.14, 0.14, 3.25);
        pillar(m.base, x, y + 0.19, 4.19, 0.214, 0.18, 0.42);
        for (let k = 0; k < 3; k++)
          box(m.copper, x, y + 2.77 + 0.11 * k, 4.19, 0.34 + 0.245 * k, 0.123, 0.62);
        if (i === 6) continue;
        box(m.ink, x + 1.39, y + 1.61, 2.83, 2.48, 2.6, 0.12);
        for (let v = 0; v <= 14; v++) box(wood, x + 0.19 + v * 0.17, y + 1.93, 2.94, 0.041, 1.86, 0.06);
        for (let v = 0; v < 10; v++) box(wood, x + 1.39, y + 1 + v * 0.184, 2.94, 2.48, 0.04, 0.06);
        box(wood, x + 1.39, y + 0.54, 2.92, 2.52, 0.78, 0.14);
        if (j)
          for (let k = 0; k < 11; k++)
            box(wood, x + 0.15 + k * 0.232, y + 0.58, 4.24, 0.057, 0.92, 0.067);
      }
      if (j) box(wood, 0, y + 1.03, 4.24, 17.2, 0.114, 0.16);
    }
    roof(0, 6.42, 0, 9.64, 5.03, false);
    panel(lettering('宮雲翠', '#ffde92', '#1c534d'), 0, 3.61, 4.91, 3.99, 1.39);
    for (const s of sides)
      for (let i = 0; i < 5; i++) ribbon(s * (2.1 + 0.09 * i), 4.08, 4.92, 1.05, 0.21 * s);
    for (let i = 0; i < 6; i++) box(m.base, 0, -0.058 - 0.103 * i, 4.94 + i * 0.359, 6.54, 0.21, 0.37);
  });
  obstacles.push([2.24, 21.82, 21.37, 32.2, 1.49]);
  at(11.42, -8.37, 34.59, 0, () => {
    turn(
      m.patina,
      [
        [0.4, 0],
        [0.34, 0.43],
        [0.78, 0.75],
        [0.67, 1.12],
        [0.84, 1.18],
        [0.57, 1.24],
        [0.54, 1.46],
        [0.04, 1.48],
      ],
      38,
    );
    for (let j = 0; j < 48; j++)
      ribbon(0.74 * cos((j * TAU) / 48), 1.18, 0.74 * sin((j * TAU) / 48), 0.28 + random() * 0.68);
  });
  obstacles.push([10.41, 33.56, 12.43, 35.55, -6.7]);
  flush('翠云宫');
  at(11.6, -12.58, 63, 0, () => {
    box(m.base, 0, -2.73, 0, 7.23, 5.41, 6.18);
    for (const s of sides)
      for (const k of sides) pillar(wood, s * 2.64, 1.68, k * 2.36, 0.142, 0.122, 3.42);
    for (const s of sides) box(m.patina, 0, 3.22, 2.36 * s, 6.93, 0.4, 0.47);
    roof(0, 3.49, 0, 3.9, 3.4, true);
  });
  obstacles.push([7.56, 59, 15.72, 66.6, -5.6]);
  at(0, 0, -13.93, 0, () => {
    const slab = mat('黑石碑', 0x29292b, 0.48);
    box(slab, 0, 0.98, 0, 1.48, 1.96, 0.41);
    box(slab, 0, 2.01, 0, 1.23, 0.209, 0.41);
    for (const s of sides) box(slab, s * 0.636, 1.964, 0, 0.18, 0.213, 0.397, -s * 0.7854);
    for (const [text, y, w, h] of [
      ['華', 1.746, 0.35, 0.34],
      ['华山西峰', 1.333, 1.317, 0.356],
      ['（莲花峰）', 0.972, 1.18, 0.252],
      ['海拔 2086.6 米', 0.55, 1.26, 0.218],
    ])
      panel(lettering(text, 0xf8f3df), 0, y, 0.214, w, h);
  });
  obstacles.push([-0.8, -14.26, 0.8, -13.62, 2.16]);
  flush('摘星石 · 峰顶碑');
  const extra = westTrail({ W, m, iron, wood, rock, tiles, roof, boulder, lettering, obstacles, point });
  const pockets = flanks(W, height);
  for (const [x, z] of extra.planters)
    pockets.push([x, pathLevel(816) + 0.26, z, 0.68 + (z % 7) * 0.038]);
  for (const x of [68, 71, 76, 95, 99, 106]) {
    const z = 841 + Math.sin(x * 0.888) * 1.9;
    pockets.push([x, height(x, z), z, 0.88 + 0.34 * Math.cos(x * 1.3)]);
  }
  brush(W, height);
  const scatter = seedRandom(2221);
  for (let i = 0; i < 100; i++) {
    const z = 365 + scatter() * 494;
    if (z > 773 || (z > 424 && z < 475) || (z > 528 && z < 574)) continue;
    const x = spine(z) + (scatter() > 0.5 ? 1 : -1) * (9.15 + scatter() * 8);
    pockets.push([x, height(x, z), z, 0.57 + scatter() * 0.55]);
  }
  for (let i = 0; i < 38; i++) {
    const z = 4 + scatter() * 122;
    const x = spine(z) + (scatter() < 0.45 ? -1 : 1) * (8.9 + scatter() * 8.9);
    if ((z < 77 && (x > 0 || z > 43 || z < 27)) || z < 8) continue;
    pockets.push([x, height(x, z), z, 0.44 + scatter() * 0.45]);
  }
  for (let i = 0; i < 22; i++) {
    const x = i < 11 ? 57 : 115,
      z = 789 + (i % 11) * 5.88;
    pockets.push([x, height(x, z), z, 0.89 + scatter() * 0.45]);
  }
  grove(
    W,
    [
      [6.14, 52, 1.18],
      [-13, 20, 0.97],
      [-12.8, 10, 0.96],
      [-10.7, 7, 0.69],
      [24, 21, 1.32],
      [21, 24, 1.07],
      [26, 31, 1.24],
      [24, 38, 1.49],
      [21, 47, 1.16],
      [-13, 74, 0.93],
      [-14.3, 72.5, 0.8],
      [-13.6, 80.4, 0.56],
      [-16.4, 85.2, 0.71],
      [8, 132, 1.06],
      [13, 137, 0.66],
      [11, 135, 0.88],
      [13, 141, 0.94],
      [-14, 165, 0.84],
      [-12.7, 169, 0.48],
      [-9, 193, 0.56],
      [12, 204, 1.18],
      [12, 209, 1.01],
      [15, 204, 0.83],
      [-11, 243, 0.73],
      [-14, 247, 0.62],
      [-17, 250, 0.73],
      [6, 56, 0.9],
      [17, 57, 1.62],
      [-10, 45, 1.13],
      [-12, 34, 0.89],
      [-6, 6, 1.11],
      [7, 8, 0.86],
      [22, 44, 1.15],
      [10, 13, 1.03],
      [-11, 69, 0.81],
      [6, 82, 0.77],
      [9, 76, 1.1],
      [-8, 116, 0.62],
      [7.4, 153, 0.63],
      [9, 157, 1.16],
      [7, 224, 0.67],
      [6, 286, 0.51],
      [-7, 299, 0.63],
      [10, 317, 0.65],
    ]
      .map(([d, z, s]) => [spine(z) + d, height(spine(z) + d, z), z, s])
      .concat(pockets),
  );
  const views = [
    {
      id: 'west',
      name: '莲花峰',
      eye: [-109, 34, 172],
      target: [10, -18, 77],
      desc: '沿花岗岩山脊望向西峰，青龙背从南面接上峰顶。',
    },
    {
      id: 'ridge',
      name: '青龙背',
      eye: [...point(195)],
      target: point(164),
      desc: '两道铁索夹着石阶，越过两侧深谷，一路向上。',
    },
    {
      id: 'lotus',
      name: '莲花洞',
      eye: [0.72, -8.39, 77.4],
      target: [-4.62, -8.26, 55],
      desc: '莲花石上覆一块薄石，摩崖题刻间留着一道洞门。',
    },
    {
      id: 'palace',
      name: '翠云宫',
      eye: [11.8, -3.91, 46.9],
      target: [11.42, -4.95, 28],
      desc: '面向山路的两层木廊，廊柱下承石墙。',
    },
    {
      id: 'axe',
      name: '斧劈石',
      eye: [0.39, -4.31, 30.48],
      target: [-6, -3.31, 17],
      desc: '斜裂的巨石下，是沉香劈山救母的传说。',
    },
    {
      id: 'top',
      name: '西峰极顶',
      eye: [-1.17, 1.76, -6.7],
      target: [0, 1.41, -14.27],
      desc: '越过守身崖旁的石阶，在峰顶碑前远望秦岭。',
    },
  ];
  views[1].eye[1] += 2.08;
  views.splice(1, 0, ...extra.approach);
  views.splice(views.length - 1, 0, extra.tower);
  function walkwayHeight(x, z) {
    if (x >= 60 && x <= 112.1 && z > 793 && z < 840) return pathLevel(816);

    if (z >= low - 1 && z <= high + 0.4 && abs(x - spine(z)) < 1.66) return pathLevel(z);
    if (z >= 48 && z <= 67 && x >= -9.8 && x <= 17.2) return pathLevel(z);
    if (z >= 18 && z <= 36 && x >= -13.3 && x <= 20.7) return pathLevel(z);
    if (z >= -17 && z < 1 && abs(x) < 7.5) return 0;
    return null;
  }
  const upper = walk.filter((p) => p[2] < 346);
  const stops = [
    ['青龙背', point(252)],
    ['莲花洞', point(64)],
    ['翠云宫', point(34)],
    ['斧劈石', point(22)],
    ['杨公塔', point(-3)],
    ['西峰极顶', 1],
  ];
  const trails = [
    {
      name: '索道上站至西峰极顶',
      viewId: 'station',
      walk,
      stops: [
        ['索道上站', 0],
        ['镇岳宫', point(838)],
        ['林间石阶', point(742)],
        ['歇脚亭', point(556)],
        ['巨灵足', point(462)],
        ['山口', point(354)],
        ...stops,
      ],
    },
    {
      name: '镇岳宫与玉井',
      viewId: 'well',
      walk: extra.court,
      stops: [
        ['山门', 0],
        ['玉井', extra.court[4]],
        ['主殿', extra.court[7]],
        ['东廊', extra.court[10]],
        ['石阶口', 1],
      ],
    },
    { name: '青龙背至西峰极顶', viewId: 'ridge', walk: upper, stops: [['青龙背南端', 0], ...stops] },
  ];
  return { views, walk, trails, obstacles, walkwayHeight };
}
