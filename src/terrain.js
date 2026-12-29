import * as T from 'three';
import { smooth, clamp, noise, extent } from './height.js';

// Every tile is sampled in metres. Match the boundary of the coarser
// neighbour to remove cracks, retaining fine geometry only near the routes.
const tile = 384;
function level(i, j, hua) {
  const x = (i + 0.5) * tile,
    z = (j + 0.5) * tile,
    d = Math.max(Math.abs(x), Math.abs(z));
  if (hua) {
    if (d < tile || (x > 0 && x < 384 && z > 384 && z < 1152)) return 1;
    if (d < 1100) return 8;
  } else {
    if (x > -768 && x < 0 && z < -1920 && z > -3840) return 2;
    if (x >= 384 && x < 1152 && z < -1920 && z > -2304) return 2;
    if (d < 3100) return 16;
  }
  return d < 3800 ? 16 : d < 6500 ? 32 : d < 11000 ? 64 : 128;
}

// Ground decorations on the same two triangles used for rendering.
export function levelAt(x, z, height, hua) {
  const s = level(Math.floor(x / tile), Math.floor(z / tile), hua);
  const X = Math.floor(x / s) * s,
    Z = Math.floor(z / s) * s;
  const u = (x - X) / s,
    v = (z - Z) / s;
  if (u + v <= 1) return height(X, Z) * (1 - u - v) + height(X + s, Z) * u + height(X, Z + s) * v;
  return height(X + s, Z + s) * (u + v - 1) + height(X + s, Z) * (1 - v) + height(X, Z + s) * (1 - u);
}

