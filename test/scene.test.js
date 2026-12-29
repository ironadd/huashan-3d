import { sideStep, waypoints } from '../src/itinerary.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { createHeight, seedRandom } from '../src/height.js';
import { buildLandmarks } from '../src/landmarks.js';
import { buildTerrain } from '../src/terrain.js';
import { navigation } from '../src/navigation.js';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url));
const isSummit = JSON.parse(read('package.json')).name === 'huashan-3d';
const dem = read('public/terrain.bin');
const data = dem.buffer.slice(dem.byteOffset, dem.byteOffset + dem.length);
const { height, raw } = createHeight(data);
const scene = new T.Scene(),
  season = { value: 0 };
const site = buildLandmarks({
  scene,
  height,
  random: seedRandom(isSummit ? 2087 : 2189),
  sunDir: new T.Vector3(0, 1, 0),
  skyColor: new T.Color(),
  season,
});
const nav = navigation({ ...site, height, isSummit });
test('Terrain dimensions, vertical datum and truncated file handling', () => {
  assert.equal(dem.length, 1537 * 1537 * 2);
  assert.throws(() => createHeight(data.slice(2)));
  assert.ok(Math.abs(raw(0, 0)) < 190);
  assert.ok(isSummit ? height(0, 0) < 0.01 : height(0, 0) < -1);
});

test('Each of the twelve stops has a distinct view and can be reached from all other stops', () => {
  assert.equal(new Set(site.views.map((v) => v.id)).size, 12);
  const p = new T.Vector3(),
    prev = p.clone();
  let maxStep = 0;
  for (const aspect of [16 / 9, 9 / 20]) {
    const points = site.views.map((v) => {
      const camera = new T.Vector3(...v.eye),
        aim = new T.Vector3(...v.target);
      assert.ok(camera.distanceTo(aim) > 2);
      if (aspect < 0.95 && !['ridge', 'palace', 'lotus', 'axe', 'top'].includes(v.id)) {
        camera
          .sub(aim)
          .multiplyScalar(Math.min(1.65, (0.95 / aspect) ** 0.73))
          .add(aim);
      }
      if (aspect > 1)
        assert.ok(camera.y + 0.03 >= nav.clearance(camera.x, camera.z), v.name + ' is obstructed');
      return nav.raise(camera);
    });
    for (const from of points)
      for (const to of points) {
        if (from === to) continue;
        const glide = nav.fly(from, to);
        assert.ok(glide(0, p).distanceTo(from) < 0.001);
        for (let k = 0; k <= 500; k++) {
          prev.copy(p);
          glide(k / 500, p);
          assert.ok(p.y >= nav.clearance(p.x, p.z));
          maxStep = Math.max(maxStep, p.distanceTo(prev) / Math.max(25, from.distanceTo(to)));
        }
        assert.ok(p.distanceTo(to) < 0.001);
      }
  }
  console.info('264 transitions, peak relative step', maxStep.toFixed(5));
  assert.ok(maxStep < 0.05);
});

test('Walking route clears the ground and all known obstacles at 5 cm intervals', () => {
  for (const { walk } of site.trails) {
    const nav = navigation({ ...site, walk, height, isSummit });
    let minimum = Infinity;
    assert.ok(nav.length > 45);
    for (let n = 0; n <= Math.ceil(nav.length * 20); n++) {
      const { x, y, z } = nav.footing(n / 20);
      minimum = Math.min(minimum, y + 1.68 - nav.clearance(x, z));
      assert.ok(y + 1.68 > height(x, z) + 0.68, 'eye below ground');
    }
    console.info('Walk', nav.length.toFixed(2), 'm. Margin', minimum.toFixed(3), 'm');
    assert.ok(minimum >= -0.001);
  }
});

