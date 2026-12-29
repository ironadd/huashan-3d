// Branch scaffolds and small, uneven sprays replace foreground tree cards.
import * as T from 'three';
import { seedRandom, noise } from './height.js';
function twigs() {
  if (typeof document === 'undefined') return null;
  const rng = seedRandom(2984),
    cv = document.createElement('canvas');
  cv.height = 288;
  cv.width = 512;
  const ctx = cv.getContext('2d');
  function stroke(x, y, X, Y, w, color) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(X, Y);
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  function spray(x, y, a, len, depth) {
    const X = x + Math.cos(a) * len,
      Y = y + Math.sin(a) * len;
    stroke(x, y, X, Y, depth + 1, '#464331');
    if (depth > 0) {
      for (let j = -2; j <= 2; j++)
        spray(X, Y, a * 0.73 - 0.41 + j * (0.22 + 0.19 * rng()), len * (0.38 + 0.29 * rng()), depth - 1);
    } else {
      for (let i = 0; i < 52; i++) {
        const u = rng(),
          A = a + 2.9 * (rng() - 0.5);
        const r = 5 + rng() * 15,
          c = ['#5f763f', '#9eac60', '#6d813c', '#4e683d', '#395332'][Math.floor(rng() * 5)];
        stroke(
          x + (X - x) * u,
          y + (Y - y) * u,
          X + r * Math.cos(A),
          Y + r * Math.sin(A),
          0.45 + 1.13 * rng(),
          c,
        );
      }
    }
  }
  for (let k = -4; k <= 4; k++) spray(256, 244, -Math.PI / 2 + k * 0.332, 75 + rng() * 29, 3);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
export function grove(W, positions) {
  const rng = seedRandom(8031);
  const bark = new T.MeshStandardMaterial({ name: '苍松 · 枝干', color: 0x493b30, roughness: 1 });
  const map = twigs();
  const shades = [0x869d78, 0xacb482, 0xb5ba94, 0x829779, 0x99a77e].map((color, i) => {
    const mat = new T.MeshStandardMaterial({
      name: '针叶簇 ' + i,
      color,
      roughness: 0.9,
      map,
      alphaTest: 0.38,
      side: T.DoubleSide,
    });
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal=normalize(mat3(viewMatrix)*vec3(.06,1.,-.08));',
      );
    };
    return mat;
  });
  const { tube, sheet, at, flush } = W;
  const { sin, cos, PI } = Math;
  for (const [X, Y, Z, S] of positions) {
    at(
      X,
      Y - 0.43,
      Z,
      rng() * 6.28,
      () => {
        const bend = rng() * 0.5 + 0.73;
        tube(
          bark,
          [
            [0, 0, 0],
            [0.18, 1.73, 0.22],
            [0.86, 3.7, -0.09],
            [0.68, 4.6, -0.18],
            [bend, 6.2, 0],
            [1.84, 7.38, 0.09],
          ],
          [0.34, 0.25, 0.17, 0.15, 0.089, 0.018],
          8,
          3,
        );
        for (let j = 0; j < (S < 0.8 ? 7 : 11); j++) {
          const a = j * 2.4 + rng() * 0.38,
            y = 3.21 + j * 0.36,
            x = y < 4.8 ? 0.69 : y < 6.3 ? bend : 1.46;
          const l = (1.94 + rng() * 2.34) * (1 - j * 0.063),
            dir = cos(a),
            fwd = sin(a);
          const end = [x + dir * l, y + 0.34 + rng() * 0.63, l * fwd];
          tube(
            bark,
            [[x, y, 0], [x + dir * l * 0.53, y - 0.07, fwd * l * 0.46], end],
            [0.107, 0.07, 0.019],
            6,
            2,
          );
          for (let k = 0; k < 5; k++) {
            const angle = a + (k - 2) * 0.74 + rng() * 0.36,
              t = 0.44 + k * 0.123;
            const xx = x + dir * l * t + 0.83 * cos(angle),
              yy = y + 0.53 + t * 0.29 + rng() * 0.53,
              zz = fwd * l * t + 0.85 * sin(angle);
            tube(
              bark,
              [
                [x + dir * l * t, y + (end[1] - y) * t - 0.17, fwd * l * t],
                [xx, yy, zz],
              ],
              [0.035, 0.011],
              4,
            );
            const scale = 0.49 + rng() * 0.52;
            for (let i = 0; i < (S < 0.8 ? 3 : 5); i++) {
              const col = shades[Math.floor(rng() * shades.length)];
              const a = angle + 1.257 * i,
                h = 0.45 + 0.68 * rng();
              sheet(col, 2, 2, (u, v) => {
                const d = (u - 0.5) * 2.08 * scale,
                  r = (v - 0.16) * scale * 1.19;
                return [
                  xx + d * cos(a) + r * sin(a),
                  yy + r * h - 0.13 * Math.abs(d),
                  zz - d * sin(a) + r * cos(a),
                ];
              });
            }
          }
        }
      },
      S,
    );
  }
  flush('崖畔古松');
}
