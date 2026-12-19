// Builds a greenhouse with its yard: you start outside, cross the road, and walk in between flowers and tall tomato plants.
// Returns the same kind of object as js/world.js, so js/game.js does not need to know where you walk.
import * as THREE from 'three';
import { Builder, std, rng, floorDecal } from './kit.js';
import * as T from './textures.js';
import * as G from './garden.js';
import { palletGeo, heapGeo, person, shadowBlob, cart as makeCart } from './actors.js';
import { clothes } from './entrance.js';

export function buildGreenhouse(scene, site) {
  const { size, facade: F, sorter: S, washer: A, rail, eave: E } = site, W = size.x, r = rng(77);
  const top = new THREE.Group(), group = new THREE.Group(), solid = new Builder(), roof = new Builder(), flat = new Builder(), glassB = new Builder(), roofGlass = new Builder(); scene.add(group, top);
  const tiled = (map, size, o = {}) => { const m = std('#ffffff', { map, roughness: 0.85, ...o }); m.userData.worldUV = size; return m; };
  const basicMap = map => new THREE.MeshBasicMaterial({ map }), clear = map => new THREE.MeshBasicMaterial({ map, transparent: true }), halo = (rgb, opacity) => new THREE.MeshBasicMaterial({ map: T.glow(rgb), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const M = {
    grass: tiled(G.grass(), 5, { roughness: 1 }), brick: tiled(G.bricks(), 1.9), boards: tiled(G.boards(), 1.6), path: tiled(T.concrete(), 4, { color: '#e2d3b4' }), road: tiled(T.concrete(), 5, { color: '#777b80' }), cloth: std('#8d7556', { roughness: 1 }), gravel: std('#b5a88c', { roughness: 1 }),
    frame: std('#eef3f3', { roughness: 0.45, metalness: 0.15 }), plinth: std('#a9aca6', { roughness: 0.9 }), yellow: std('#f6c500', { roughness: 0.5 }), black: std('#17191c', { roughness: 0.7 }), white: std('#f2f4f2', { roughness: 0.5 }), steel: std('#aab2b7', { roughness: 0.32, metalness: 0.75 }), inox: std('#c9d0cf', { roughness: 0.35, metalness: 0.5 }),
    dark: std('#2a2f34', { roughness: 0.6 }), green: std('#2c8a4b', { roughness: 0.5 }), red: std('#d01f27', { roughness: 0.4 }), wood: std('#ffffff', { map: T.wood() }), paintW: std('#eceff0', { roughness: 0.6 }), rubber: std('#1c2226', { roughness: 0.9 }), soil: std('#4a3324', { roughness: 1 }), tiles: std('#8f3f2c', { roughness: 0.8 }),
    tomato: std('#d93a26', { roughness: 0.4 }), pepper: std('#f2b01e', { roughness: 0.4 }), cucumber: std('#4f9a3b', { roughness: 0.5 }), inside: std('#27402b'), crate: std('#2f7d46', { roughness: 0.55 }), hose: std('#ffd400', { roughness: 0.45 }),
    glass: std('#d8eef2', { roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6 }),
  };
  const plane = (w, h, mat, x, y, z, ry = 0, parent = group) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m; };
  const solids = [], block = (kind, w, h, d, x, y, z, ry = 0) => solids.push({ kind, w, h, d, x, y, z, ry }), aabbs = [];   // solids: for tools/clip.mjs; aabbs: what you cannot look through
  const ground = (mat, x0, z0, x1, z1, y = 0) => solid.box(mat, x1 - x0, 0.1, z1 - z0, (x0 + x1) / 2, y - 0.05, (z0 + z1) / 2);

  /* ---- sky and land ---- */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(105, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), new THREE.MeshBasicMaterial({ map: G.skyPicture(), side: THREE.BackSide, fog: false, depthWrite: false })); sky.position.set(W / 2, -2, 15); sky.renderOrder = -1; top.add(sky);
  const land = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), M.grass.clone()); land.material.map = G.grass(); land.material.map.repeat.set(48, 48); land.rotation.x = -Math.PI / 2; land.position.set(W / 2, -0.03, 15); land.receiveShadow = true; group.add(land);
  ground(M.cloth, 0, 0, W, F); ground(M.brick, -0.6, F, W + 1, 25.2, -0.002); ground(M.road, -70, 20, W + 70, 23.6, 0.004); ground(M.gravel, -60, 2.5, 0, 5.9, -0.006); ground(M.gravel, W, 2.5, W + 40, 5.9, -0.006);
  ground(M.path, 0.6, 23.6, 2.6, 33, 0.006); ground(M.path, 0.5, 17.4, 35.6, F - 0.1, 0.004); ground(M.path, 11.6, 0.6, 13.6, 17.5, 0.004); ground(M.path, 0, 2.4, W, 6.0, 0.005); ground(M.path, 11.6, 0.6, 28, 2.5, 0.003); ground(M.path, 26, 6, 28, 17.5, 0.004);
  const tree = []; for (let i = 0; i < 84; i++) { const a = i / 84 * Math.PI * 2, d = 50 + r() * 16, x = W / 2 + Math.cos(a) * d * 1.15, z = 15 + Math.sin(a) * d; if (Math.abs(z - 21.8) < 4 || Math.abs(z - 4.2) < 3.5) continue; tree.push({ x, z, s: 1.9 + r() * 1.6 }); }
  for (let x = -7; x < W + 10; x += 2.1) tree.push({ x: x + r(), z: 37 + r(), s: 0.95 + r() * 0.25, bush: true }); tree.push({ x: 8.6, z: 30.4, s: 1.15 }, { x: 15.5, z: 31.6, s: 1.35 }, { x: 25.2, z: 30.8, s: 1.2 }, { x: -6, z: 14, s: 1.5 }, { x: -9, z: 9.5, s: 1.7 }, { x: -5.5, z: -3, s: 1.4 }, { x: 6, z: -7, s: 1.6 }, { x: 15, z: -9, s: 1.9 }, { x: 24, z: -7.5, s: 1.6 }, { x: 33, z: -8, s: 1.8 }, { x: 46, z: 10, s: 1.6 }, { x: 45, z: 28, s: 1.5 });
  group.add(G.trees(tree, r)); const mill = G.windmill(); mill.position.set(-25, 0, -9); mill.rotation.y = 0.9; mill.traverse(m => { m.castShadow = false; }); group.add(mill);
  for (const [x, z, w] of [[-34, 46, 26], [52, -32, 34], [4, -40, 30]]) { solid.box(M.frame, w, 3.2, 12, x, 1.6, z); for (let i = 0; i < w / 4; i++) solid.add(new THREE.CylinderGeometry(2.3, 2.3, 12, 3), M.frame, x - w / 2 + 2 + i * 4, 3.6, z, Math.PI / 2, Math.PI / 2 * 0, 0); }

  /* ---- shed at the start, with the clothes on its wall ---- */
  { const z0 = 25.8, z1 = 32.6, m = (z0 + z1) / 2; solid.box(M.boards, 4, 2.7, z1 - z0, -2.02, 1.35, m); for (const z of [z0, z1]) solid.box(M.white, 0.12, 2.7, 0.12, 0.0, 1.35, z); solid.box(M.white, 0.05, 0.14, z1 - z0, 0.02, 2.62, m); for (const s of [-1, 1]) solid.box(M.tiles, 2.75, 0.1, z1 - z0 + 0.7, -2.02 + s * 1.14, 3.28, m, 0, 0, -s * 0.5); for (const z of [z0 + 0.02, z1 - 0.02]) { const g = new THREE.CylinderGeometry(1.4, 1.4, 0.1, 3); solid.box(M.boards, 2.2, 0.6, 0.1, -2.02, 2.95, z); solid.box(M.boards, 1.1, 0.55, 0.1, -2.02, 3.45, z); g.dispose(); } }

  /* ---- the greenhouse: steel, glass walls and a roof of many ridges ---- */
  const gut = [0, 3.4, 7, 11.1, 14.1, 18, 22, 25.5, 28.4, 32, 35.5, W], R = 0.72, broken = site.hazards.glass, inCell = (x, z) => x > 12.6 && x < 14.1 && z > 6.2 && z < 7.6;
  const pane = (x0, y0, x1, y1, z0, z1) => { const g = new THREE.PlaneGeometry(1, 1), p = g.attributes.position, v = [[x0, y0, z0], [x1, y1, z0], [x0, y0, z1], [x1, y1, z1]]; v.forEach((q, i) => p.setXYZ(i, ...q)); g.computeVertexNormals(); roofGlass.add(g, M.glass); };
  for (let i = 0; i < gut.length; i++) {
    const x = gut[i]; roof.box(M.frame, 0.16, 0.14, F, x, E, F / 2); for (const z of [0.05, 6.3, 12.95, 17.15, F - 0.05]) solid.box(M.frame, 0.09, E, 0.09, x, E / 2, z);
    if (i === gut.length - 1) break; const b = gut[i + 1], mid = (x + b) / 2, half = (b - x) / 2, len = Math.hypot(half, R), a = Math.atan2(R, half); roof.box(M.frame, 0.07, 0.08, F, mid, E + R, F / 2);
    for (const [s, x0] of [[1, x], [-1, b]]) { if (broken && inCell(x0 - 0.1, 7)) { pane(x0, E, mid, E + R, 0, 6.2); pane(x0, E, mid, E + R, 7.6, F); } else pane(x0, E, mid, E + R, 0, F); for (let z = 0; z <= F + 0.01; z += 1.4) roof.box(M.frame, len, 0.04, 0.035, x0 + s * half / 2, E + R / 2, Math.min(z, F), 0, 0, s * a); }
    for (const z of [0.02, F - 0.02]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x, E, z, b, E, z, mid, E + R, z], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); roofGlass.add(g, M.glass); solid.box(M.frame, b - x, 0.1, 0.07, mid, E, z); for (const s of [-1, 1]) roof.box(M.frame, len, 0.06, 0.06, mid + s * half / 2, E + R / 2, z, 0, 0, -s * a); }
    for (const z of [6.3, 12.95]) roof.box(M.frame, b - x, 0.05, 0.05, mid, E - 0.22, z);
  }
  const wallZ = (z, x0, x1) => { solid.box(M.plinth, x1 - x0, 0.45, 0.14, (x0 + x1) / 2, 0.225, z); glassB.box(M.glass, x1 - x0, E - 0.45, 0.02, (x0 + x1) / 2, (E + 0.45) / 2, z); for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 1.3))) solid.box(M.frame, 0.05, E - 0.4, 0.06, x, (E + 0.4) / 2, z); for (const y of [0.47, 2.1]) solid.box(M.frame, x1 - x0, 0.05, 0.07, (x0 + x1) / 2, y, z); };
  const wallX = (x, z0, z1) => { solid.box(M.plinth, 0.14, 0.45, z1 - z0, x, 0.225, (z0 + z1) / 2); glassB.box(M.glass, 0.02, E - 0.45, z1 - z0, x, (E + 0.45) / 2, (z0 + z1) / 2); for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / Math.max(1, Math.round((z1 - z0) / 1.3))) solid.box(M.frame, 0.06, E - 0.4, 0.05, x, (E + 0.4) / 2, z); for (const y of [0.47, 2.1]) solid.box(M.frame, 0.07, 0.05, z1 - z0, x, y, (z0 + z1) / 2); };
  wallZ(0, 0, W); wallZ(F, 2.75, W); wallZ(F, 0, 0.45); for (const x of [0, W]) { wallX(x, 0, 2.5); wallX(x, 5.9, F); glassB.box(M.glass, 0.02, E - 2.9, 3.4, x, (E + 2.9) / 2, 4.2); solid.box(M.green, 0.14, 0.14, 3.6, x, 2.85, 4.2); for (const z of [2.45, 5.95]) solid.box(M.green, 0.14, 2.9, 0.14, x, 1.45, z); }
  glassB.box(M.glass, 2.3, E - 2.6, 0.02, 1.6, (E + 2.6) / 2, F); solid.box(M.green, 2.5, 0.14, 0.14, 1.6, 2.55, F); for (const x of [0.4, 2.8]) solid.box(M.green, 0.14, 2.6, 0.14, x, 1.3, F); solid.box(M.frame, 5.2, 0.08, 0.08, 2.9, 2.66, F + 0.12);   // open sliding door
  for (const x of [3.0, 4.1, 5.1]) solid.box(M.green, 0.07, 2.4, 0.05, x, 1.3, F + 0.12); for (const y of [0.15, 1.2, 2.48]) solid.box(M.green, 2.1, 0.07, 0.05, 4.05, y, F + 0.12); glassB.box(M.glass, 2.0, 2.3, 0.02, 4.05, 1.3, F + 0.12);

  /* ---- the broken pane: pieces on the path, and one big piece that still hangs ---- */
  const hz = {}; {
    const ice = std('#9fe3ea', { roughness: 0.05, transparent: true, opacity: 0.72, emissive: '#2c8f99', emissiveIntensity: 0.25, side: THREE.DoubleSide, envMapIntensity: 2.4 }), rim = new THREE.LineBasicMaterial({ color: '#06484e' }), shard = (pts, mat = ice) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), g = new THREE.ShapeGeometry(s), m = new THREE.Mesh(g, mat); m.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(p[0], p[1], 0.002))), rim)); return m; };
    const { x, z } = broken, big = shard([[-0.42, 0], [0.4, 0.06], [0.3, -0.42], [0.06, -1.25], [-0.2, -0.6]]); big.position.set(x, E + 0.42, z - 0.1); big.rotation.set(0.12, 0.25, 0.1); group.add(big); hz.bigShard = big; const two = shard([[-0.2, 0], [0.22, 0], [0.02, -0.55]]); two.position.set(x + 0.62, E + 0.16, z + 0.35); two.rotation.set(-0.1, -0.5, 0.06); group.add(two);
    for (const [dx, dz, s, a] of [[-0.1, 0.1, 0.34, 0.4], [0.34, -0.32, 0.26, 2], [0.1, -0.62, 0.2, 4], [0.5, 0.36, 0.3, 5.2], [0.22, 0.62, 0.16, 1], [-0.22, -0.28, 0.14, 3]]) { const p = shard([[-s, -s * 0.4], [s * 0.7, -s * 0.6], [s * 0.9, s * 0.3], [-s * 0.1, s * 0.8]]); p.rotation.set(-Math.PI / 2, 0, a); p.position.set(x + 0.28 + dx, 0.022 + r() * 0.01, z + dz); group.add(p); }
    for (const [px, py, pz, q] of [[12.62, E + R - 0.02, 6.35, 0.3], [13.95, E + 0.1, 7.4, 0.35]]) { const p = shard([[0, 0], [q * 2, 0], [q * 0.5, q * 1.4]]); p.rotation.set(-Math.PI / 2, 0.44, pz > 7 ? Math.PI : 0, 'YXZ'); p.position.set(px, py, pz); top.add(p); }
  }

  /* ---- crates with vegetables: built once, then repeated ---- */
  const o = new THREE.Object3D(), col = new THREE.Color(), crates = [], veg = [M.tomato, M.pepper, M.cucumber];
  const crateGeo = (b, mat) => {   // 46 x 30 x 37 cm, open at the top
    b.box(mat, 0.45, 0.03, 0.36, 0, -0.135, 0);
    for (const s of [-1, 1]) {
      b.box(mat, 0.46, 0.2, 0.018, 0, -0.05, s * 0.176); b.box(mat, 0.018, 0.17, 0.35, s * 0.221, -0.065, 0); b.box(mat, 0.47, 0.035, 0.034, 0, 0.133, s * 0.172); b.box(mat, 0.034, 0.035, 0.36, s * 0.217, 0.133, 0);
      for (const t of [-1, 1]) { b.box(mat, 0.03, 0.28, 0.03, s * 0.215, 0, t * 0.17); b.box(mat, 0.1, 0.08, 0.02, s * 0.16, 0.09, t * 0.176); b.box(mat, 0.02, 0.075, 0.1, s * 0.221, 0.085, t * 0.12); }
    }
  };
  const load = (b, kind, along = true, seed = 17, far = false) => {   // what is in the crate; far = fewer corners, for the many crates you do not pick up
    if (kind < 2) { heapGeo(b, veg[kind], 0, 0.05, 0, along ? 0.42 : 0.33, along ? 0.33 : 0.42, kind ? 20 : 26, kind ? 0.12 : 0.1, seed, far ? 6 : 8); return; }
    const q = rng(seed); for (let y = 0; y < 2; y++) for (let i = 0; i < 6; i++) { const a = -0.14 + i * 0.056 + (q() - 0.5) * 0.01; const P = [along ? 0 : a, 0.075 + y * 0.045, along ? a : 0, along ? 0 : Math.PI / 2, 0, along ? Math.PI / 2 : 0]; if (far) b.add(new THREE.CapsuleGeometry(0.027, 0.3, 2, 6), M.cucumber, ...P); else b.caps(M.cucumber, 0.027, 0.3, ...P); }
  };
  const addCrate = (x, y, z, ry = 0, kind = 0) => { crates.push({ x, y, z, ry, kind }); block('crate', 0.46, 0.3, 0.37, x, y, z, ry); };
  const repeat = (list, make, tint = 0, shade = true) => {
    if (!list.length) return; const b = new Builder(); make(b);
    for (const part of b.build().children) {
      const im = new THREE.InstancedMesh(part.geometry, part.material, list.length);
      list.forEach((c, i) => { o.position.set(c.x, c.y, c.z); o.rotation.set(0, c.ry || 0, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (tint) { col.setScalar(1 - tint * ((i * 37 % 11) / 11)); im.setColorAt(i, col); } });
      im.castShadow = shade; im.receiveShadow = true; group.add(im);
    }
  };

  /* ---- things to pick up ---- */
  const picks = {}, gold = new THREE.LineBasicMaterial({ color: '#ffffff' });
  const target = (along, x, y, z, kind, ry = 0, kg = 0) => {   // along = the long side points along x (you stand east or west of it)
    const w = along ? 0.46 : 0.37, d = along ? 0.37 : 0.46, b = new Builder(), mat = std('#57b85f', { roughness: 0.5, emissive: site.accent, emissiveIntensity: 0 }); crateGeo(b, mat); b.box(mat, 0.42, 0.16, 0.33, 0, -0.04, 0);
    const geo = b.build().children[0].geometry; if (!along) geo.rotateY(Math.PI / 2); geo.parameters = { width: w, height: 0.3, depth: d };
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; const f = new Builder(); load(f, kind, along, 3 + Math.round(x * 7)); m.add(f.build({ cast: false }));
    if (kg) {
      const lm = new THREE.MeshStandardMaterial({ map: T.kiloLabel(kg, kg > site.lift.alone), roughness: 0.6 });
      for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.12), lm), q = p.clone(); p.position.set(0, -0.05, s * (d / 2 + 0.006)); p.rotation.y = s > 0 ? 0 : Math.PI; q.position.set(s * (w / 2 + 0.006), -0.05, 0); q.rotation.y = s * Math.PI / 2; m.add(p, q); }
    }
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, 0.3, d)), gold); e.scale.setScalar(1.03); e.visible = false; m.add(e); m.userData.edge = e; group.add(m); return m;
  };
  // bags of plant food: BAG = width (x), height, length (z); softer towards the edges, flat on top where the print is
  const BAG = [0.38, 0.15, 0.56], bagShape = () => { const [w, h, d] = BAG, g = new THREE.BoxGeometry(w, h, d, 10, 4, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = Math.abs(p.getX(i)) / (w / 2), v = Math.abs(p.getZ(i)) / (d / 2), k = 1 - 0.5 * Math.max(0, (u - 0.72) / 0.28) ** 2 - 0.62 * Math.max(0, (v - 0.8) / 0.2) ** 2, y = p.getY(i); p.setY(i, y * Math.max(0.12, k)); p.setX(i, p.getX(i) * (1 - 0.1 * Math.max(0, (v - 0.8) / 0.2) - 0.05 * (Math.abs(y) / (h / 2)) ** 2)); } g.computeVertexNormals(); return g; };
  const bagPrint = kg => new THREE.MeshStandardMaterial({ map: T.feedBag(kg), roughness: 0.55 }), bagTop = () => new THREE.PlaneGeometry(BAG[0] * 0.68, BAG[2] * 0.76).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2 * 0).translate(0, BAG[1] / 2 + 0.002, 0);
  const bagTarget = (x, y, z, kg, yaw) => {
    const [w, h, d] = BAG, mat = std('#f1f1ea', { roughness: 0.55, emissive: site.accent, emissiveIntensity: 0 }), m = new THREE.Mesh(bagShape(), mat), p = new THREE.Mesh(bagTop(), bagPrint(kg)); p.rotation.y = yaw; m.add(p); m.position.set(x, y, z); m.castShadow = true; m.userData.bag = true;
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), gold); e.scale.setScalar(1.04); e.visible = false; m.add(e); m.userData.edge = e; group.add(m); return m;
  };
  const label = (text, w, h, x, y, z, ry) => plane(w, h, basicMap(T.sign(text, { bg: '#1d5a38', fg: '#fff', w: 320, h: 128, size: 96 })), x, y, z, ry);
  const pallet = (x, z, w, d) => { palletGeo(solid, M.wood, x, 0, z, w, d); block('pallet', w, 0.145, d, x, 0.0725, z); };
  for (const p of site.picks) {
    const kind = p.kind || 0;
    if (p.bags) {   // a pallet with bags; the top one at your side is for you
      const { x, z, out: [ox] } = p.bags, h = BAG[1] - 0.012, n = 5; pallet(x, z, 1.0, 0.8); const list = []; for (let y = 0; y <= n; y++) for (const u of [0.285, -0.14]) if (y < n || u < 0) list.push({ x: x + ox * u, y: 0.145 + h * (y + 0.5) + 0.006, z: z + ((y * 7 + (u > 0 ? 3 : 0)) % 5 - 2) * 0.008, ry: 0 });
      const bm = std('#f1f1ea', { roughness: 0.55 }), pm = bagPrint(p.kg); for (const [geo, mat] of [[bagShape(), bm], [bagTop(), pm]]) { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((c, i) => { o.position.set(c.x, c.y, c.z); o.rotation.set(0, 0, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; group.add(im); } for (const c of list) block('bag', BAG[0], BAG[1] - 0.02, BAG[2], c.x, c.y, c.z);
      picks[p.id] = { ...p, out: { x: ox, z: 0 }, look: new THREE.Vector3(x + ox * 0.25, 0.9, z), boxes: [bagTarget(x + ox * 0.285, 0.145 + h * (n + 0.5) + 0.008, z, p.kg, 0)] };
      const px = x - 0.1 * ox, pz = z - 0.62; solid.cyl(M.green, 0.025, 0.025, 1.9, px, 0.95, pz); solid.cyl(M.dark, 0.16, 0.18, 0.04, px, 0.02, pz); label(p.label, 0.56, 0.22, px + ox * 0.035, 1.86, pz, ox * Math.PI / 2);
    } else if (p.pallet) {
      const { x, z, out: [ox, oz] } = p.pallet, along = !!ox, two = p.kg > site.lift.alone; pallet(x, z, along ? 1.0 : 0.8, along ? 0.8 : 1.0);
      for (let y = 0; y < 3; y++) for (const u of [-1, 1]) for (const v of [-1, 1]) {
        if ((p.low || y === 2) && u === 1) continue; const a = u * 0.245, c = v * 0.2; addCrate(x + (along ? ox * a : c), 0.295 + y * 0.302, z + (along ? c : oz * a), along ? 0 : Math.PI / 2, kind);
      }
      const off = two ? 0.285 : 0.24, crate = target(along !== two, x + ox * off, p.low ? 0.296 : 0.9, z + oz * off - (along ? 0.02 : 0), kind, 0, p.kg);
      picks[p.id] = { ...p, out: { x: ox, z: oz }, look: new THREE.Vector3(x + ox * 0.25, p.low ? 0.12 : 0.95, z + oz * 0.25), boxes: [crate] };
      const px = x + (along ? 0.1 * -ox : 0.62), pz = z + (along ? -0.62 : -0.1); solid.cyl(M.green, 0.025, 0.025, 1.9, px, 0.95, pz); solid.cyl(M.dark, 0.16, 0.18, 0.04, px, 0.02, pz); label(p.label, 0.56, 0.22, px + ox * 0.035, 1.86, pz + oz * 0.035, along ? ox * Math.PI / 2 : oz > 0 ? 0 : Math.PI);
    } else if (p.table) {   // potting table against the glass
      const x = p.table.x; solid.rbox(M.wood, 2.4, 0.05, 0.5, 0.015, x, 0.825, 0.36); block('table', 2.4, 0.05, 0.5, x, 0.825, 0.36); for (const s of [-1.1, 1.1]) for (const z of [0.15, 0.56]) solid.box(M.wood, 0.07, 0.8, 0.07, x + s, 0.4, z); solid.box(M.wood, 2.3, 0.03, 0.42, x, 0.28, 0.36);
      for (const s of [-0.78, 0.78]) { addCrate(x + s, 1.002, 0.35, Math.PI / 2, s > 0 ? 1 : 0); addCrate(x + s, 0.446, 0.35, Math.PI / 2, 2); } addCrate(x, 0.446, 0.35, Math.PI / 2, 0);
      picks[p.id] = { ...p, out: { x: 0, z: 1 }, look: new THREE.Vector3(x, 1.0, 0.37), boxes: [target(false, x, 1.002, 0.35, kind)] }; solid.cyl(M.green, 0.025, 0.025, 1.0, x, 1.33, 0.12); label(p.label, 0.7, 0.28, x, 1.75, 0.15, 0);
    } else {   // on the belt, stuck in front of the machine
      const ry = 0.16, crate = target(true, 24.96, 0.955, A.z + 0.02, kind, ry); picks[p.id] = { ...p, out: { x: Math.cos(ry), z: -Math.sin(ry) }, look: new THREE.Vector3(25.1, 0.98, A.z + 0.45), boxes: [crate] };
    }
  }

  const gear = clothes(group, M, site.gear, plane);

  /* ---- belts ---- */
  const beltOf = (x0, x1, z, w, y) => {   // a frame on legs with a moving belt; returns the texture that moves
    const t = T.belt(), L = x1 - x0, g = new THREE.Mesh(new THREE.PlaneGeometry(L, w - 0.08), std('#ffffff', { map: t, roughness: 0.75 })), step = (L - 0.6) / Math.max(1, Math.round(L / 1.9)); t.repeat.set(L / 0.9, 1); g.rotation.x = -Math.PI / 2; g.position.set((x0 + x1) / 2, y, z); g.receiveShadow = true; group.add(g);
    for (const s of [-1, 1]) { solid.box(M.green, L, 0.16, 0.04, (x0 + x1) / 2, y - 0.04, z + s * w / 2); for (let x = x0 + 0.3; x <= x1 - 0.2; x += step) { solid.box(M.steel, 0.06, y - 0.1, 0.06, x, (y - 0.1) / 2, z + s * (w / 2 - 0.05)); solid.box(M.dark, 0.1, 0.03, 0.1, x, 0.015, z + s * (w / 2 - 0.05)); } }
    for (const x of [x0, x1]) solid.cyl(M.rubber, 0.055, 0.055, w - 0.07, x, y - 0.056, z, Math.PI / 2); solid.box(M.dark, L - 0.1, 0.02, w - 0.1, (x0 + x1) / 2, y - 0.11, z); block('belt', L + 0.1, 0.2, w + 0.04, (x0 + x1) / 2, y - 0.1, z);
    return t;
  };
  const sortBelt = beltOf(S.x0, S.x1, S.z, 0.8, 0.86), washBelt = beltOf(A.x0, A.x1, A.z, 0.62, 0.79), gx = site.hazards.guard.x, gz = S.z + 0.47;
  const moving = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 10, 7), std('#ffffff', { roughness: 0.4 }), 90), spots = [...Array(90)].map(() => ({ x: r(), z: (r() - 0.5) * 0.58, ry: r() * 6, s: 0.8 + r() * 0.45 })); moving.frustumCulled = false; group.add(moving); spots.forEach((s, i) => moving.setColorAt(i, col.set(['#d93a26', '#d93a26', '#e0472a', '#e87a24', '#a9b53a'][Math.floor(r() * 5)])));
  // The drive of the sorting belt: motor, two wheels and a chain. The yellow guard lies against the frame.
  const wheel = R => {
    const b = new Builder(), m = std('#8d969c', { metalness: 0.85, roughness: 0.3 }), n = Math.round(R * 90); b.cyl(m, R, R, 0.03, 0, 0, 0, Math.PI / 2, 0, 0, 24);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; b.box(m, 0.022, 0.03, 0.028, Math.cos(a) * (R + 0.006), Math.sin(a) * (R + 0.006), 0, 0, 0, a - Math.PI / 2); }
    for (let i = 0; i < 4; i++) b.cyl(M.dark, R * 0.2, R * 0.2, 0.034, Math.cos(i * 1.57) * R * 0.55, Math.sin(i * 1.57) * R * 0.55, 0, Math.PI / 2, 0, 0, 10); return b.build();
  };
  const big = { x: gx + 0.2, y: 0.8, r: 0.178 }, small = { x: gx - 0.26, y: 0.42, r: 0.093 }, w1 = wheel(0.17), w2 = wheel(0.085); w1.position.set(big.x, big.y, gz); w2.position.set(small.x, small.y, gz); group.add(w1, w2);
  let turnChain; {
    const b = new Builder(); b.rbox(M.dark, 0.34, 0.26, 0.3, 0.05, small.x, 0.4, S.z + 0.2); b.cyl(M.steel, 0.1, 0.1, 0.08, small.x, 0.4, S.z + 0.03, Math.PI / 2); for (const w of [big, small]) b.cyl(M.steel, 0.025, 0.025, 0.2, w.x, w.y, gz - 0.07, Math.PI / 2);
    b.box(M.inox, 0.8, 0.05, 0.34, gx, 0.24, S.z + 0.2); for (const s of [-0.36, 0.36]) b.box(M.steel, 0.05, 0.24, 0.05, gx + s, 0.12, S.z + 0.3);
    for (const [x, y] of [[-0.42, 0.95], [0.44, 0.95], [-0.5, 0.3], [0.44, 0.3]]) b.cyl(M.steel, 0.016, 0.016, 0.07, gx + x, y, gz - 0.02, Math.PI / 2, 0, 0, 8);   // the bolts the guard used to hang on
    b.rbox(M.yellow, 0.96, 0.8, 0.03, 0.012, gx + 1.02, 0.36, gz + 0.14, -0.42, 0, 0.05); group.add(b.build()); const sign = plane(0.34, 0.34, clear(T.danger('hand')), gx + 1.02, 0.368, gz + 0.16); sign.rotation.set(-0.42, 0, 0.05);
    // the chain: along both wheels, outer tangent lines in between
    const d = Math.hypot(small.x - big.x, small.y - big.y), th = Math.atan2(small.y - big.y, small.x - big.x), be = Math.acos((big.r - small.r) / d), pts = [], arc = (w, a0, a1) => { for (let i = 0; i <= 14; i++) { const a = a0 + (a1 - a0) * i / 14; pts.push([w.x + Math.cos(a) * w.r, w.y + Math.sin(a) * w.r]); } };
    arc(small, th + be, th - be); arc(big, th - be, th + be - Math.PI * 2); pts.push(pts[0]); const l = [0]; for (let i = 1; i < pts.length; i++) l.push(l[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const len = l.at(-1), n = Math.round(len / 0.038), im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.02, 0.026), M.dark, n); group.add(im);
    turnChain = t => { for (let i = 0; i < n; i++) { const u = (i / n * len + t) % len; let k = 1; while (l[k] < u) k++; const f = (u - l[k - 1]) / Math.max(1e-6, l[k] - l[k - 1]), p = pts[k - 1], q = pts[k]; o.position.set(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, gz); o.rotation.set(0, 0, Math.atan2(q[1] - p[1], q[0] - p[0])); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.instanceMatrix.needsUpdate = true; };
    solid.rbox(M.yellow, 0.95, 0.78, 0.1, 0.03, 6.6, 0.62, gz); plane(0.3, 0.3, clear(T.danger('hand')), 6.6, 0.64, gz + 0.056);   // the drive at the other end: guard in place
  }
  for (const s of [-1, 1]) solid.box(M.green, S.x1 - S.x0, 0.14, 0.02, (S.x0 + S.x1) / 2, 0.97, S.z + s * 0.4); solid.box(M.inox, 0.7, 0.03, 0.8, S.x1 + 0.25, 1.12, S.z, 0, 0, 0.5);

  /* ---- crate washer: the belt goes in under a brush; a crate is stuck in front of it ---- */
  const brush = new THREE.Group(), lamps = {}; let knob; {
    const b = new Builder(), z = A.z, x0 = 19.6, x1 = 24.5, w = 1.16, mid = (x0 + x1) / 2;
    for (const s of [-1, 1]) { b.rbox(M.green, x1 - x0, 1.5, 0.06, 0.02, mid, 1.15, z + s * w / 2); b.box(M.steel, x1 - x0 + 0.04, 0.05, 0.02, mid, 0.46, z + s * (w / 2 + 0.03)); for (let x = x0 + 0.7; x < x1; x += 1.15) b.rbox(M.white, 0.9, 0.62, 0.025, 0.01, x, 1.25, z + s * (w / 2 + 0.035)); for (let x = x0 + 0.2; x < x1; x += 1.5) b.box(M.steel, 0.09, 0.42, 0.09, x, 0.21, z + s * (w / 2 - 0.06)); b.box(M.yellow, 0.07, 0.5, 0.07, x1 + 0.01, 1.13, z + s * (w / 2 - 0.02)); }
    b.rbox(M.green, x1 - x0, 0.06, w + 0.06, 0.02, mid, 1.92, z); b.box(M.white, 0.06, 0.52, w, x1 - 0.03, 1.64, z); b.box(M.white, 0.06, 0.5, w, x0 + 0.03, 1.65, z); b.box(M.black, 0.04, 1.0, w - 0.1, x1 - 1.5, 1.2, z); b.box(M.dark, x1 - x0, 0.04, w, mid, 0.44, z);
    for (const x of [21, 23]) b.cyl(M.inox, 0.09, 0.09, 1.0, x, 2.4, z); b.rbox(M.dark, 0.36, 0.3, 0.42, 0.05, 24.05, 2.08, z); group.add(b.build());
    for (const s of [-1, 1]) block('washer', x1 - x0, 1.5, 0.08, mid, 1.15, z + s * w / 2); block('washer', 0.06, 0.5, w, x1 - 0.03, 1.65, z); aabbs.push({ x0: x0 - 0.1, x1: x1 + 0.1, z0: z - w / 2 - 0.1, z1: z + w / 2 + 0.1, h: 1.95 });
    const q = new Builder(), bl = std('#2762b8', { roughness: 0.9 }), rd = std('#d43a30', { roughness: 0.9 }); q.cyl(M.steel, 0.04, 0.04, w - 0.1, 0, 0, 0, Math.PI / 2); q.cyl(bl, 0.12, 0.12, w - 0.24, 0, 0, 0, Math.PI / 2, 0, 0, 18); for (let i = 0; i < 10; i++) q.box(i % 2 ? rd : bl, 0.05, 0.13, w - 0.26, Math.cos(i * 0.628) * 0.115, Math.sin(i * 0.628) * 0.115, 0, 0, 0, i * 0.628 + Math.PI / 2); brush.add(q.build()); brush.position.set(24.42, 1.29, z); group.add(brush);
    // the red button on its post
    const bz = z + 0.72; solid.box(M.steel, 0.07, 1.15, 0.07, 25.15, 0.575, bz); solid.box(M.dark, 0.24, 0.03, 0.24, 25.15, 0.015, bz); solid.rbox(M.yellow, 0.16, 0.36, 0.2, 0.02, 25.17, 1.22, bz); block('button', 0.16, 0.36, 0.2, 25.17, 1.22, bz);
    const k = new Builder(); k.cyl(M.dark, 0.055, 0.055, 0.02, 25.26, 1.27, bz, 0, 0, Math.PI / 2, 20); k.cyl(M.red, 0.052, 0.058, 0.045, 25.3, 1.27, bz, 0, 0, -Math.PI / 2, 20); k.cyl(M.green, 0.022, 0.022, 0.025, 25.26, 1.12, bz, 0, 0, Math.PI / 2, 12); knob = k.build(); group.add(knob);
    for (const [id, c, dim, rgb, y] of [['on', '#1fe07a', '#0d3a22', '60,235,135', 2.13], ['off', '#ff2a2a', '#4a1214', '255,50,50', 2.27]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 16), std(dim, { roughness: 0.4 })); m.position.set(24.3, y, z + 0.45); group.add(m); lamps[id] = { m, h: plane(0.7, 0.7, halo(rgb, 0.55), 24.37, y, z + 0.45, Math.PI / 2), lit: new THREE.MeshBasicMaterial({ color: c, toneMapped: false }), dim: m.material }; } solid.cyl(M.steel, 0.02, 0.02, 0.14, 24.3, 2.0, z + 0.45);
    plane(0.46, 0.46, clear(T.danger('hand')), x1 + 0.012, 1.68, z, Math.PI / 2);
  }
  const jam = { on: null, set(on) { on = on !== false; if (on === this.on) return; this.on = on; for (const k of ['on', 'off']) { const l = lamps[k], lit = (k === 'on') === on; l.m.material = lit ? l.lit : l.dim; l.h.visible = lit; } knob.position.x = on ? 0 : -0.016; } }; jam.set(true);

  /* ---- flowers on tables, and the rail that moves such a table over the path ---- */
  const pots = [], bench = (x, z, w, d, c) => {
    solid.box(M.steel, w, 0.04, d, x, 0.72, z); solid.box(M.soil, w - 0.06, 0.02, d - 0.06, x, 0.75, z); for (const s of [-1, 1]) { solid.box(M.frame, w, 0.1, 0.03, x, 0.77, z + s * d / 2); solid.box(M.frame, 0.03, 0.1, d, x + s * w / 2, 0.77, z); for (const t of [-1, 1]) solid.box(M.steel, 0.05, 0.7, 0.05, x + s * (w / 2 - 0.3), 0.35, z + t * (d / 2 - 0.25)); } block('flower table', w, 0.12, d, x, 0.75, z);
    const nx = Math.floor(w / 0.27), nz = Math.floor(d / 0.25); for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) pots.push({ x: x + (i - (nx - 1) / 2) * w / nx, y: 0.76, z: z + (k - (nz - 1) / 2) * d / nz, c: typeof c === 'function' ? c(i, k) : c });
  };
  bench(5.1, 7.2, 3.3, 1.3, 0); bench(8.8, 7.2, 3.3, 1.3, 1); bench(5.1, 10.6, 3.3, 1.5, (i, k) => (i + k) % 2 ? 0 : 5); bench(8.8, 10.6, 3.3, 1.5, 3); bench(5.1, 13.2, 3.3, 1.4, 4); bench(8.8, 13.2, 3.3, 1.4, 2); bench(16.0, 7.2, 3.2, 1.3, 2); bench(16.4, 12.6, 2.9, 1.1, 1);
  for (let x = 3.3; x < 10.8; x += 0.3) for (const z of [24.75, 25.1]) pots.push({ x, y: -0.08, z, c: 2, s: 1.35 }); for (let x = 3.3; x < 30; x += 0.36) pots.push({ x, y: -0.08, z: F + 0.5, c: Math.floor(x / 2.2) % 6, s: 1.2 });   // beds on the yard
  solid.box(M.soil, 7.7, 0.08, 0.8, 7.05, 0.01, 24.92); solid.box(M.soil, 27, 0.08, 0.5, 16.6, 0.01, F + 0.45); group.add(G.flowers(pots, r));
  {
    const z = rail.z, mid = (rail.x0 + rail.x1) / 2, L = rail.x1 - rail.x0 + 0.8, y = 3.48; for (const s of [-0.07, 0.07]) solid.box(M.yellow, L, 0.04, 0.16, mid, y + s, z); solid.box(M.yellow, L, 0.14, 0.03, mid, y, z);
    for (const x of [rail.x0 - 0.2, rail.x1 + 0.2]) for (const s of [-1, 1]) { solid.box(M.yellow, 0.1, y + 0.1, 0.1, x, y / 2, z + s * 0.95); solid.box(M.yellow, 0.1, 0.1, 1.0, x, y + 0.02, z + s * 0.5); }
    solid.cyl(M.steel, 0.025, 0.025, 2.2, 13.85, 1.1, 12.5); solid.cyl(M.dark, 0.16, 0.18, 0.04, 13.85, 0.02, 12.5); plane(0.62, 0.62, new THREE.MeshBasicMaterial({ map: T.danger('hoist'), transparent: true, side: THREE.DoubleSide }), 13.85, 2.05, 12.54);
    for (const s of [-1, 1]) for (const t of [-1, 1]) solid.box(M.steel, 0.05, 0.6, 0.05, 18.3 + s * 0.9, 0.3, z + t * 0.6); for (const s of [-1, 1]) solid.box(M.steel, 2.0, 0.06, 0.05, 18.3, 0.62, z + s * 0.6);   // the empty frame where the table will be put
  }

  /* ---- tall tomato plants: rows with heating pipes in between ---- */
  const segs = [], row = (x0, z0, x1, z1) => {
    const alongX = x1 - x0 > z1 - z0, len = alongX ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(len / 0.95)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; segs.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, ry: alongX ? 0 : Math.PI / 2 }); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; solid.box(M.white, alongX ? len : 0.24, 0.12, alongX ? 0.24 : len, cx, 0.14, cz); for (const s of [-0.5, 0.5]) solid.cyl(M.white, 0.025, 0.025, len, cx + (alongX ? 0 : s), 0.1, cz + (alongX ? s : 0), alongX ? 0 : Math.PI / 2, 0, alongX ? Math.PI / 2 : 0, 8);
    aabbs.push({ x0: Math.min(x0, x1) - (alongX ? 0 : 0.35), x1: Math.max(x0, x1) + (alongX ? 0 : 0.35), z0: Math.min(z0, z1) - (alongX ? 0.35 : 0), z1: Math.max(z0, z1) + (alongX ? 0.35 : 0), h: 2.5 }); block('plants', alongX ? len : 0.5, 2.5, alongX ? 0.5 : len, cx, 1.35, cz);
  };
  for (const x of [1.0, 2.35]) row(x, 6.7, x, 16.6); for (const z of [7.0, 8.5, 10.0, 11.5]) row(20.4, z, 24.4, z); row(0.5, 0.9, 10.9, 0.9); row(0.5, 1.9, 10.9, 1.9);
  for (const z of [0.75, 1.75, 2.85]) row(z > 2 ? 29.6 : 28.9, z, 38.4, z); row(29.6, 5.75, 38.4, 5.75); for (const x of [31.0, 32.5, 34.0, 35.5, 37.0]) row(x, 7.0, x, 12.9);
  group.add(G.cropRows(segs, r));

  /* ---- a colleague works high up between the plants; the gate of the platform is open ---- */
  const high = site.hazards.height, lift = G.railLift(), gate = lift.userData.gate, OPEN = 1.8; lift.position.set(high.x, 0, high.z); gate.rotation.y = OPEN; group.add(lift); for (const s of [-0.25, 0.25]) solid.cyl(M.white, 0.025, 0.025, 1.1, 24.9, 0.1, high.z + s, 0, 0, Math.PI / 2, 8);
  block('trolley', 1.7, 0.12, 0.6, high.x, G.DECK - 0.06, high.z); for (const s of [-1, 1]) block('trolley rail', 1.7, 0.05, 0.04, high.x, G.DECK + 0.9, high.z + s * 0.28); aabbs.push({ x0: high.x - 0.85, x1: high.x + 0.85, z0: high.z - 0.3, z1: high.z + 0.3, h: G.DECK });

  /* ---- work bench; with crop spray in a drinking bottle if the site asks for it ---- */
  const spray0 = site.hazards.chem, cx = (spray0 || site.bench).x; {
    const b = new Builder(), y = 0.9, spray = std('#c9d63a', { roughness: 0.12, transparent: true, opacity: 0.8 }), cap = std('#e9edf0', { roughness: 0.4 }), can = std('#f4f1e6', { roughness: 0.55 });
    b.rbox(M.wood, 1.9, 0.05, 0.5, 0.015, cx, y - 0.025, 0.36); for (const s of [-0.88, 0.88]) for (const z of [0.15, 0.56]) b.box(M.wood, 0.07, y - 0.04, 0.07, cx + s, y / 2, z); b.box(M.wood, 1.8, 0.03, 0.42, cx, 0.3, 0.36); block('bench', 1.9, 0.05, 0.5, cx, y - 0.025, 0.36);
    if (spray0) { const x = cx + 0.04, z = 0.44; b.cyl(spray, 0.042, 0.042, 0.19, x, y + 0.097, z, 0, 0, 0, 18); b.cyl(spray, 0.016, 0.042, 0.055, x, y + 0.218, z, 0, 0, 0, 18); b.cyl(cap, 0.018, 0.018, 0.025, x, y + 0.255, z); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.0435, 0.0435, 0.075, 20, 1, true), new THREE.MeshStandardMaterial({ map: T.bottleWater(), roughness: 0.5 })); t.position.set(x, y + 0.11, z); t.rotation.y = -0.4; group.add(t);
    b.rbox(can, 0.2, 0.28, 0.15, 0.03, cx + 0.38, y + 0.14, 0.32); b.cyl(M.red, 0.025, 0.025, 0.03, cx + 0.44, y + 0.295, 0.32); b.add(new THREE.TorusGeometry(0.04, 0.011, 6, 14, Math.PI), can, cx + 0.35, y + 0.28, 0.32); plane(0.13, 0.13, clear(T.danger('acid')), cx + 0.38, y + 0.13, 0.398); }
    for (const [u, v, c] of [[-0.24, 0.38, '#d7262b'], [-0.4, 0.46, '#f4f6f7']]) { const m = std(c, { roughness: 0.4 }); b.cyl(m, 0.04, 0.036, 0.09, cx + u, y + 0.045, v, 0, 0, 0, 18); b.cyl(M.soil, 0.035, 0.035, 0.004, cx + u, y + 0.088, v, 0, 0, 0, 16); b.add(new THREE.TorusGeometry(0.026, 0.007, 6, 14), m, cx + u - 0.05, y + 0.045, v); }
    b.rbox(std('#f3d9a8'), 0.2, 0.05, 0.14, 0.02, cx - 0.64, y + 0.025, 0.38); b.box(std('#dfe7ea'), 0.26, 0.006, 0.2, cx - 0.64, y + 0.003, 0.38); for (const u of [-0.5, 0, 0.5]) b.cyl(std('#8f4a30'), 0.15, 0.11, 0.24, cx + u, 0.435, 0.36); group.add(b.build());
  }
  /* ---- emergency exit: free, as it should be ---- */
  const ex = 18.8; solid.box(M.green, 1.0, 2.1, 0.08, ex, 1.05, 0.02); solid.box(M.glass, 0.6, 0.9, 0.1, ex, 1.5, 0.02); solid.box(M.steel, 0.85, 0.07, 0.1, ex, 1.0, 0.1); for (const s of [-1, 1]) solid.box(M.white, 0.08, 2.2, 0.12, ex + s * 0.55, 1.1, 0.03); solid.box(M.white, 1.18, 0.08, 0.12, ex, 2.2, 0.03); plane(0.9, 0.45, basicMap(T.exitSign()), ex, 2.6, 0.08);

  /* ---- signs on the floor ---- */
  const zebra = (x, z0, z1) => { for (let z = z0 + 0.25; z < z1; z += 0.62) flat.box(M.paintW, 2, 0.007, 0.32, x, 0.009, z); }; zebra(1.6, 20, 23.6); zebra(12.6, 2.4, 6); zebra(27, 2.4, 6); group.add(flat.build({ cast: false }));
  const stop = T.stopMark(), mark = (x, z, yaw) => group.add(floorDecal(stop, 1.7, 1.28, x, z, yaw, { y: 0.016 })); mark(1.6, 24.35, 0); mark(12.6, 13.3, 0); mark(27, 1.55, Math.PI); { const t = T.hatch('#ff9d1a'); t.repeat.set(3, 3.6); group.add(floorDecal(t, 2.0, 2.4, 12.6, 10.6, 0, { y: 0.014, mat: { opacity: 0.8 } })); }

  { // a hose over the path near the entrance; after you report it, it hangs on its reel
    const { x, z } = site.hazards.film, f = new THREE.Group(), line = new THREE.CatmullRomCurve3([[-1.55, 0.75, 1.0], [-1.4, 0.06, 0.75], [-0.9, 0.035, 0.35], [-0.35, 0.06, -0.15], [0.1, 0.13, 0.2], [0.45, 0.05, 0.5], [0.75, 0.035, -0.05], [1.3, 0.035, -0.3], [2.1, 0.035, 0.1], [2.7, 0.035, -0.35]].map(p => new THREE.Vector3(...p))); f.add(new THREE.Mesh(new THREE.TubeGeometry(line, 90, 0.026, 8), M.hose)); f.children[0].castShadow = true; const b = new Builder(); b.cyl(M.steel, 0.03, 0.02, 0.22, 2.78, 0.04, -0.45, Math.PI / 2, 0.5); f.add(b.build()); f.position.set(x, 0, z); group.add(f); hz.film = f;
    const reel = new Builder(), coil = new Builder(), g = new THREE.Group(); reel.box(M.steel, 0.1, 0.3, 0.1, 0.05, 1.0, z + 1.0); reel.cyl(M.red, 0.2, 0.2, 0.02, 0.1, 1.0, z + 1.0, 0, 0, Math.PI / 2, 22); reel.cyl(M.red, 0.2, 0.2, 0.02, 0.24, 1.0, z + 1.0, 0, 0, Math.PI / 2, 22); reel.cyl(M.steel, 0.07, 0.07, 0.14, 0.17, 1.0, z + 1.0, 0, 0, Math.PI / 2); group.add(reel.build());
    for (const [R, d] of [[0.1, 0.13], [0.1, 0.18], [0.14, 0.155], [0.14, 0.205], [0.18, 0.13], [0.18, 0.18]]) coil.add(new THREE.TorusGeometry(R, 0.024, 8, 24), M.hose, d, 1.0, z + 1.0, 0, Math.PI / 2); g.add(coil.build()); g.visible = false; group.add(g); hz.filmAfter = g;
  }

  /* ---- packing table, extinguishers, the yard ---- */
  solid.rbox(M.white, 1.0, 0.06, 2.6, 0.02, 36.9, 0.95, 18.2); for (const z of [17.0, 19.3]) for (const x of [36.5, 37.3]) solid.box(M.steel, 0.06, 0.95, 0.06, x, 0.47, z);
  solid.box(M.dark, 0.05, 0.42, 0.66, 37.2, 1.42, 17.7); solid.cyl(M.dark, 0.1, 0.12, 0.2, 37.2, 1.08, 17.7); plane(0.62, 0.38, basicMap(T.screen()), 37.17, 1.42, 17.7, -Math.PI / 2); addCrate(36.9, 1.13, 18.5, 0, 0); addCrate(36.9, 1.13, 19.0, 0, 1);
  [[32, 14.6], [33.4, 14.6], [34.8, 14.6], [32, 16.1], [33.4, 16.1], [34.8, 16.1]].forEach(([x, z], i) => { pallet(x, z, 1.2, 0.9); const n = 2 + Math.floor(r() * 3); for (let y = 0; y < n; y++) for (const a of [-1, 1]) for (const c of [-1, 1]) addCrate(x + a * 0.26, 0.295 + y * 0.302, z + c * 0.21, 0, i % 3); });
  [[12.3, 25.9], [13.7, 25.9], [15.1, 25.9], [13.7, 27.2]].forEach(([x, z], i) => { palletGeo(solid, M.wood, x, 0, z, 1.2, 0.9); const n = 2 + i % 3; for (let y = 0; y < n; y++) for (const a of [-1, 1]) for (const c of [-1, 1]) addCrate(x + a * 0.26, 0.295 + y * 0.302, z + c * 0.21, 0, (i + 1) % 3); });
  const ext = basicMap(T.sign('▮', { bg: '#c81f27', size: 150, border: '#fff' })); for (const [x, z, ry] of [[14.1, 0.2, 0], [24.6, 0.2, 0], [0.14, 28.0 - 0.4, 1], [0.2, 17.15, 1]]) { solid.cyl(M.red, 0.08, 0.08, 0.5, x, 1.0, z); solid.cyl(M.dark, 0.03, 0.05, 0.1, x, 1.3, z); plane(0.3, 0.3, ext, ry ? 0.1 : x, 1.8, ry ? z : 0.12, ry ? Math.PI / 2 : 0); }
  const logo = std('#fff', { map: T.sign(site.logoText, { bg: '#1d5a38', fg: '#fff', w: 1024, h: 250, size: 190 }) }); plane(5.2, 1.25, logo, 8.4, 3.0, F + 0.14); solid.box(M.white, 5.4, 1.4, 0.06, 8.4, 3.0, F + 0.09); plane(3.6, 0.86, logo, 12.6, 3.1, 0.1);
  { // rain water tank and a van
    const b = new Builder(), tank = std('#b9c4c8', { roughness: 0.4, metalness: 0.5 }); for (let i = 0; i < 9; i++) { b.cyl(tank, 3.0, 3.0, 0.3, 33, 0.16 + i * 0.32, 28.6, 0, 0, 0, 30); b.cyl(tank, 3.05, 3.05, 0.05, 33, 0.32 + i * 0.32, 28.6, 0, 0, 0, 30); } b.cyl(M.dark, 2.95, 2.95, 0.04, 33, 3.0, 28.6, 0, 0, 0, 30);
    const v = 21.5, z = 26.3; b.rbox(M.white, 4.6, 1.55, 1.85, 0.14, v, 1.25, z); b.rbox(M.white, 1.3, 0.75, 1.8, 0.14, v - 2.6, 0.85, z); b.box(M.dark, 0.75, 0.6, 1.6, v - 2.12, 1.55, z, 0, 0, -0.55); b.box(M.dark, 0.7, 0.45, 1.88, v - 1.5, 1.6, z); b.box(M.green, 2.2, 0.3, 1.87, v + 0.8, 1.2, z); for (const x of [-2.1, 1.5]) for (const s of [-1, 1]) { b.cyl(M.rubber, 0.35, 0.35, 0.22, v + x, 0.35, z + s * 0.82, Math.PI / 2, 0, 0, 20); b.cyl(M.steel, 0.2, 0.2, 0.23, v + x, 0.35, z + s * 0.82, Math.PI / 2, 0, 0, 14); } group.add(b.build());
  }
  for (const k of [0, 1, 2]) repeat(crates.filter(c => c.kind === k), b => { crateGeo(b, M.crate); b.box(M.inside, 0.42, 0.16, 0.33, 0, -0.04, 0); }, 0.15), repeat(crates.filter(c => c.kind === k), b => load(b, k, true, 17, true), 0.15, false);
  group.add(solid.build()); const gm = glassB.build({ cast: false, receive: false }), rg = roofGlass.build({ cast: false, receive: false }); for (const m of [...gm.children, ...rg.children]) m.renderOrder = 4; group.add(gm); top.add(roof.build({ receive: false }), rg);

  /* ---- colleagues ---- */
  const packer = person({ grower: true }); packer.position.set(38.0, 0, 18.0); packer.rotation.y = Math.PI / 2; group.add(packer);
  const sorter = person({ dark: true, grower: true }); sorter.position.set(8.3, 0, S.z - 0.78); sorter.rotation.y = Math.PI; group.add(sorter);
  const operator = person({ dark: true, grower: true, cap: true }); operator.position.set(7.4, 0, 8.9); operator.rotation.y = -2.2; group.add(operator);
  const picker = person({ grower: true, cap: true }); picker.position.set(high.x + 0.5, G.DECK - 0.03, high.z + 0.05); group.add(picker);   // on the high trolley
  const helper = person({ dark: true, grower: true }); helper.visible = false; helper.traverse(m => { m.castShadow = false; }); group.add(helper);   // comes to help with heavy crates

  /* ---- places you can report ---- */
  const proxies = [], proxy = (id, w, h, d, x, y, z, key, dot, fine = false) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()); m.visible = false; m.position.set(x, y, z); Object.assign(m.userData, { hazard: id, key, fine, dot: new THREE.Vector3(...(dot || [x, y, z])) }); group.add(m); proxies.push(m); hz[id + 'At'] = new THREE.Vector3(x, y, z); };
  proxy('film', 1.8, 0.3, 1.2, site.hazards.film.x, 0.12, site.hazards.film.z + 0.1, 'Path');
  proxy('guard', 2.1, 0.95, 0.5, gx + 0.5, 0.62, gz + 0.05, 'Guard', [gx, 0.7, gz + 0.05]);
  proxy('glass', 1.1, 1.5, 0.7, broken.x, E - 0.15, broken.z, 'Glass', [broken.x, E - 0.12, broken.z]); proxy('glass', 1.1, 0.14, 1.7, broken.x + 0.4, 0.07, broken.z, 'Glass', [broken.x + 0.4, 0.06, broken.z + 0.25]); hz.glassAt.set(broken.x + 0.1, 1, broken.z);   // the hole in the roof and the pieces on the floor
  proxy('height', 1.9, 3.2, 0.9, high.x + 0.15, 1.65, high.z, 'Height', [high.x + 0.95, G.DECK + 0.45, high.z]); hz.heightAt.set(high.x + 0.8, G.DECK, high.z);
  if (spray0) proxy('chem', 0.5, 0.5, 0.4, cx + 0.04, 1.05, 0.42, 'Bench', [cx + 0.04, 1.06, 0.5]);
  proxy('jam', 0.3, 0.5, 0.36, 25.24, 1.22, A.z + 0.72, 'Stop', [25.33, 1.27, A.z + 0.72]); hz.jamAt.set(24.9, 1.2, A.z);   // the button is what you press, the belt is where it happens
  site.fine.forEach((f, i) => proxy('fine' + i, 0.8, 0.8, 0.8, f.x, f.y, f.z, f.key, null, true));
  const cart = makeCart(); cart.userData.slots = site.slots; group.add(cart);

  /* ---- what falls when you walk under the hanging table: a flower in its pot ---- */
  const FM = G.flowerMats(), soil = new THREE.DodecahedronGeometry(0.035), drops = [...Array(7)].map((_, i) => { let m; if (i < 2) { const b = new Builder(); G.flowerGeo(b, FM, 0, -0.1, 0, FM.petals[i ? 5 : 0]); m = b.build(); m.scale.setScalar(1.25); } else m = new THREE.Mesh(soil, M.soil); m.visible = false; group.add(m); return { m, v: new THREE.Vector3(), w: i < 2 ? 2 + i * 2 : 0, low: i < 2 ? 0.1 : 0.03 }; });
  const drop = (x, z) => drops.forEach((d, i) => { d.m.visible = true; d.m.position.set(x + (r() - 0.5) * 0.5, 2.15 + i * 0.05, z + (r() - 0.5) * 0.4); d.m.rotation.set(0, 0, 0); d.v.set((r() - 0.5) * 0.8, -1, (r() - 0.5) * 0.8); });

  /* ---- what your colleagues do after you reported something ---- */
  const fixed = new Set(), fence = G.fenceOff(1.15, 1.7); fence.position.set(broken.x + 0.5, 0, broken.z); fence.visible = false; group.add(fence);
  const fix = (id, on = true) => { if (on) fixed.add(id); else fixed.delete(id); fence.visible = fixed.has('glass'); }, fixes = () => [...fixed].join(), setFixes = s => { for (const id of ['guard', 'glass', 'height']) if (s.includes(id) !== fixed.has(id)) fix(id, s.includes(id)); };
  let sort = 1, shut = 0, hand = 0;
  let clock = 0, chain = 0, run = 1; const kl = new THREE.Vector3(), kr = new THREE.Vector3(), desk = new THREE.Vector3(37.17, 1.4, 17.7), onBelt = new THREE.Vector3(8.3, 0.9, S.z), table = new THREE.Vector3(), vine = new THREE.Vector3(high.x + 0.5, 2.5, high.z - 0.75);
  const live = (dt, you, trucks = []) => {
    clock += dt; sort = Math.max(0, Math.min(1, sort + (fixed.has('guard') ? -dt / 0.9 : dt / 0.9))); chain += dt * sort * 0.5; sortBelt.offset.x += dt * sort * 0.35 / 0.9; w1.rotation.z += dt * sort * 2.9; w2.rotation.z += dt * sort * 5.6; turnChain(chain); shut += ((fixed.has('height') ? 1 : 0) - shut) * (1 - Math.exp(-dt * 5)); gate.rotation.y = OPEN * (1 - shut); mill.userData.sails.rotation.z -= dt * 0.5; hz.bigShard.rotation.z = 0.1 + Math.sin(clock * 1.7) * 0.035;
    spots.forEach((s, i) => { s.x -= dt * sort * 0.35 / (S.x1 - S.x0); if (s.x < 0) s.x += 1; o.position.set(S.x0 + s.x * (S.x1 - S.x0), 0.9, S.z + s.z); o.rotation.set(0, s.ry, 1.2); o.scale.setScalar(s.s); o.updateMatrix(); moving.setMatrixAt(i, o.matrix); }); o.scale.setScalar(1); moving.instanceMatrix.needsUpdate = true;
    run += ((jam.on ? 1 : 0) - run) * (1 - Math.exp(-dt * 9)); washBelt.offset.x += dt * run * 0.5 / 0.9; brush.rotation.z += dt * run * 7;
    const c = picks.pick5.boxes[0]; if (you && c.parent === group && !c.userData.taken && c.userData.home) c.position.y = c.userData.home.p.y + Math.abs(Math.sin(clock * 21)) * 0.006 * run;   // the belt slides under the stuck crate: it trembles
    for (const d of drops) if (d.m.visible) { d.v.y -= 9.8 * dt; d.m.position.addScaledVector(d.v, dt); if (d.w && d.m.position.y > d.low) d.m.rotation.z += dt * d.w; if (d.m.position.y < d.low) { d.m.position.y = d.low; if (d.w) d.m.rotation.z = Math.PI / 2; d.v.y = Math.abs(d.v.y) * 0.2; d.v.x *= 0.6; d.v.z *= 0.6; if (d.v.length() < 0.15) d.v.set(0, 0, 0); } }
    const busy = Math.sin(clock * 0.5) > -0.5; kl.set(37.33, 1.035 + (busy ? Math.abs(Math.sin(clock * 9)) * 0.018 : 0), 18.12); kr.set(37.33, 1.035 + (busy ? Math.abs(Math.sin(clock * 7.3 + 1)) * 0.018 : 0), 17.86); packer.userData.grab(kl, kr, 1);
    hand += dt * sort * 1.1; const p = hand; kl.set(8.46 + Math.sin(p) * 0.1, 0.99 + Math.max(0, Math.sin(p * 2)) * 0.09, S.z - 0.24 + Math.cos(p) * 0.08); kr.set(8.12 + Math.sin(p + 2) * 0.1, 0.99 + Math.max(0, Math.cos(p * 2)) * 0.09, S.z - 0.24 + Math.cos(p + 2) * 0.08); sorter.userData.grab(kl, kr, 1);
    const c2 = clock * 0.9; kl.set(high.x + 0.33 + Math.sin(c2) * 0.1, 2.5 + Math.sin(c2 * 1.7) * 0.05, high.z - 0.42); kr.set(high.x + 0.67 + Math.sin(c2 + 1.4) * 0.1, 2.5 + Math.cos(c2 * 1.3) * 0.05, high.z - 0.42); picker.userData.grab(kl, kr, 1 - shut * 0.9);
    const h = trucks.find(t => t.cfg.kind === 'hoist'); if (h) table.set(h.obj.position.x, 2.4, h.obj.position.z);
    for (const q of [packer, sorter, operator, picker]) { const near = you && Math.hypot(you.x - q.position.x, you.z - q.position.z) < 5; q.userData.look(near ? you : q === packer ? desk : q === sorter ? onBelt : q === picker ? vine : h ? table : null); q.userData.tick(dt); }
  };
  const reset = () => { jam.set(true); setFixes(''); sort = 1; shut = 0; gate.rotation.y = OPEN; hz.filmAfter.visible = false; for (const d of drops) d.m.visible = false; };
  const none = { gone: 0, color: 'red', set() {}, roofs() {} };   // there is no loading dock here
  return { live, reset, drop, jam, fix, fixes, setFixes, belts: [[S.x0, S.x1, S.z, () => sort], [A.x0, A.x1, A.z, () => run]], group, top, aabbs, solids, picks, gear, helper, cart, hazards: hz, proxies, openDoor: { position: { y: 0 } }, dayLight: { visible: false }, dock: none, colleagues: [packer, sorter, operator, picker] };
}