test('All mesh attributes and triangle indices are valid', () => {
  const stats = buildTerrain({
    scene,
    height,
    raw,
    isSummit,
    stone: new T.Texture(),
    season,
    shade: new T.Texture(),
    lightMask: { value: new T.Vector3(1, 0, 0) },
  });
  assert.ok(stats.triangles >= 500000);
  let total = 0;
  scene.traverse((obj) => {
    if (!obj.isMesh) return;
    const { attributes, index } = obj.geometry;
    for (const item of Object.values(attributes)) {
      if (!item.array.every(Number.isFinite)) assert.fail(obj.name + ' has non-finite geometry');
    }
    if (index) {
      const len = attributes.position.count;
      if (!index.array.every((k) => k < len)) assert.fail(obj.name + ' index out of bounds');
    }
    const n = index?.count ?? attributes.position.count;
    assert.equal(n % 3, 0);
    total += (n / 3) * (obj.isInstancedMesh ? obj.count : 1);
  });
  console.info('Terrain and landmarks', total, 'triangles');
  assert.ok(total > stats.triangles);
});

// A separate surface test catches low branches and overhangs outside the
// conservative boxes used to steer the orbit camera. Include both edges of the lateral movement envelope.
test('Head and torso clearance against the landmark triangles along each trail', () => {
  scene.updateMatrixWorld(true);
  const cells = new Map(),
    target = new T.Vector3();
  const key = (i, j) => i * 32768 + j;
  const eps = 0.226;

  for (const { walk } of site.trails || [site]) {
    const n = navigation({ ...site, walk, height });
    for (let k = 0; k <= Math.ceil(n.length * 5); k++)
      for (const offset of [-0.75, -0.36, 0, 0.36, 0.75])
        for (const y of [0.61, 1, 1.38, 1.71]) {
          const p = sideStep(n, k / 5, offset, n.footing(k / 5));
          assert.ok(p.y + 0.42 > height(p.x, p.z), 'path obstructed by terrain ' + p.toArray());
          p.y += y;
          const code = key(Math.floor(p.x / 2), Math.floor(p.z / 2));
          if (!cells.has(code)) cells.set(code, []);
          cells.get(code).push(p);
        }
  }
  const hits = new Set(),
    tri = new T.Triangle(),
    mat = new T.Matrix4(),
    v = new T.Matrix4();

  scene.traverse((o) => {
    if (!o.isMesh || o.userData.terrain || o.geometry.isInstancedBufferGeometry) return;
    const pos = o.geometry.attributes.position,
      idx = o.geometry.index;
    const count = idx ? idx.count : pos.count;
    const at = (k) => (idx ? idx.getX(k) : k);
    for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
      mat.copy(o.matrixWorld);
      if (o.isInstancedMesh) {
        o.getMatrixAt(i, v);
        mat.multiply(v);
      }
      for (let t = 0; t < count; t += 3) {
        const { a, b, c } = tri;
        a.fromBufferAttribute(pos, at(t)).applyMatrix4(mat);
        b.fromBufferAttribute(pos, at(t + 1)).applyMatrix4(mat);
        c.fromBufferAttribute(pos, at(t + 2)).applyMatrix4(mat);
        const x0 = Math.floor((Math.min(a.x, b.x, c.x) - eps) / 2),
          x1 = Math.floor((Math.max(a.x, b.x, c.x) + eps) / 2);
        const z0 = Math.floor((Math.min(a.z, b.z, c.z) - eps) / 2),
          z1 = Math.floor((Math.max(a.z, b.z, c.z) + eps) / 2);
        const y0 = Math.min(a.y, b.y, c.y) - eps,
          y1 = Math.max(a.y, b.y, c.y) + eps;
        for (let x = x0; x <= x1; x++)
          for (let z = z0; z <= z1; z++) {
            const points = cells.get(key(x, z));
            if (!points) continue;
            for (const p of points) {
              if (p.y < y0 || p.y > y1) continue;
              const d = tri.closestPointToPoint(p, target).distanceTo(p);

              if (d < eps && hits.size < 12)
                hits.add((o.name || o.parent.name) + ' ' + p.toArray().map(Math.round).join(','));
            }
          }
      }
    }
  });
  assert.equal(hits.size, 0, 'Mesh near walking corridor ' + [...hits].join(' / '));
});

test('Every stage projects to a distinct, reachable station', () => {
  for (const trail of site.trails) {
    const list = waypoints(trail);
    assert.equal(list.length, trail.stops.length);
    assert.ok(list.every((s, i) => !i || s.t > list[i - 1].t));
  }
});