function rockMaterial(stone, hua, season, shade, lightMask) {
  stone.wrapS = stone.wrapT = T.RepeatWrapping;
  stone.anisotropy = 4;
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uStone = { value: stone };
    shader.uniforms.uWinter = season;
    shader.uniforms.uHorizon = { value: shade };
    shader.uniforms.uMask = lightMask;
    shader.vertexShader =
      'varying vec3 terrainPoint; varying vec3 terrainNormal;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nterrainPoint=position;terrainNormal=normal;',
      );
    shader.fragmentShader =
      `
      varying vec3 terrainPoint;
      varying vec3 terrainNormal;
      uniform sampler2D uStone;
      uniform float uWinter;
      uniform sampler2D uHorizon;
      uniform vec3 uMask;
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec3 p=terrainPoint;
      vec3 n=normalize(terrainNormal);
      vec2 ground=p.xz;
      vec2 wall=vec2(.79*p.x+.51*p.z, p.y*1.63 +p.x*.07+sin(p.z*.05)*2.);
      float steep=1.-smoothstep(.42,.88,n.y);
      vec3 field=texture2D(uStone,ground/1470.).rgb;
      vec3 soil=texture2D(uStone,ground/91.).rgb;
      vec3 bluff=texture2D(uStone,wall/142.).rgb;
      vec3 detail=texture2D(uStone,(ground+vec2(.5,1.)*p.y)/11.).rgb;
      vec3 grit=texture2D(uStone,ground/2.7).rgb;
      float value=mix(soil.g,bluff.g,steep);
      float abrasion=field.r*.62+soil.r*.38;
      float bare=smoothstep(.32,.78,steep+(.5-abrasion)*1.4+(.5-value)*.44);
      vec3 bedrock=mix(vec3(.029,.027,.026),vec3(.27,.242,.203),smoothstep(.23,.95,value*.89+.22*bluff.r));
      vec3 needles=mix(vec3(.016,.043,.025),vec3(.11,.16,.062),smoothstep(.16,.83,abrasion));
      vec3 grass=mix(vec3(.036,.060,.017),vec3(.21,.20,.070),smoothstep(.18,.79,abrasion));
      vec3 base;
      ${
        hua
          ? `
        float d=max(0., p.z-72.);
        float spine=(.53*d+7.*sin(d/23.)+7.*sin(d/51.))*smoothstep(0.,55.,d);
        float cap=(1.-smoothstep(21.,119.,abs(p.x-spine)))*smoothstep(-325.,-71.,p.y)*(1.-smoothstep(325.,395.,p.z));
        bedrock=mix(vec3(.109,.103,.085),vec3(.45,.411,.378),smoothstep(.22,.88,value*.65+.17*bluff.r+.18*field.g));
        if (p.z>346.) {
          float u = p.z-346.;
          float sideRoad=136. + 18.*sin(u/36.)+8.*(1.-cos(u/16.))-.16*u+7.*sin(u/19.);
          float platform=smoothstep(750.,790.,p.z)*(1.-smoothstep(850.,890.,p.z));
          spine=mix(sideRoad,85.,platform);
          cap=max(cap,(1.-smoothstep(2.,7.,abs(p.x-spine)))*(1.-smoothstep(867.,890.,p.z)));
        }
        vec2 joints=vec2(.69*p.z+.31*p.x+.21*p.y,p.y);
         vec3 cracks=texture2D(uStone,joints*vec2(.024,.0036)).rgb;
         float vein=p.z+.19*(p.x-spine)+3.*(soil.r-.5);
         float groove=1.-smoothstep(.0,.23,abs(sin(vein*.173+field.g)));
         vec3 streaks=texture2D(uStone,vec2(vein/81.,p.y/599.)).rgb;
         float stains=smoothstep(.49,.77,streaks.r+.12*groove)*steep;
         bedrock*=mix(.53,1.24,cracks.g)*(1.-.39*groove*steep)*(1.-.57*stains);
         bedrock=mix(bedrock,needles,steep*.53*smoothstep(.60,.81,soil.r+.17*stains));
         float streak=1.-smoothstep(.0,.08,abs(streaks.r-.48+.13*(grit.r-.5)));
         bedrock*=1.-.52*steep*streak;
         base=mix(needles,bedrock,max(bare,cap));
        base=mix(base,grass,.26*soil.r*(1.-steep));
      `
          : `
        float treeline=smoothstep(-550.,-280.,p.y+130.*(field.r-.5));
        float volcanic=smoothstep(22.,400.,p.y+(field.r-.5)*355.+(soil.g-.32)*138.);
        bare=max(bare,volcanic*.94);
        base=mix(mix(needles,grass,treeline),bedrock,bare);
        base=mix(base,bedrock*.64,1.-smoothstep(1.,22.,p.y));
      `
      }
      base*=clamp(.21+value*.77+detail.g*.47+grit.b*.22+field.g*.20,.24,1.45);
      float snow=smoothstep(.39,.66,n.y*.92+field.r*.4+soil.g*.18+grit.r*.12-(1.-uWinter)*1.32);
      base=mix(base,vec3(.85,.90,.94)*(.77+detail.r*.37+field.r*.1),snow);
      // Cast distant ridgeline shadows beyond the local shadow camera.
      vec2 mapUV=ground/36864.*(768./769.)+.5;
      float sunlit=dot(texture2D(uHorizon,mapUV).rgb,uMask);
      diffuseColor.rgb*=base*mix(vec3(.51,.59,.70),vec3(1.),sunlit);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      vec3 bump=mat3(viewMatrix)*vec3(detail.r-.5,grit.g-.5,value-.54);
      normal=normalize(normal+bump*(.36+steep*.45)*(1.-snow*.74));
    `,
        );
  };
  return mat;
}
export function buildTerrain({ scene, height, raw, isSummit, stone, season, shade, lightMask }) {
  const groups = new Map(),
    mat = rockMaterial(stone, isSummit, season, shade, lightMask);
  mat.name = '山体 · 岩层与植被';
  const counts = { triangles: 0, tiles: 0 };
  for (let j = -extent / tile; j < extent / tile; j++)
    for (let i = -extent / tile; i < extent / tile; i++) {
      const step = level(i, j, isSummit);
      const groupSize = step < 6 ? 2 : step < 32 ? 4 : 12;
      const key = [groupSize, Math.floor(i / groupSize), Math.floor(j / groupSize)].join('/');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ i, j, step });
    }
  for (const [key, list] of groups) {
    let n = 0,
      t = 0;
    for (const { step } of list) {
      n += (tile / step + 1) ** 2;
      t += 6 * (tile / step) ** 2;
    }
    const pos = new Float32Array(3 * n),
      colors = new Uint8Array(3 * n);
    const index = n < 65536 ? new Uint16Array(t) : new Uint32Array(t);
    let at = 0,
      idx = 0,
      finest = 128;
    for (const { i, j, step } of list) {
      const start = at,
        m = tile / step,
        stride = m + 1;
      const west = level(i - 1, j, isSummit),
        east = level(i + 1, j, isSummit),
        north = level(i, j - 1, isSummit),
        south = level(i, j + 1, isSummit);
      finest = Math.min(step, finest);
      for (let b = 0; b <= m; b++)
        for (let a = 0; a <= m; a++) {
          const x = i * tile + a * step,
            z = j * tile + b * step;
          const dx = a === 0 ? west : a === m ? east : 0,
            dz = b === 0 ? north : b === m ? south : 0;
          let h;
          if (dx > step && z % dx !== 0) {
            const zz = Math.floor(z / dx) * dx,
              u = (z - zz) / dx;
            h = height(x, zz) * (1 - u) + height(x, zz + dx) * u;
          } else if (dz > step && x % dz !== 0) {
            const xx = Math.floor(x / dz) * dz,
              u = (x - xx) / dz;
            h = height(xx, z) * (1 - u) + height(xx + dz, z) * u;
          } else h = height(x, z);
          const offset = at * 3;
          pos[offset] = x;
          pos[offset + 1] = h;
          pos[offset + 2] = z;
          // Concave ground retains less skylight. Large-scale ambient shade is
          // independent of the small moving shadows near the visitor.
          let ao = 1;
          if (step <= 32) {
            const avg = (raw(x - 77, z) + raw(x + 77, z) + raw(x, z - 77) + raw(x, z + 77)) * 0.25;
            ao = clamp(1 - (avg - h) / 100, 0.46, 1);
          }
          const lum = clamp(ao * (0.93 + noise(x / 116, z / 116) * 0.105));
          colors[offset] = colors[offset + 1] = colors[offset + 2] = lum * 255;
          if (a < m && b < m) {
            index[idx++] = at;
            index[idx++] = at + stride;
            index[idx++] = at + 1;
            index[idx++] = at + 1;
            index[idx++] = at + stride;
            index[idx++] = at + stride + 1;
          }
          at++;
        }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('color', new T.BufferAttribute(colors, 3, true));
    g.setIndex(new T.BufferAttribute(index, 1));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const mesh = new T.Mesh(g, mat);
    mesh.name = '地形 ' + key;
    mesh.castShadow = finest <= 12;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.userData.terrain = true;
    mesh.userData.spacing = finest;
    scene.add(mesh);
    counts.tiles++;
    counts.triangles += idx / 3;
  }
  return counts;
}
