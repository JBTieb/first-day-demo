// Builds the warehouse from the site file.
import * as THREE from 'three';
import { Builder, std, rng, floorDecal } from './kit.js';
import * as T from './textures.js';
import { palletGeo, person, forklift, shadowBlob, cart as makeCart, gear as makeGear } from './actors.js';

export function buildWorld(scene, site) {
  const { size, racks, docks } = site, W = size.x, D = size.z, H = size.h, r = rng(2024);
  const top = new THREE.Group(), group = new THREE.Group(), solid = new Builder(), roof = new Builder(), flat = new Builder();
  scene.add(group, top);

  const conc = std('#ffffff', { map: T.concrete(), roughness: 0.42, metalness: 0.02, envMapIntensity: 0.9 }); conc.userData.worldUV = 6;
  const panel = std('#ffffff', { map: T.panelWall(), roughness: 0.55 }); panel.userData.worldUV = 2.4;
  const up = std('#ffffff', { map: T.upright(), roughness: 0.45, metalness: 0.25 }); up.userData.worldUV = 0.2;
  const basicMap = map => new THREE.MeshBasicMaterial({ map });
  const M = {
    plinth: std('#7f878c', { roughness: 0.9 }), orange: std('#e8641b', { roughness: 0.45, metalness: 0.15 }), blue: std('#23558f', { roughness: 0.45, metalness: 0.25 }),
    yellow: std('#f6c500', { roughness: 0.5 }), black: std('#17191c', { roughness: 0.7 }), white: std('#eef1f2', { roughness: 0.5 }), steel: std('#9aa1a6', { roughness: 0.4, metalness: 0.7 }),
    dark: std('#2a2f34', { roughness: 0.6 }), truss: std('#c7cdd1', { roughness: 0.6, metalness: 0.3 }), ceiling: std('#d4d8da', { roughness: 0.95, side: THREE.DoubleSide }),
    lamp: new THREE.MeshBasicMaterial({ color: '#ffffff' }), green: std('#0a8f4c', { roughness: 0.5 }), red: std('#c81f27', { roughness: 0.45 }), wood: std('#ffffff', { map: T.wood() }),
    box0: std('#ffffff', { map: T.carton(0) }), box1: std('#ffffff', { map: T.carton(1) }), paintY: std('#f2c200', { roughness: 0.55 }), paintW: std('#eceff0', { roughness: 0.6 }), walk: std('#3f8f63', { roughness: 0.6 }),
    skylight: new THREE.MeshBasicMaterial({ color: '#e7f3fb' }), glass: std('#b7cbd6', { roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.4 }),
  };
  const plane = (w, h, mat, x, y, z, ry = 0, parent = group) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m; };

  /* ---- shell ---- */
  solid.box(conc, W, 0.2, D, W / 2, -0.1, D / 2);
  const wall = (x0, z0, x1, z1, y0 = 0, y1 = H) => {
    const w = Math.abs(x1 - x0) || 0.2, d = Math.abs(z1 - z0) || 0.2;
    solid.box(panel, w, y1 - y0, d, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    if (y0 === 0) solid.box(M.plinth, w + 0.04, 0.9, d + 0.04, (x0 + x1) / 2, 0.45, (z0 + z1) / 2);
  };
  wall(0, -0.1, W, -0.1);
  for (const x of [-0.1, W + 0.1]) {   // gates where the two forklift lanes leave the hall
    let z = 0;
    for (const l of site.lanes) { const a = l.z0 + 0.1, b = l.z1 - 0.1; wall(x, z, x, a); wall(x, a, x, b, 3.2, H); z = b; }
    wall(x, z, x, D);
    for (const l of site.lanes) {
      const c = (l.z0 + l.z1) / 2, w = l.z1 - l.z0 - 0.2, s = x < 1 ? 1 : -1;
      solid.box(M.yellow, 0.3, 3.3, 0.16, x, 1.65, c - w / 2); solid.box(M.yellow, 0.3, 3.3, 0.16, x, 1.65, c + w / 2); solid.box(M.yellow, 0.3, 0.2, w + 0.3, x, 3.25, c);
      solid.box(M.dark, 0.1, 3.2, w, x - s * 5.2, 1.6, c); solid.box(conc, 5.4, 0.1, w, x - s * 2.6, -0.05, c);
      plane(w, 3.1, std('#bcd3dc', { transparent: true, opacity: 0.55, roughness: 0.15, side: THREE.DoubleSide }), x, 1.6, c, Math.PI / 2);
      for (let i = 1; i < 9; i++) solid.box(M.steel, 0.012, 3.0, 0.012, x + s * 0.02, 1.6, c - w / 2 + i * w / 9);
    }
  }
  { // dock wall with openings
    let x = 0; const dw = 2.8, dh = 3.1;
    for (const d of docks) { wall(x, D + 0.1, d.x - dw / 2, D + 0.1); wall(d.x - dw / 2, D + 0.1, d.x + dw / 2, D + 0.1, dh, H); x = d.x + dw / 2; }
    wall(x, D + 0.1, W, D + 0.1);
    docks.forEach((d, i) => {
      for (const s of [-1, 1]) {
        const px = d.x + s * (dw / 2 + 0.06);
        solid.box(M.black, 0.22, dh, 0.3, px, dh / 2, D); for (let k = 0; k < 4; k++) solid.box(M.yellow, 0.23, 0.3, 0.31, px, 0.3 + k * 0.8, D);
        solid.cyl(M.yellow, 0.09, 0.09, 1.0, d.x + s * 1.75, 0.5, D - 0.6); solid.cyl(M.black, 0.095, 0.095, 0.16, d.x + s * 1.75, 0.72, D - 0.6);
      }
      solid.box(M.black, dw + 0.4, 0.22, 0.3, d.x, dh + 0.1, D); solid.box(M.steel, 2.2, 0.02, 2.2, d.x, 0.004, D - 1.1);
      plane(0.95, 0.95, std('#fff', { map: T.sign(String(31 + i), { bg: '#10202b', fg: '#ffd21f', size: 150 }) }), d.x, 3.95, D - 0.02, Math.PI);
    });
  }
  const dockDoor = () => {
    const b = new Builder(); for (let i = 0; i < 5; i++) b.rbox(M.white, 2.78, 0.6, 0.06, 0.02, 0, 0.31 + i * 0.62, 0);
    for (const x of [-0.8, 0, 0.8]) b.box(M.dark, 0.5, 0.24, 0.07, x, 1.56, 0); b.box(M.black, 2.78, 0.06, 0.08, 0, 0.03, 0); return b.build();
  };
  let openDoor;
  for (const d of docks) { const g = dockDoor(); g.position.set(d.x, d.state === 'closed' ? 0 : 3.05, D + 0.05); group.add(g); if (d.state === 'open') openDoor = g; }
  // A trailer against the dock: you look into it. `gone` metres away from the wall; the roof comes off when you look from above.
  const trailer = (x, first) => {
    const b = new Builder(), lid = new Builder(), g = new THREE.Group(), L = 12;
    b.box(M.wood, 2.5, 0.1, L, 0, -0.05, L / 2); b.box(M.white, 0.06, 2.8, L, -1.27, 1.4, L / 2); b.box(M.white, 0.06, 2.8, L, 1.27, 1.4, L / 2); b.box(M.white, 2.6, 2.8, 0.1, 0, 1.4, L); lid.box(M.white, 2.6, 0.06, L, 0, 2.8, L / 2);
    b.box(M.dark, 2.5, 0.2, 0.1, 0, -0.2, 0.06); b.box(M.dark, 2.3, 0.12, 0.1, 0, -0.78, 0.1); for (const s of [-1, 1]) { b.box(M.red, 0.3, 0.12, 0.04, s * 1.0, -0.2, -0.005); b.box(M.dark, 0.12, 0.3, L - 0.4, s * 0.5, -0.25, L / 2); b.box(M.dark, 0.08, 0.5, 0.08, s * 0.8, -0.5, 0.14); for (let i = 0; i < 3; i++) b.cyl(M.black, 0.48, 0.48, 0.3, s * 1.0, -0.77, 2.2 + i * 1.3, 0, 0, Math.PI / 2); }
    for (let i = 0; first + i * 1.3 < L - 0.6; i++) for (const s of [-1, 1]) {
      palletGeo(b, M.wood, s * 0.62, 0, first + i * 1.3, 1.1, 1.1);
      for (let y = 0; y < 4; y++) for (const u of [-0.27, 0.27]) for (const v of [-0.27, 0.27]) b.box(y % 2 ? M.box0 : M.box1, 0.52, 0.42, 0.52, s * 0.62 + u, 0.36 + y * 0.43, first + i * 1.3 + v);
    }
    const roofs = lid.build(); g.add(b.build(), roofs); g.position.set(x, 0, D + 0.2); group.add(g); lids.push(roofs); return g;
  }, lids = [];
  // Light next to a dock: green = the truck is locked, red = it can drive off.
  const dockLight = x => {
    const y = 1.95, z = D - 0.08, on = { red: new THREE.MeshBasicMaterial({ color: '#ff2a2a', toneMapped: false }), green: new THREE.MeshBasicMaterial({ color: '#1fe07a', toneMapped: false }) }, off = { red: std('#4a1214', { roughness: 0.4 }), green: std('#0d3a22', { roughness: 0.4 }) };
    solid.rbox(M.black, 0.34, 0.66, 0.16, 0.04, x, y, z);
    const lamp = (k, dy) => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.115, 24), off[k]); m.rotation.y = Math.PI; m.position.set(x, y + dy, z - 0.085); group.add(m); const h = plane(1.1, 1.1, new THREE.MeshBasicMaterial({ map: T.glow(k === 'red' ? '255,50,50' : '60,235,135'), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }), x, y + dy, z - 0.1, Math.PI); return { m, h }; }, l = { red: lamp('red', 0.155), green: lamp('green', -0.155) };
    return c => { for (const k in l) { l[k].m.material = k === c ? on[k] : off[k]; l[k].h.visible = k === c; } };
  };
  docks.forEach(d => { if (d.state === 'trailer') { trailer(d.x, 6.4); dockLight(d.x + 1.86)('green'); } else if (d.state === 'closed') dockLight(d.x + 1.86)(''); });
  const od = docks.find(d => d.state === 'open'), truck = trailer(od.x, 3.2), signal = dockLight(od.x + 1.86), lip = new THREE.Group(); let dayLight;
  { // outside, seen through the open door
    plane(44, 22, basicMap(T.yard()), od.x, 5.6, D + 26, Math.PI);
    const a = new THREE.Mesh(new THREE.PlaneGeometry(44, 27), std('#7d8286', { roughness: 0.95, emissive: '#6d7377', emissiveIntensity: 0.5 })); a.rotation.x = -Math.PI / 2; a.position.set(od.x, -1.25, D + 13.4); group.add(a);
    solid.box(M.plinth, 4, 1.25, 0.2, od.x, -0.63, D + 0.1);
    for (const sx of [-1, 1]) { solid.box(M.yellow, 0.14, 0.2, 9, od.x + sx * 1.4, -1.15, D + 6); solid.box(M.white, 0.12, 0.01, 12, od.x + sx * 2.1, -1.24, D + 6.6); solid.box(M.dark, 0.28, 0.5, 0.16, od.x + sx * 1.1, -0.35, D + 0.26); }   // wheel guides, bay lines, bumpers: they show how deep the drop is
    solid.box(M.yellow, 3.1, 0.012, 0.1, od.x, 0.006, D + 0.13);
    dayLight = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5), new THREE.MeshBasicMaterial({ map: T.glow('225,240,255'), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
    dayLight.rotation.x = -Math.PI / 2; dayLight.position.set(od.x, 0.02, D - 1.6); group.add(dayLight);
    const b = new Builder(); b.box(M.steel, 2.1, 0.015, 0.36, 0, 0, 0.18); lip.add(b.build()); lip.position.set(od.x, 0.012, D + 0.1); group.add(lip);   // the plate that bridges the gap; it drops when the truck is gone
  }
  const dock = { gone: 0, color: 'red', set(gone, color) { this.gone = gone; this.color = color; truck.position.z = D + 0.2 + gone; truck.visible = gone < 13; lip.rotation.x = Math.min(1, Math.max(0, gone - 0.25) * 5) * 1.45; dayLight.material.opacity = Math.min(1, gone / 3) * 0.4; signal(color); }, roofs(on) { for (const l of lids) l.visible = on; } };

  /* ---- roof: hidden while we look from above ---- */
  const totalD = racks.depth * 2 + racks.gap;
  roof.box(M.ceiling, W, 0.1, D, W / 2, H + 0.5, D / 2);
  for (let x = 4; x < W; x += 8) {
    roof.box(M.truss, 0.18, 0.14, D, x, H - 0.35, D / 2); roof.box(M.truss, 0.14, 0.1, D, x, H + 0.35, D / 2);
    for (let z = 0.8, i = 0; z < D; z += 1.6, i++) roof.box(M.truss, 0.06, 0.95, 0.06, x, H, z, (i % 2 ? 1 : -1) * 0.75);
  }
  for (let z = 3; z < D; z += 7) roof.cyl(M.red, 0.05, 0.05, W, W / 2, H - 0.5, z, 0, 0, Math.PI / 2, 8);
  const streakM = new THREE.MeshBasicMaterial({ map: T.streak(), transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false });
  const lampAt = (x, z, l, alongX) => {
    roof.box(M.lamp, alongX ? l : 0.16, 0.05, alongX ? 0.16 : l, x, H - 0.75, z); roof.box(M.white, alongX ? l : 0.26, 0.06, alongX ? 0.26 : l, x, H - 0.7, z);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1.5, l * 1.25), streakM); s.rotation.set(-Math.PI / 2, alongX ? Math.PI / 2 : 0, 0, 'YXZ'); s.position.set(x, 0.015, z); s.renderOrder = 2; top.add(s);
  };
  const aisleX = racks.rowsX.slice(0, -1).map((x, i) => (x + totalD + racks.rowsX[i + 1]) / 2);
  for (const x of [1.6, ...aisleX, 39.5]) for (const z of [8, 12, 16]) lampAt(x, z, 3, false);
  for (let x = 4; x < W; x += 6) for (const z of [3.4, 22.4, 28.5]) lampAt(x, z, 3, true);
  flat.box(M.skylight, W - 4, 0.9, 0.06, W / 2, H - 0.9, 0.04);

  /* ---- racks ---- */
  const solids = [], block = (kind, w, h, d, x, y, z, ry = 0) => solids.push({ kind, w, h, d, x, y, z, ry });   // everything a box or an arm may not go through; used by tools/clip.mjs
  const aabbs = [], len = racks.bays * racks.bay, Z0 = racks.z0, Z1 = Z0 + len, dmg = site.hazards.rack, ld = site.hazards.load, pallets = [];
  const reserved = new Set(site.picks.filter(p => p.bay != null).map(p => `${p.row}.${p.side}.${p.bay}.${p.slot}.0`));
  racks.rowsX.forEach((x0, row) => {
    const mid = x0 + totalD / 2; aabbs.push({ x0, x1: x0 + totalD, z0: Z0, z1: Z1 });
    for (const side of [0, 1]) {
      const xa = x0 + side * (racks.depth + racks.gap), xb = xa + racks.depth, face = side ? xb : xa, out = side ? 1 : -1;
      for (let b = 0; b <= racks.bays; b++) {
        const z = Z0 + b * racks.bay, bent = row === dmg.row && side === dmg.side && Math.abs(z - dmg.z) < 0.1;
        for (const x of [xa + 0.05, xb - 0.05]) {
          const front = Math.abs(x - face) < 0.1; if (bent && front) continue;
          solid.box(up, 0.1, H - 1.6, 0.09, x, (H - 1.6) / 2, z); block('post', 0.1, H - 1.6, 0.09, x, (H - 1.6) / 2, z); if (front) block('guard', 0.16, 0.45, 0.2, x + out * 0.06, 0.225, z); if (front) solid.box(M.yellow, 0.16, 0.45, 0.2, x + out * 0.06, 0.225, z);
        }
        for (let y = 0.8, i = 0; y < H - 1.8; y += 1.1, i++) solid.box(M.blue, racks.depth - 0.1, 0.035, 0.035, (xa + xb) / 2, y, z, 0, 0, (i % 2 ? 1 : -1) * 0.75);
      }
      for (const y of racks.levels.slice(1)) for (let b = 0; b < racks.bays; b++) for (const x of [xa + 0.05, xb - 0.05]) { solid.box(M.orange, 0.05, 0.13, racks.bay - 0.09, x, y - 0.07, Z0 + (b + 0.5) * racks.bay); block('beam', 0.05, 0.13, racks.bay - 0.09, x, y - 0.07, Z0 + (b + 0.5) * racks.bay); }
      racks.levels.forEach((y, l) => { for (let b = 0; b < racks.bays; b++) for (let s = 0; s < 3; s++) if (!reserved.has(`${row}.${side}.${b}.${s}.${l}`) && r() >= 0.07 && !(row === ld.row && side === ld.side && b === ld.bay && s === ld.slot && l === 1)) pallets.push({ x: (xa + xb) / 2, y, z: Z0 + b * racks.bay + 0.51 + s * 0.89, l }); });
    }
    const lt = std('#fff', { map: T.sign('ABCDEF'[row], { bg: '#eef1f2', fg: '#10202b', size: 190 }) });
    for (const [z, s] of [[Z0, -1], [Z1, 1]]) {   // end guards and end panels
      for (const y of [0.45, 0.16]) solid.rbox(M.yellow, totalD + 0.1, 0.14, 0.1, 0.04, mid, y, z + s * 0.3);
      for (const u of [0.05, totalD / 2, totalD - 0.05]) solid.box(M.black, 0.1, 0.6, 0.08, x0 + u, 0.3, z + s * 0.24);
      solid.box(M.white, totalD, 1.9, 0.03, mid, 2.6, z + s * 0.12); plane(0.8, 0.8, lt, mid, 2.9, z + s * 0.15, s > 0 ? 0 : Math.PI);
    }
    if (row < racks.rowsX.length - 1) {   // hanging aisle signs
      const t = std('#fff', { map: T.sign('ABCDE'[row], { bg: '#10202b', fg: site.accent, size: 210 }) });
      for (const [z, ry] of [[Z1 - 0.3, 0], [Z0 + 0.3, Math.PI]]) { plane(0.95, 0.95, t, aisleX[row], 4.1, z, ry, top); roof.box(M.steel, 0.02, H - 5.3, 0.02, aisleX[row], (H + 3.9) / 2, z); }
    }
  });
  top.add(roof.build({ cast: false }));

  { // the damaged upright: hit by a truck, bent into the aisle
    const x0 = racks.rowsX[dmg.row] + (dmg.side ? totalD : 0), out = dmg.side ? 1 : -1, b = new Builder(), x = x0 - out * 0.05, z = dmg.z, k = 0.34;
    const seg = (y0, u0, y1, u1) => { const dy = y1 - y0, du = u1 - u0; b.box(up, 0.1, Math.hypot(dy, du) + 0.04, 0.09, x + out * (u0 + u1) / 2, (y0 + y1) / 2, z, 0, 0, -out * Math.atan2(du, dy)); };
    seg(0, 0, 0.55, k); seg(0.55, k, 1.15, 0.05); seg(1.15, 0.05, 1.95, 0); seg(1.95, 0, H - 1.6, 0);
    b.box(M.yellow, 0.16, 0.45, 0.2, x + out * 0.62, 0.09, z + 0.35, 0, 0.6, 1.5);   // knocked-off protector
    const bare = std('#c9ced2', { metalness: 0.9, roughness: 0.25 }); b.box(bare, 0.104, 0.2, 0.096, x + out * (k - 0.01), 0.56, z);
    for (let i = 0; i < 9; i++) b.box(i % 2 ? bare : M.blue, 0.05 + r() * 0.06, 0.008, 0.02 + r() * 0.03, x + out * (0.3 + r() * 0.6), 0.008, z - 0.6 + r() * 1.2, 0, r() * 3);
    group.add(b.build());
  }

  const loadAt = new THREE.Vector3(racks.rowsX[ld.row] + (ld.side ? totalD : 0), racks.levels[1] + 0.55, Z0 + ld.bay * racks.bay + 0.51 + ld.slot * 0.89);
  { // a pallet pushed too far: it hangs over the beam, the load is about to slide into the aisle
    const b = new Builder(), out = ld.side ? 1 : -1, g = new THREE.Group(); palletGeo(b, M.wood, 0, 0, 0, 1.0, 0.8);
    for (let y = 0; y < 3; y++) for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) { if (y === 2 && (a === 0 || c === 1)) continue; b.box(M.box0, 0.48, 0.33, 0.39, -0.245 + a * 0.49 + y * 0.07, 0.32 + y * 0.335, -0.2 + c * 0.4, 0, y * 0.06); }
    b.box(M.box0, 0.48, 0.33, 0.39, 0.5, 0.94, 0.2, 0, 0.35, -0.5);
    g.add(b.build()); g.position.set(loadAt.x - out * 0.16, racks.levels[1] + 0.07, loadAt.z); g.rotation.set(0, ld.side ? 0.12 : Math.PI + 0.12, -0.13, 'YXZ'); group.add(g);
    loadAt.x += out * 0.2;
  }

  /* ---- pallets and cartons (instanced) ---- */
  const pg = new Builder(); pg.box(M.wood, 1.0, 0.03, 0.8, 0, 0.13, 0); for (const z of [-0.34, 0, 0.34]) pg.box(M.wood, 1.0, 0.11, 0.1, 0, 0.06, z);
  const inst = new THREE.InstancedMesh(pg.build().children[0].geometry, M.wood, pallets.length), o = new THREE.Object3D(), col = new THREE.Color(), lists = [[], [], [], []];
  pallets.forEach((p, i) => {
    o.position.set(p.x, p.y, p.z); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); col.setHSL(0.09, 0.25, 0.7 + r() * 0.3); inst.setColorAt(i, col);
    const kind = r() < 0.45 ? 0 : r() < 0.5 ? 2 : r() < 0.55 ? 1 : 3, max = p.l === racks.levels.length - 1 ? 3 : 4, h = 0.28 + r() * 0.14;
    const n = Math.max(1, Math.min(max, Math.floor(1.55 / h)) - Math.floor(r() * 2.4)), tint = 0.86 + r() * 0.2, nz = r() < 0.6 ? 2 : 3;
    for (let y = 0; y < n; y++) for (let a = 0; a < 2; a++) for (let c = 0; c < nz; c++) {
      if (y === n - 1 && n > 1 && r() < 0.16) continue;
      lists[kind].push({ x: p.x - 0.245 + a * 0.49, y: p.y + 0.15 + h * (y + 0.5), z: p.z + (c - (nz - 1) / 2) * 0.8 / nz, w: 0.48, h: h - 0.008, d: 0.8 / nz - 0.012, ry: (r() - 0.5) * 0.05, rot: r() < 0.5, tint: tint * (0.95 + r() * 0.1) });
    }
  });
  inst.castShadow = inst.receiveShadow = true; group.add(inst);

  /* ---- things to pick ---- */
  const picks = {}, gold = new THREE.LineBasicMaterial({ color: site.accent });
  const target = (w, h, d, map, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std('#ffffff', { map, emissive: site.accent, emissiveIntensity: 0 })); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true;
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), gold); e.scale.setScalar(1.02); e.visible = false; m.add(e); m.userData.edge = e; group.add(m); return m;
  };
  const label = (text, w, h, x, y, z, ry) => plane(w, h, basicMap(T.sign(text, { bg: '#fff', fg: '#10202b', w: 320, h: 128, size: 96 })), x, y, z, ry);
  const brown = T.carton(0);
  for (const p of site.picks) {
    if (p.bay != null) {
      const x0 = racks.rowsX[p.row] + p.side * (racks.depth + racks.gap), cx = x0 + racks.depth / 2, z = Z0 + p.bay * racks.bay + 0.51 + p.slot * 0.89, out = p.side ? 1 : -1;
      const two = p.kg > site.lift.alone; palletGeo(solid, M.wood, cx, 0, z, 1.0, 0.8); block('pallet', 1.0, 0.145, 0.8, cx, 0.0725, z);
      for (let y = 0; y < 3; y++) for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) { if ((p.low || y === 2) && (a === 1) === (out === 1)) continue; lists[0].push({ x: cx - 0.245 + a * 0.49, y: 0.15 + 0.36 * (y + 0.5), z: z - 0.2 + c * 0.4, w: 0.48, h: 0.35, d: 0.39 }); }
      picks[p.id] = { ...p, look: new THREE.Vector3(cx + out * 0.25, 1.06, z), out: { x: out, z: 0 }, boxes: [target(two ? 0.37 : 0.46, 0.3, two ? 0.46 : 0.37, p.kg ? T.weightBox(p.kg, two) : brown, cx + out * (two ? 0.285 : 0.24), p.low ? 0.3 : 1.02, z - 0.02)] }; if (p.low) picks[p.id].look.y = 0.12;
      label(p.label, 0.5, 0.2, x0 + (p.side ? racks.depth : 0) + out * 0.03, 1.87, z, out * Math.PI / 2);
    } else if (p.shelf) {
      const x = p.shelf.x, set = ['dot', 'star', 'tri', 'square', 'tri', 'star', 'star', 'dot', 'square', 'tri', 'square', 'dot'], boxes = [], maps = {};
      for (const s of [-0.62, 0.62]) for (const z of [0.08, 0.52]) { solid.box(M.steel, 0.05, 2.2, 0.05, x + s, 1.1, z); block('shelf post', 0.05, 2.2, 0.05, x + s, 1.1, z); }
      for (let q = 0; q < 5; q++) { solid.box(M.steel, 1.3, 0.035, 0.5, x, 0.48 + q * 0.43, 0.3); block('shelf', 1.3, 0.035, 0.5, x, 0.48 + q * 0.43, 0.3); }
      set.forEach((k, i) => { const b = target(0.31, 0.3, 0.31, maps[k] ||= T.shapeBox(k), x - 0.38 + (i % 3) * 0.38, 0.65 + Math.floor(i / 3) * 0.43, 0.355); b.userData.shape = k; boxes.push(b); });
      label(p.label, 0.8, 0.32, x, 2.5, 0.06, 0); picks[p.id] = { ...p, want: 'star', out: { x: 0, z: 1 }, look: new THREE.Vector3(x, 1.3, 0.3), boxes };
    } else {
      const b = target(0.55, 0.42, 0.45, brown, p.dock.x, 0.21, p.dock.z, Math.PI / 2 - 0.12), sh = shadowBlob(0.9, 0.8); sh.position.y = -0.2; b.add(sh);
      picks[p.id] = { ...p, out: { x: Math.cos(b.rotation.y), z: -Math.sin(b.rotation.y) }, look: new THREE.Vector3(p.dock.x + 0.9, 1.0, p.dock.z), boxes: [b] };
    }
  }

  /* ---- clothes at the entrance ---- */
  const G = site.gear, gear = { look: new THREE.Vector3(G.x + 0.2, 1.1, G.z), items: [], ticks: {} }; {
    const b = new Builder(), need = [...G.hang, ...G.floor].filter(i => i.ok).map(i => i.id), hit = (it, w, h, d, x, y, z, obj, name) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()); m.visible = false; m.position.set(x, y, z); Object.assign(m.userData, { item: it.id, ok: !!it.ok, obj, home: obj.position.clone() }); group.add(m); gear.items.push(m); };
    b.rbox(M.wood, 0.03, 0.12, 1.7, 0.01, G.x + 0.035, 1.78, G.z); b.rbox(M.wood, 0.42, 0.05, 1.7, 0.015, G.x + 0.24, 0.45, G.z); for (const s of [-0.78, 0.78]) b.box(M.dark, 0.36, 0.43, 0.04, G.x + 0.22, 0.215, G.z + s);
    G.hang.forEach((it, i) => { const z = G.z + 0.56 - i * 0.56, o = makeGear(it.id); b.cyl(M.steel, 0.01, 0.01, 0.14, G.x + 0.1, 1.77, z, 0, 0, Math.PI / 2 + 0.25); o.position.set(G.x + 0.14, 1.77, z); o.rotation.y = Math.PI / 2; group.add(o); const small = it.id === 'phones'; if (!small) { const h = makeGear(it.id, true); h.position.copy(o.position); h.rotation.y = Math.PI / 2; group.add(h); } hit(it, 0.25, small ? 0.34 : 0.78, small ? 0.34 : 0.5, G.x + 0.16, small ? 1.67 : 1.36, z, o); });
    G.floor.forEach((it, i) => { const z = G.z + 0.36 - i * 0.72, o = makeGear(it.id); o.position.set(G.x + 0.26, 0.475, z); o.rotation.y = -0.35; group.add(o); hit(it, 0.42, 0.34, 0.5, G.x + 0.28, 0.62, z, o); });
    const w = 0.34; need.forEach((id, i) => { const z = G.z + ((need.length - 1) / 2 - i) * (w + 0.03); plane(w, w, basicMap(T.gearSign([id])), G.x + 0.02, 2.1, z, Math.PI / 2); const t = plane(0.15, 0.15, new THREE.MeshBasicMaterial({ map: T.sign('✓', { bg: '#17a35b', fg: '#fff', size: 200 }) }), G.x + 0.03, 2.0, z - 0.12, Math.PI / 2); t.visible = false; gear.ticks[id] = t; });
    group.add(b.build());
  }

  /* ---- emergency exit, blocked ---- */
  const hz = {}, ex = site.hazards.exit;
  solid.box(M.green, 1.25, 2.25, 0.1, ex.x, 1.12, 0.06); solid.box(M.dark, 1.4, 0.1, 0.12, ex.x, 2.3, 0.06); solid.box(M.steel, 1.0, 0.07, 0.1, ex.x, 1.05, 0.16);
  for (const s of [-1, 1]) solid.box(M.dark, 0.08, 2.3, 0.12, ex.x + s * 0.67, 1.15, 0.06);
  plane(1.1, 0.55, basicMap(T.exitSign()), ex.x, 2.85, 0.06);
  plane(2.6, 1.8, new THREE.MeshBasicMaterial({ map: T.glow('40,220,120'), transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }), ex.x, 2.85, 0.05);
  {
    const b = new Builder(); palletGeo(b, M.wood, ex.x - 0.05, 0, 0.62, 1.2, 0.8);
    for (let y = 0; y < 3; y++) for (let a = 0; a < 3; a++) for (let c = 0; c < 2; c++) if (!(y === 2 && a === 2)) b.box(a === 1 && y ? M.box1 : M.box0, 0.385, 0.4, 0.385, ex.x - 0.45 + a * 0.4, 0.35 + y * 0.41, 0.43 + c * 0.4);
    for (let i = 0; i < 4; i++) palletGeo(b, M.wood, ex.x + 1.02, i * 0.147, 0.6, 0.8, 1.0, i * 0.03);
    group.add(b.build());
  }

  /* ---- floor markings ---- */
  const line = (x0, z0, x1, z1, w = 0.1) => flat.box(M.paintY, Math.abs(x1 - x0) || w, 0.006, Math.abs(z1 - z0) || w, (x0 + x1) / 2, 0.003, (z0 + z1) / 2);
  const walk = (x0, z0, x1, z1) => flat.box(M.walk, x1 - x0, 0.003, z1 - z0, (x0 + x1) / 2, 0.0015, (z0 + z1) / 2);
  walk(0.6, 24.4, 2.6, D); walk(0.6, 19.4, 43.6, 20.4); walk(0.3, 0.6, 43.6, 2.0); walk(20.6, 24.9, 43.6, 26.7); walk(18.6, 24.4, 20.6, 26.7);
  line(0.6, 24.4, 0.6, D); line(2.6, 24.4, 2.6, D); line(0.3, 2.05, W - 0.3, 2.05); line(0.3, 20.45, W - 0.3, 20.45); line(2.6, 24.35, W - 0.3, 24.35); line(20.6, 26.75, W - 0.3, 26.75);
  for (let i = 0; i + 1 < racks.rowsX.length; i++) { const a = racks.rowsX[i] + totalD + 0.12, b = racks.rowsX[i + 1] - 0.12; line(a, Z0, a, Z1); line(b, Z0, b, Z1); }
  const zebra = (x, z0, z1) => { for (let z = z0 + 0.25; z < z1; z += 0.62) flat.box(M.paintW, 2, 0.007, 0.32, x, 0.0035, z); };
  zebra(1.6, 20.5, 24.3); zebra(8, 2.1, 4.9); zebra(19.6, 2.1, 4.9); zebra(19.6, 20.5, 24.3); for (let x = 24.9; x < 27.4; x += 0.62) flat.box(M.paintW, 0.32, 0.007, 1.8, x, 0.0036, 25.8);
  const stop = T.stopMark(), mark = (x, z, yaw) => group.add(floorDecal(stop, 1.7, 1.28, x, z, yaw, { y: 0.012 }));
  mark(1.6, 25.1, 0); mark(8, 5.95, 0); mark(19.6, 19.75, Math.PI); mark(23.5, 25.8, -Math.PI / 2);
  for (const d of docks) { const t = T.hatch(); t.repeat.set(4, 3.3); group.add(floorDecal(t, 3.6, 3.0, d.x, D - 1.55, 0, { y: 0.009, mat: { opacity: 0.75 } })); }
  group.add(flat.build({ cast: false }));

  { // stretch film on the floor near the entrance
    const f = new THREE.Group(), m = std('#dfeaf2', { transparent: true, opacity: 0.62, roughness: 0.12, side: THREE.DoubleSide, envMapIntensity: 1.6 });
    for (let i = 0; i < 5; i++) {
      const g = new THREE.PlaneGeometry(1.1, 0.34, 18, 4), a = g.attributes.position; for (let k = 0; k < a.count; k++) a.setZ(k, 0.03 + Math.abs(Math.sin(a.getX(k) * 9 + i) * 0.07) + r() * 0.03);
      g.computeVertexNormals(); const q = new THREE.Mesh(g, m); q.rotation.set(-Math.PI / 2, 0, i * 1.1 + 0.3); q.position.set((r() - 0.5) * 0.4, 0.01 + i * 0.012, (r() - 0.5) * 0.4); f.add(q);
    }
    const roll = new Builder(); roll.cyl(std('#e8eef2', { roughness: 0.15 }), 0.09, 0.09, 0.5, 0.5, 0.1, 0.25, Math.PI / 2, 0, 0.5); f.add(roll.build());
    f.position.set(site.hazards.film.x, 0, site.hazards.film.z); group.add(f); hz.film = f;
  }

  /* ---- furniture ---- */
  solid.box(M.dark, 1.2, 2.2, 0.12, 1.6, 1.1, D - 0.02); solid.box(M.glass, 0.8, 1.4, 0.14, 1.6, 1.35, D - 0.04);   // the entrance behind you
  for (const [x0, x1, n] of [[28.2, 32.2, 2], [3.2, 16.6, 6]]) { for (const y of [0.95, 0.5]) solid.rbox(M.yellow, x1 - x0, 0.12, 0.08, 0.03, (x0 + x1) / 2, y, 24.6); for (let i = 0; i <= n; i++) solid.cyl(M.yellow, 0.06, 0.06, 1.05, x0 + (x1 - x0) * i / n, 0.52, 24.6); }
  // packing desk and conveyor
  solid.rbox(M.white, 1.0, 0.06, 2.6, 0.02, 40.9, 0.95, 26.4); for (const z of [25.2, 27.6]) for (const x of [40.5, 41.3]) solid.box(M.steel, 0.06, 0.95, 0.06, x, 0.47, z);
  solid.box(M.dark, 0.05, 0.42, 0.66, 41.2, 1.42, 25.6); solid.cyl(M.dark, 0.1, 0.12, 0.2, 41.2, 1.08, 25.6); plane(0.62, 0.38, basicMap(T.screen()), 41.17, 1.42, 25.6, -Math.PI / 2);
  for (let i = 0; i < 4; i++) solid.box(i % 2 ? M.box1 : M.box0, 0.36, 0.16 + i * 0.03, 0.3, 41.15, 1.07, 26.25 + i * 0.4);
  solid.box(M.steel, 0.9, 0.12, 7, 42.9, 0.75, 29.6); for (let z = 26.2; z < 33; z += 0.2) solid.cyl(M.dark, 0.035, 0.035, 0.8, 42.9, 0.83, z, 0, 0, Math.PI / 2, 8); for (let i = 0; i < 6; i++) solid.box(i % 3 ? M.box0 : M.box1, 0.5, 0.34, 0.42, 42.9, 1.04, 26.6 + i * 1.1, 0, i * 0.15);
  // charging bay
  for (const z of [8, 11, 14]) { solid.rbox(M.white, 0.35, 1.0, 0.6, 0.04, 43.6, 1.3, z); solid.box(M.green, 0.02, 0.08, 0.2, 43.41, 1.6, z); line(39.2, z - 1.4, 43.8, z - 1.4); } line(39.2, 6.6, 39.2, 15.5); line(39.2, 15.5, 43.8, 15.5);
  // goods waiting in the staging area
  for (const [x, z, k] of [[5, 27, 0], [5, 29.2, 1], [7, 27, 0], [7, 29.2, 3], [12, 27.2, 1], [14, 27.2, 0], [14, 29.4, 0], [12, 29.4, 3], [21.6, 29.6, 0], [21.6, 31.4, 1], [29.9, 30.2, 0], [29.9, 32, 3], [38.5, 31.4, 1], [38.5, 29.8, 0]]) {
    palletGeo(solid, M.wood, x, 0, z, 1.2, 0.9); const n = 2 + Math.floor(r() * 3);
    for (let y = 0; y < n; y++) for (let a = 0; a < 3; a++) for (let c = 0; c < 2; c++) lists[k].push({ x: x - 0.4 + a * 0.4, y: 0.35 + y * 0.41, z: z - 0.22 + c * 0.44, w: 0.39, h: 0.4, d: 0.43, ry: (r() - 0.5) * 0.04, tint: 0.95 + r() * 0.1 });
  }
  for (let i = 0; i < 12; i++) palletGeo(solid, M.wood, 14.2, i * 0.147, 31.9, 1.2, 0.9, (r() - 0.5) * 0.05);
  const ext = basicMap(T.sign('▮', { bg: '#c81f27', size: 150, border: '#fff' }));
  for (const [x, z, ry] of [[10.2, 0.14, 0], [22, 0.14, 0], [36, 0.14, 0], [0.14, 27, 1], [0.14, 14, 1]]) { solid.cyl(M.red, 0.08, 0.08, 0.5, x, 1.0, z); solid.cyl(M.dark, 0.03, 0.05, 0.1, x, 1.3, z); plane(0.32, 0.32, ext, ry ? 0.03 : x, 1.85, ry ? z : 0.03, ry ? Math.PI / 2 : 0); }
  const mirrorM = new THREE.MeshStandardMaterial({ color: '#dfe8ee', metalness: 1, roughness: 0.04, envMapIntensity: 1.4 });
  for (const [x, z, ry] of [[6.2, 4.7, 0.6], [9.8, 4.7, -0.6], [17.8, 19.3, Math.PI - 0.6], [21.4, 19.3, Math.PI + 0.6]]) {   // convex mirrors at the corners
    const g = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 12, 0, 7, 0, 0.75), mirrorM); m.rotation.x = Math.PI / 2; m.position.z = -0.4;
    g.add(m, new THREE.Mesh(new THREE.TorusGeometry(0.385, 0.03, 8, 28), M.red)); g.position.set(x, 3.0, z); g.rotation.set(0.35, ry, 0, 'YXZ'); group.add(g);
  }
  const logo = std('#fff', { map: T.sign(site.logoText, { bg: '#10202b', fg: site.accent, w: 1024, h: 250, size: 190 }) }); plane(9, 2.2, logo, 36, 5.6, 0.03); plane(9, 2.2, logo, 0.03, 5.4, 12, Math.PI / 2);

  const cg = new THREE.BoxGeometry(1, 1, 1);
  lists.forEach((list, k) => {
    const im = new THREE.InstancedMesh(cg, std('#ffffff', { map: T.carton(k), roughness: k === 3 ? 0.3 : 0.85 }), list.length);
    list.forEach((c, i) => { o.position.set(c.x, c.y, c.z); o.rotation.set(0, (c.ry || 0) + (c.rot ? Math.PI : 0), 0); o.scale.set(c.w, c.h, c.d); o.updateMatrix(); im.setMatrixAt(i, o.matrix); col.setScalar(Math.min(1.1, c.tint ?? 1)); im.setColorAt(i, col); });
    im.castShadow = im.receiveShadow = true; group.add(im); for (const c of list) block('carton', c.w, c.h, c.d, c.x, c.y, c.z, c.ry || 0);
  });
  group.add(solid.build());

  /* ---- colleagues ---- */
  const packer = person(); packer.position.set(41.95, 0, 25.9); packer.rotation.y = Math.PI / 2; group.add(packer);
  const other = person({ dark: true, helmet: true }); other.position.set(36.6, 0, 13.5); other.rotation.y = -2; group.add(other);
  const helper = person({ dark: true }); helper.visible = false; helper.traverse(m => { m.castShadow = false; }); group.add(helper);   // comes to help with heavy boxes
  const parked = forklift({ load: false }); parked.position.set(41.2, 0, 11); parked.rotation.y = Math.PI / 2; group.add(parked);

  /* ---- places you can report ---- */
  const proxies = [], proxy = (id, w, h, d, x, y, z, key, dot, fine = false) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()); m.visible = false; m.position.set(x, y, z); Object.assign(m.userData, { hazard: id, key, fine, dot: new THREE.Vector3(...(dot || [x, y, z])) }); group.add(m); proxies.push(m); hz[id + 'At'] = new THREE.Vector3(x, y, z); };
  proxy('film', 1.5, 0.5, 1.5, site.hazards.film.x, 0.2, site.hazards.film.z, 'Floor');
  proxy('rack', 0.9, 2.2, 1.5, racks.rowsX[dmg.row] + (dmg.side ? totalD : 0), 1.0, dmg.z, 'Rack', [racks.rowsX[dmg.row] + (dmg.side ? totalD : 0) + (dmg.side ? 0.3 : -0.3), 1.0, dmg.z]);
  proxy('load', 1.3, 1.3, 1.3, loadAt.x, loadAt.y, loadAt.z, 'Load', [loadAt.x + (ld.side ? 0.3 : -0.3), loadAt.y, loadAt.z]);
  proxy('exit', 2.5, 2.4, 1.2, ex.x + 0.2, 1.2, 0.5, 'Exit', [ex.x - 0.2, 1.75, 0.5]);
  proxy('dock', 0.9, 1.3, 0.5, od.x + 1.86, 1.95, D - 0.1, 'Light', [od.x + 1.86, 1.48, D - 0.2]); hz.dockAt = new THREE.Vector3(od.x + 0.4, 0, D + 0.1);   // the light is what you report, the edge is where it happens
  site.fine.forEach((f, i) => { const big = f.key === 'Dock' ? 2.6 : f.key === 'Load' ? 1 : 0.7; proxy('fine' + i, big, big, big, f.x, f.y, f.z, f.key, null, true); });
  const cart = makeCart(); group.add(cart);

  for (const p of pallets) block('pallet', 1.0, 0.145, 0.8, p.x, p.y + 0.0725, p.z);
  let clock = 0; const kl = new THREE.Vector3(), kr = new THREE.Vector3();
  const live = (dt, you) => {   // your colleague at the desk types and looks up when you come near
    clock += dt; const busy = Math.sin(clock * 0.5) > -0.5; kl.set(41.33, 1.035 + (busy ? Math.abs(Math.sin(clock * 9)) * 0.018 : 0), 26.02); kr.set(41.33, 1.035 + (busy ? Math.abs(Math.sin(clock * 7.3 + 1)) * 0.018 : 0), 25.76); packer.userData.grab(kl, kr, 1);
    for (const p of [packer, other]) { const near = you && Math.hypot(you.x - p.position.x, you.z - p.position.z) < 6.5; p.userData.look(near ? you : p === packer ? desk : null); p.userData.tick(dt); }
  }, desk = new THREE.Vector3(41.17, 1.4, 25.6);
  return { live, group, top, aabbs, solids, picks, gear, helper, cart, hazards: hz, proxies, openDoor, dayLight, dock, colleagues: [packer, other] };
}
