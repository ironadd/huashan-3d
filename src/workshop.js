import * as THREE from 'three';

export const TAU = 2 * Math.PI;
export const sides = [-1, 1];
const { cos, sin } = Math;
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// Static pieces share a buffer per surface finish in each part of the summit.
// Dimensions are metres. The local front of every carving and bay is +Z.
export function workshop(scene) {
  let frame = new THREE.Matrix4();
  const batches = new Map(),
    cache = new Map();
  const matrix = new THREE.Matrix4(),
    normals = new THREE.Matrix3();
  const p = v3(),
    n = v3();
  function at(x, y, z, angle, callback, scale = 1) {
    const outer = frame;
    frame = outer.clone().multiply(new THREE.Matrix4().makeRotationY(angle).setPosition(x, y, z));
    if (scale !== 1) frame.scale(v3(scale, scale, scale));
    callback();
    frame = outer;
  }
  function add(material, geometry, x = 0, y = 0, z = 0, dx = 1, dy = 1, dz = 1, roll = 0) {
    if (!batches.has(material)) batches.set(material, { pos: [], norm: [], uv: [], index: [] });
    const b = batches.get(material),
      offset = b.pos.length / 3;
    matrix
      .makeRotationZ(roll)
      .scale(p.set(dx, dy, dz))
      .setPosition(x, y, z)
      .premultiply(frame);
    normals.getNormalMatrix(matrix);
    const { position, normal, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(matrix);
      n.fromBufferAttribute(normal, i).applyMatrix3(normals).normalize();
      b.pos.push(p.x, p.y, p.z);
      b.norm.push(n.x, n.y, n.z);
      b.uv.push(uv.getX(i), uv.getY(i));
    }
    for (const idx of geometry.index.array) b.index.push(idx + offset);
  }
  function flush(zone) {
    for (const [material, b] of batches) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.norm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      geo.setIndex(b.index);
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, material);
      mesh.name = zone + ' · ' + material.name;
      mesh.userData.landmark = true;
      // A number of roof, mantle and ledge surfaces are single-sided sheets.
      material.shadowSide = THREE.DoubleSide;
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
    }
    batches.clear();
  }
  const cube = new THREE.BoxGeometry();
  const plane = new THREE.PlaneGeometry();
  function box(mat, x, y, z, w, h, d, roll = 0) {
    add(mat, cube, x, y, z, w, h, d, roll);
  }
  function panel(mat, x, y, z, w, h) {
    add(mat, plane, x, y, z, w, h, 1);
  }
  function oval(mat, x, y, z, w, h, d, roll = 0, a = 10, b = 7) {
    const key = 'ball' + a + '-' + b;
    if (!cache.has(key)) cache.set(key, new THREE.SphereGeometry(1, a, b));
    add(mat, cache.get(key), x, y, z, w, h, d, roll);
  }
  function pillar(mat, x, y, z, rb, rt, h, count = 12) {
    const key = count + '-' + rt / rb;
    if (!cache.has(key)) cache.set(key, new THREE.CylinderGeometry(rt / rb, 1, 1, count));
    add(mat, cache.get(key), x, y, z, rb, h, rb);
  }
  // Parametric sheet, wound along dU × dV. Extra UV scale keeps stone slabs
  // the same physical size on different landings.
  function sheet(mat, a, b, surface, uScale = 1, vScale = 1) {
    const pos = [],
      uv = [],
      indices = [];
    for (let j = 0; j <= b; j++) {
      for (let i = 0; i <= a; i++) {
        pos.push(...surface(i / a, j / b, i, j));
        uv.push((i / a) * uScale, (j / b) * vScale);
        if (i && j) {
          const d = j * (a + 1) + i;
          indices.push(d - a - 2, d - a - 1, d, d - a - 2, d, d - 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    // Share normals across the UV seams on closed drapery, faces and beads.
    const normal = g.attributes.normal;
    for (let j = 0; j <= b; j++) {
      const left = j * (a + 1),
        right = left + a;
      p.fromBufferAttribute(g.attributes.position, left);
      if (p.distanceToSquared(n.fromBufferAttribute(g.attributes.position, right)) > 1e-10) continue;
      n.fromBufferAttribute(normal, left).add(p.fromBufferAttribute(normal, right)).normalize();
      normal.setXYZ(left, n.x, n.y, n.z);
      normal.setXYZ(right, n.x, n.y, n.z);
    }
    add(mat, g);
  }
  // Profile entries are [radius, elevation, optional depth radius].
  function turn(mat, profile, count = 32, offset = 0) {
    sheet(mat, count, profile.length - 1, (u, v, i, j) => {
      const [r, y, depth = r] = profile[j],
        a = TAU * u + offset;
      return [r * sin(a), y, depth * cos(a)];
    });
  }
  function tube(mat, path, radius, count = 6, subdivisions = 1) {
    const steps = (path.length - 1) * subdivisions;
    const pts = path.map((pt) => v3(...pt));
    const curve = subdivisions > 1 ? new THREE.CatmullRomCurve3(pts) : null;
    const centers = curve ? curve.getPoints(steps) : pts;
    const axes = [];
    let t = v3(),
      a;
    for (let j = 0; j <= steps; j++) {
      t.subVectors(centers[Math.min(j + 1, steps)], centers[Math.max(0, j - 1)]).normalize();
      if (!a) a = Math.abs(t.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0);
      const b = v3().crossVectors(t, a).normalize();
      a = v3().crossVectors(b, t).normalize();
      const k = Math.min(pts.length - 2, Math.floor(j / subdivisions));
      const r =
        typeof radius === 'number'
          ? radius
          : THREE.MathUtils.lerp(radius[k], radius[k + 1], j / subdivisions - k);
      axes.push([a.clone().multiplyScalar(r), b.multiplyScalar(r)]);
    }
    sheet(mat, count, steps, (u, v, i, j) =>
      centers[j]
        .clone()
        .addScaledVector(axes[j][0], cos(TAU * u))
        .addScaledVector(axes[j][1], sin(TAU * u))
        .toArray(),
    );
  }
  function beadRing(mat, radius, y, size, count = 24, band = false) {
    for (let i = 0; i < count; i++) {
      const a = (TAU * i) / count;
      oval(mat, radius * sin(a), y, radius * cos(a), size, size, size, 0, 6, 4);
    }
    if (band)
      turn(
        mat,
        [
          [radius - size, y - size],
          [radius, y],
          [radius - size, y + size],
        ],
        count,
      );
  }
  return { at, flush, box, panel, oval, pillar, sheet, turn, tube, beadRing };
}

// Grain, stone joints and tile relief are generated locally. No image requests.
function surfaceTexture(kind, random) {
  const size = kind === 'paving' ? 1024 : 256;
  const bytes = new Uint8Array(size * size * 4);
  const tone = Array.from({ length: 128 }, () => random());
  const tile = kind === 'glaze';
  for (let j = 0, k = 0; j < size; j++) {
    for (let i = 0; i < size; i++, k += 4) {
      let c = 221,
        warmth = 0;
      if (kind === 'paving') {
        const row = j >> 6,
          col = ((i + (row % 2) * 64) >> 7) % 8;
        const x = (i + (row % 2) * 64) % 128,
          y = j % 64;
        const gap = Math.min(x, 128 - x, y, 64 - y);
        c = 194 + 29 * tone[row * 8 + col] + 3 * sin(i / 21 + 0.4 * sin(j / 5)) * cos(j / 12);
        if (gap === 0) c -= 91;
        if (gap === 1) c -= 25;
        if (gap === 2) c += 13;
        warmth = 12 * tone[(row * 8 + col + 17) % 128] - 8;
      } else if (tile) {
        c = 203 + 32 * cos((TAU * i) / 32) - (j % 32 < 2 ? 51 : 0);
      } else {
        c += 3 * sin((TAU * i) / 64) * cos((TAU * j) / 128);
      }
      const value = Math.min(255, c + (random() - 0.5) * (kind === 'paving' ? 28 : 12));
      bytes[k] = Math.min(value + warmth, 255);
      bytes[k + 1] = value;
      bytes[k + 2] = Math.min(value - warmth, 255);
      bytes[k + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(bytes, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipMapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 8;
  texture.generateMipmaps = texture.needsUpdate = true;
  return texture;
}

export function finishes(random) {
  const grain = surfaceTexture('hammered', random),
    tiles = surfaceTexture('glaze', random);
  const stone = surfaceTexture('paving', random);
  const mat = (name, color, metalness, roughness, map = null, bumpScale = 0.02) =>
    new THREE.MeshStandardMaterial({ name, color, metalness, roughness, map, bumpMap: map, bumpScale });
  const gold = mat('金箔', 0xffc347, 0.75, 0.29, grain, 0.005);
  const bright = mat('金线', 0xffdc77, 0.72, 0.23);
  const shaded = mat('赤金', 0xc78021, 0.69, 0.37);
  const brass = mat('黄铜', 0xb58035, 0.57, 0.38, grain);
  const copper = mat('红铜', 0x904b32, 0.56, 0.45);
  const dark = mat('乌铜', 0x432820, 0.36, 0.47);
  const patina = mat('青铜', 0x4e5d55, 0.52, 0.51);
  const ink = mat('影壁', 0x201712, 0.12, 0.71);
  const red = mat('朱漆', 0x9e3529, 0.12, 0.42);
  const ivory = mat('汉白玉', 0xe4dece, 0.04, 0.72, grain);
  const base = mat('青石', 0x908b80, 0.02, 0.85, grain);
  const slate = mat('深灰麻石', 0x55565a, 0.04, 0.84, grain);
  const paving = mat('花岗石板', 0xaaa69d, 0, 0.79, stone, 0.025);
  const giltRoof = mat('鎏金铜瓦', 0xf5b543, 0.66, 0.32, tiles, 0.14);
  const silverRoof = mat('银灰瓦', 0xa3a7a6, 0.58, 0.43, tiles, 0.14);
  const bronzeRoof = mat('铜瓦', 0xa76841, 0.58, 0.46, tiles, 0.14);
  const plaques = new Map();
  function plaque(text) {
    if (typeof document === 'undefined') return ink;
    if (!plaques.has(text)) {
      const canvas = document.createElement('canvas');
      canvas.width = 224 * text.length + 64;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#24180f';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#deb064';
      ctx.lineWidth = 6;
      ctx.strokeRect(9, 9, canvas.width - 18, 238);
      ctx.font = 'bold 184px STKaiti,KaiTi,"Noto Serif SC",serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffdc79';
      Array.from(text).forEach((char, i) => ctx.fillText(char, 144 + i * 224, 140));
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      const m = mat(text, 0xffffff, 0.21, 0.56, map, 0.01);
      plaques.set(text, m);
    }
    return plaques.get(text);
  }
  return {
    gold,
    bright,
    shaded,
    brass,
    copper,
    dark,
    patina,
    ink,
    red,
    ivory,
    base,
    slate,
    paving,
    giltRoof,
    silverRoof,
    bronzeRoof,
    plaque,
  };
}
