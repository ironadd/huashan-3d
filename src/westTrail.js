import * as T from 'three';
import { spine, pathLevel, seedRandom, noise } from './height.js';
import { sides } from './workshop.js';

export function westTrail({
  W,
  m,
  iron,
  wood,
  rock,
  tiles,
  roof,
  boulder,
  lettering,
  obstacles,
  point,
}) {
  const { box, tube, at, turn, oval, panel, sheet, pillar, flush } = W;
  const rand = seedRandom(8973);
  const mat = (name, color) =>
    new T.MeshStandardMaterial({ name, color, roughness: 0.76, side: T.DoubleSide });
  const green = mat('孔雀绿琉璃瓦', 0x33584e),
    blue = mat('青绿彩枋', 0x155165),
    plaster = mat('石灰墙', 0xbab4a4);
  // Stained glaze follows each roof row. Rain streaks on lime render
  // gather above the lower courses and under the drip edges.
  function age(surface, glazed) {
    const n = 512,
      bytes = new Uint8Array(n * n * 4),
      rng = seedRandom(glazed ? 317 : 516);
    for (let y = 0, i = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const grime =
          noise(x / 73, y / 101) * 0.26 + noise(x / 11, y / 121) * 0.18 + noise(x / 9, y / 12) * 0.15;
        const seam = glazed
          ? y % 40 < 3
            ? 0.22
            : 0
          : 0.32 * Math.exp(-y / 51) + 0.17 * Math.exp(-(n - y) / 57);
        const e = Math.min(1, Math.max(0.12, 0.75 + grime + 0.17 * rng() - seam - 0.26 * rng() ** 8));
        bytes[i++] = 244 * e;
        bytes[i++] = 249 * e;
        bytes[i++] = 227 * e;
        bytes[i++] = 255;
      }
    const map = new T.DataTexture(bytes, n, n);
    map.wrapS = map.wrapT = T.MirroredRepeatWrapping;
    map.needsUpdate = map.generateMipmaps = true;
    map.minFilter = T.LinearMipMapLinearFilter;
    map.magFilter = T.LinearFilter;
    map.anisotropy = 4;
    surface.map = surface.bumpMap = map;
    surface.bumpScale = 0.023;
  }
  age(green, true);
  age(plaster, false);
  green.roughness = 0.41;
  const h = pathLevel(816);
  const woodPost = mat('风化木柱', 0x5c4234);
  function foundation(x, y, z, w, d) {
    box(m.slate, x, y - 2.32, z, w, 4.636, d);
    sheet(m.paving, 5, 4, (u, v) => [x + (u - 0.5) * w, y, z + (0.5 - v) * d], w / 4, d / 4);
  }
  function post(x, y, z, name, direction = 0) {
    at(x, y, z, direction, () => {
      box(woodPost, 0, 0.94, 0, 0.16, 2.13, 0.16);
      box(m.dark, 0, 1.69, 0, 1.86, 0.49, 0.155);
      panel(lettering(name, 0xffefce), 0, 1.7, 0.085, 1.61, 0.342);
      for (const r of sides) box(m.brass, 0.86 * r, 1.69, 0.081, 0.018, 0.393, 0.022);
      box(m.base, 0, 0.15, 0, 0.36, 0.29, 0.36);
    });
  }
  function stoneRail(x, y, z, n) {
    for (let j = 0; j <= n; j++) {
      box(m.ivory, x + j * 1.65, y + 0.49, z, 0.215, 0.99, 0.215);
      oval(m.ivory, x + j * 1.65, y + 1.03, z, 0.14, 0.16, 0.14);
      if (j < n)
        for (const dy of [0.29, 0.81]) box(m.ivory, x + j * 1.65 + 0.82, y + dy, z, 1.64, 0.138, 0.14);
    }
  }
  // The two side halls face one another. The stepped stone court joins the hiking
  // trail at the same elevation and leaves the centre open all the way to the well.
  foundation(87, h - 0.038, 816, 51, 45);
  function hall(x, z, w, d, a, title) {
    at(x, h, z, a, () => {
      box(m.base, 0, 0.54, 0, w * 2, 1.15, d * 2);
      box(wood, 0, 2.73, -0.65, w * 1.92, 3.48, d * 2 - 1.3);
      for (const s of sides) {
        box(plaster, (w - 0.22) * s, 2.8, -0.12, 0.42, 3.41, d * 1.71);
        for (const level of [1.34, 4.26]) box(wood, w * s, level, -0.12, 0.13, 0.225, 1.74 * d);
        for (let j = -2; j <= 2; j++) box(wood, w * s, 2.84, d * 0.41 * j - 0.12, 0.093, 3.22, 0.169);
      }
      const bays = 5;
      for (let i = 0; i <= bays; i++) {
        const X = (i / bays - 0.5) * w * 1.88;
        pillar(m.red, X, 2.78, d - 0.22, 0.155, 0.142, 3.48, 10);
        pillar(m.ivory, X, 1.25, d - 0.22, 0.229, 0.188, 0.32, 12);
        for (let j = 0; j < 5; j++)
          box(
            j % 2 ? blue : m.copper,
            X,
            4.31 + j * 0.105,
            d - 0.15,
            0.4 + j * 0.145,
            0.102,
            0.45 + j * 0.163,
          );
        if (i === bays) continue;
        const mid = X + w * 0.188;
        box(m.red, mid, 2.63, d - 1.25, w * 0.358, 2.92, 0.132);
        box(m.ink, mid, 3.05, d - 1.16, w * 0.298, 1.59, 0.051);
        for (let j = -5; j <= 5; j++)
          box(wood, mid + w * j * 0.0293, 3.06, d - 1.114, 0.044, 1.6, 0.049);
        for (let j = -3; j <= 3; j++)
          box(wood, mid, 3.06 + j * 0.232, d - 1.098, w * 0.312, 0.043, 0.05);
      }
      box(blue, 0, 4.39, d - 0.19, w * 2, 0.58, 0.55);
      for (const j of [-1, 1]) box(m.brass, 0, 4.39 + j * 0.23, d + 0.101, w * 1.99, 0.038, 0.035);
      for (let j = -9; j <= 9; j++)
        box(m.silverRoof, (j * w) / 10, 4.39, d + 0.121, 0.15, 0.15, 0.032, 0.7854);
      roof(0, 4.84, 0, w + 0.9, d + 0.88, true, green);
      panel(m.plaque(title), 0, 3.98, d + 0.238, 2.55, 0.831);
      for (let j = 0; j < 7; j++) {
        box(rock, 0, 1.037 - j * 0.153, d + 0.164 + j * 0.33, 3.7, 0.162, 0.36);
        for (const side of sides)
          box(m.ivory, side * 1.95, 0.628 - j * 0.076, d + 0.164 + j * 0.33, 0.23, 1.7 - j * 0.15, 0.33);
      }
      stoneRail(-w + 0.19, 1.11, d, Math.max(1, Math.floor((w - 2.1) / 1.65)));
      stoneRail(2.17, 1.11, d, Math.max(1, Math.floor((w - 2.1) / 1.65)));
    });
    const sx = (a ? d : w) + 1,
      sz = (a ? w : d) + 1;
    obstacles.push([x - sx, z - sz, x + sx, z + sz, h + 8.15]);
  }
  hall(99, 800, 7.81, 4.47, 0, '宮岳鎮');
  hall(108.4, 817, 6.74, 3.6, -Math.PI / 2, '真源');
  hall(67, 815, 8.4, 3.73, Math.PI / 2, '玉井');
  for (let i = 0; i < 3; i++) stoneRail(61 + i * 1.65 * 4, h, 795, 4);
  // Edge masonry, pine planters and run-off at the lip of the platform.
  for (const [x, n] of [
    [61.72, 12],
    [88.7, 14],
  ]) {
    stoneRail(x, h - 0.02, 837.76, n);
    for (let i = 0; i < n * 2; i++) {
      box(rock, x + i * 0.825 + 0.39, h - 0.172, 838.32, 0.817, 0.256, 0.58);
      box(m.slate, x + i * 0.825 + 0.28, h - 0.418, 838.24, 0.816, 0.239, 0.59);
    }
  }
  const masonry = seedRandom(87219);
  for (let i = 0; i < 172; i++) {
    const x = 61.8 + masonry() * 50.4;
    if (Math.abs(x - 85) < 2.96) continue;
    const z = 838.63 + masonry() * 2.52;
    const r = 0.11 + masonry() ** 2 * 0.92;
    oval(
      i % 3 ? rock : m.slate,
      x,
      h - 0.45 - 0.041 * Math.abs(x - 85),
      z,
      r * 1.42,
      r * 1.12,
      r,
      0.32 - masonry() * 0.6,
      8,
      5,
    );
  }
  const planters = [
    [77, 831],
    [93, 832],
    [79, 808],
    [76, 820],
    [105, 832],
    [107, 795],
    [92, 795],
  ];
  for (const [x, z] of planters) {
    at(x, h, z, 0, () => {
      turn(
        m.slate,
        [
          [1.57, -0.11],
          [1.58, 0.28],
          [1.66, 0.34],
          [1.66, 0.44],
          [1.37, 0.44],
          [1.37, 0.2],
        ],
        12,
      );
      pillar(woodPost, 0, 0.155, 0, 1.39, 1.39, 0.306, 12);
      for (let k = 0; k < 14; k++) {
        const a = k * 2.39,
          r = 0.72 + masonry() * 0.48;
        oval(rock, r * Math.sin(a), 0.314, r * Math.cos(a), 0.24, 0.158, 0.33, 0.21, 7, 4);
      }
    });
  }
  // Octagonal well with a hollow stone lip and a dark water surface.
  at(98, h, 818, 0, () => {
    turn(
      rock,
      [
        [1.43, 0],
        [1.41, 0.22],
        [1.03, 0.244],
        [0.938, 0.76],
        [1.06, 0.8],
        [1.06, 0.92],
        [0.667, 0.92],
        [0.667, 0.048],
      ],
      8,
    );
    pillar(blue, 0, 0.24, 0, 0.67, 0.67, 0.035);
  });
  obstacles.push([96.5, 816.5, 99.5, 819.5, h + 0.95]);
  for (const s of sides) {
    const x = 85 + s * 2.71;
    pillar(m.red, x, h + 2.08, 836, 0.19, 0.163, 4.26);
    pillar(rock, x, h + 0.34, 836, 0.42, 0.27, 0.78);
    for (let j = 0; j < 4; j++)
      box(blue, x, h + 3.69 + j * 0.14, 836, 0.7 + j * 0.29, 0.17, 0.73 + j * 0.27);
    box(wood, x, h + 3.56, 836, 0.46, 0.98, 1.62);
    obstacles.push([x - 0.24, 835.8, x + 0.24, 836.2, h + 4.4]);
  }
  box(blue, 85, h + 3.97, 836, 6.81, 0.672, 1.33);
  roof(85, h + 4.34, 836, 4.031, 1.96, true, green);
  panel(m.plaque('宮岳鎮'), 85, h + 3.79, 836.69, 2.3, 0.821);
  post(82.3, h, 812, '西峰 ↑');
  flush('镇岳宫 · 石院与玉井');
  // A dark, recessed portal at the cliff station. The walking path starts outside.
  const stationY = pathLevel(870);
  foundation(85, stationY - 0.09, 876, 34, 19);
  at(85, stationY, 882, Math.PI, () => {
    box(m.ink, 0, 2.85, 0, 10.5, 6.05, 0.34);
    for (let i = -3; i <= 3; i++) box(m.patina, i * 1.31, 2.1, 0.35, 0.054, 4.22, 0.16);
    for (const s of sides) box(rock, s * 5.24, 3.16, 0.67, 0.95, 6.63, 2.53);
    box(rock, 0, 5.88, 0.71, 11.27, 1.98, 2.67);
    panel(m.plaque('西峰索道'), 0, 5.79, 2.08, 5.4, 1.18);
    for (let k = 0; k < 4; k++) box(m.ivory, 0, 0.131 * k, 0.35 + (3 - k) * 0.51, 9.46, 0.13, 1.81);
  });
  for (let i = -3; i <= 3; i++)
    boulder(85 + i * 6.6, stationY + 2 + rand() * 5, 894, 6.51, 13 + rand() * 5, 8, 0.16, 0.175);
  obstacles.push([62, 879, 111, 903, stationY + 25]);
  post(spine(865) + 2.74, pathLevel(865), 865, '镇岳宫 ↑');
  flush('上站 · 出站口');
  // Roadside shelter with benches and a stone compass pedestal.
  const x = spine(550),
    y = pathLevel(550);
  foundation(x - 5, y - 0.07, 550, 17, 14);
  for (const side of sides) {
    for (const k of sides)
      pillar(wood, x - 8 + 2.51 * side, y + 1.51, 550 + 2.23 * k, 0.125, 0.111, 3.11);
    box(wood, x - 8, y + 0.52, 550 + 2.22 * side, 5.3, 0.17, 0.54);
    box(m.red, x - 8, y + 2.97, 550 + 2.22 * side, 5.56, 0.31, 0.28);
  }
  roof(x - 8, y + 3.07, 550, 3.42, 3.11, true);
  obstacles.push([x - 11.6, 546.81, x - 4.41, 553.25, y + 6.41]);
  post(x + 2.82, y, 550, '青龙背 ↑');
  const a = spine(452);
  boulder(a + 6.31, pathLevel(452) + 0.62, 452, 3.36, 3.92, 3.77, -0.21, 0.16, [
    ['巨靈足', -0.2, 0.1, 0.99, 0.252],
  ]);
  obstacles.push([a + 2.5, 448, a + 10, 456, pathLevel(452) + 5.4]);
  foundation(spine(361), pathLevel(361) - 0.081, 361, 15, 12);
  post(spine(361) + 3.2, pathLevel(361), 361, '西峰 ↑');
  flush('林间歇脚亭与巨灵足');
  // A hexagonal stone memorial on the east shoulder behind Cuiyun Palace.
  at(4.37, 0, -5.62, 0, () => {
    turn(
      rock,
      [
        [1.78, -0.41],
        [1.78, 0.18],
        [1.55, 0.2],
        [1.55, 0.46],
        [1.18, 0.47],
        [1.18, 0.72],
        [0.95, 0.83],
        [0.94, 1.12],
        [0.74, 1.31],
        [0.688, 4.22],
        [0.96, 4.45],
        [1.09, 4.54],
        [1.09, 4.69],
        [0.56, 5.12],
        [0.34, 5.24],
        [0.23, 5.62],
        [0.018, 5.86],
      ],
      6,
      Math.PI / 6,
    );
    for (let i = 0; i < 6; i++)
      at(0, 0, 0, (i * Math.PI) / 3, () => {
        for (const [k, c] of [
          ...['壁立千仞', '楊公塔', '造化鐘神秀', '一覽眾山小', '西鎮何崇峻', '蓮花峰'][i],
        ].entries())
          panel(lettering(c, 0x383223), 0, 3.83 - k * 0.49, 0.65, 0.334, 0.406);
      });
  });
  obstacles.push([2.55, -7.46, 6.18, -3.85, 5.91]);
  // Forged blade at the cleft between the two stone masses.
  at(-4.87, -8.33, 22.98, 0, () => {
    box(m.slate, 0, 0.246, 0, 2.58, 0.52, 1.42);
    box(woodPost, 0, 1.58, 0, 0.145, 2.82, 0.145, -0.17);
    sheet(iron, 8, 4, (u, v) => [
      0.29 - u * 1.43,
      2.83 + (v - 0.5) * (0.42 + u * u * 0.92) + 0.14 * sinPi(v) * u,
      0.13 * u,
    ]);
    box(iron, 0.182, 2.836, 0, 0.35, 0.46, 0.24);
  });
  function sinPi(v) {
    return Math.sin(Math.PI * v);
  }
  obstacles.push([-6.3, 22, -3.56, 23.86, -4.72]);
  flush('杨公塔与沉香斧');
  const shot = (id, name, eye, target, desc) => ({ id, name, eye, target, desc });
  const approach = [
    shot(
      'station',
      '西峰索道上站',
      [78, stationY + 5.78, 864],
      [85, stationY + 3.47, 882],
      '索道站嵌在岩壁中，出站转向镇岳宫。',
    ),
    shot(
      'zhenyue',
      '镇岳宫',
      [85, h + 2.54, 852],
      [85, h + 2.49, 833],
      '绿瓦覆顶，山门后是石院和玉井。',
    ),
    shot(
      'well',
      '玉井',
      [91, h + 3.7, 825],
      [98, h + 1.47, 816],
      '绕过石井，抬头看主殿与配房的青绿彩梁。',
    ),
    shot(
      'shelter',
      '林间歇脚亭',
      [x + 1.4, y + 3.5, 558],
      [x - 7, y + 1.74, 550],
      '树荫和石亭之间有一段缓坡。',
    ),
    shot(
      'giant',
      '巨灵足',
      [spine(466), pathLevel(466) + 2.82, 466],
      [a + 5, pathLevel(452) + 1.37, 452],
      '循巨石旁的路标上行，前方将走出林带。',
    ),
  ];
  const tower = shot(
    'yang',
    '杨公塔',
    [-1.55, 2.24, 1],
    [4.37, 2.62, -5.62],
    '六面石塔立在峰顶，塔身刻有诗句。',
  );
  const court = [
    [85, h, 837],
    [85, h, 825],
    [87, h, 821],
    [89, h, 820],
    [94, h, 819],
    [95.3, h, 816],
    [95.3, h, 811],
    [98.7, h, 810],
    [100.39, h, 811],
    [100.96, h, 813],
    [100.96, h, 823],
    [99, h, 825],
    [89, h, 825],
    [86, h, 822],
    [85, h, 815],
    [85, h, 796],
  ];
  return { approach, tower, court, planters };
}
