// People and forklifts. Every actor faces -z when its rotation.y is 0.
import * as THREE from 'three';
import { Builder, std } from './kit.js';
import * as T from './textures.js';

let M;
function mats() {
  if (M) return M;
  M = {
    vest: std('#ffffff', { map: T.vest(), roughness: 0.7 }), navy: std('#22304a'), dark: std('#17191c', { roughness: 0.6 }), skin: std('#c99272', { roughness: 0.6 }), skin2: std('#7d5237', { roughness: 0.6 }),
    hair: std('#2b1d14'), boot: std('#101113'), helmet: std('#f4f6f7', { roughness: 0.35 }),
    paint: std('#0f8f96', { roughness: 0.32, metalness: 0.1 }), grey: std('#31363b', { roughness: 0.5, metalness: 0.3 }), steel: std('#8b9298', { roughness: 0.35, metalness: 0.8 }),
    rubber: std('#141517', { roughness: 0.9 }), lampOn: new THREE.MeshBasicMaterial({ color: '#fff6dc' }), red: new THREE.MeshBasicMaterial({ color: '#e5202a' }), amber: new THREE.MeshBasicMaterial({ color: '#ffa31a' }),
    wood: std('#ffffff', { map: T.wood() }), box0: std('#ffffff', { map: T.carton(0) }), box3: std('#ffffff', { map: T.carton(3), roughness: 0.32 }),
    shadow: new THREE.MeshBasicMaterial({ map: T.blob(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }),
  };
  return M;
}

export function shadowBlob(w, d) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats().shadow);
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.renderOrder = 2; return m;
}

export function person({ dark = false, seated = false, helmet = false, push = false } = {}) {
  const m = mats(), g = new THREE.Group(), skin = dark ? m.skin2 : m.skin, body = new Builder(), hip = seated ? 0 : 0.92;
  body.rbox(m.vest, 0.42, 0.56, 0.25, 0.09, 0, hip + 0.33, 0);
  body.rbox(m.navy, 0.36, 0.2, 0.23, 0.07, 0, hip + 0.02, 0);
  body.cyl(skin, 0.055, 0.06, 0.1, 0, hip + 0.65, 0);
  body.ball(skin, 0.115, 0, hip + 0.79, -0.01); body.ball(skin, 0.025, 0, hip + 0.78, -0.125, 8);
  if (helmet) { body.add(new THREE.SphereGeometry(0.135, 16, 8, 0, 7, 0, Math.PI / 2), m.helmet, 0, hip + 0.82, 0); body.cyl(m.helmet, 0.145, 0.15, 0.015, 0, hip + 0.82, -0.02); }
  else body.add(new THREE.SphereGeometry(0.124, 14, 8, 0, 7, 0, Math.PI * 0.52), m.hair, 0, hip + 0.8, 0.014, 0.28);
  g.add(body.build());
  const limb = (mat, r, len, x, y, z, end) => {
    const p = new THREE.Group(), b = new Builder(); p.position.set(x, y, z);
    b.caps(mat, r, len, 0, -len / 2, 0); end?.(b, len); p.add(b.build()); g.add(p); return p;
  };
  const hand = (b, len) => b.ball(skin, 0.05, 0, -len - 0.06, 0, 10), boot = (b, len) => b.rbox(m.boot, 0.12, 0.1, 0.27, 0.04, 0, -len - 0.04, -0.06);
  const armL = limb(m.navy, 0.055, 0.46, -0.265, hip + 0.54, 0, hand), armR = limb(m.navy, 0.055, 0.46, 0.265, hip + 0.54, 0, hand);
  let legL, legR;
  if (seated) {
    const b = new Builder();
    for (const s of [-1, 1]) { b.caps(m.navy, 0.085, 0.34, s * 0.11, -0.02, -0.22, Math.PI / 2); b.caps(m.navy, 0.07, 0.32, s * 0.11, -0.24, -0.46); b.rbox(m.boot, 0.11, 0.09, 0.25, 0.03, s * 0.11, -0.45, -0.52); }
    g.add(b.build()); armL.rotation.x = 1.0; armR.rotation.x = 1.15;
  } else {
    legL = limb(m.navy, 0.08, 0.72, -0.1, hip - 0.03, 0, boot); legR = limb(m.navy, 0.08, 0.72, 0.1, hip - 0.03, 0, boot);
    g.add(shadowBlob(0.9, 0.8));
  }
  g.userData = {
    phase: 0, arms(x) { armL.rotation.x = armR.rotation.x = x; },
    walk(dt, speed) { if (!legL) return; this.phase += dt * speed * 3.6; const a = Math.sin(this.phase) * Math.min(1, speed) * 0.55; legL.rotation.x = a; legR.rotation.x = -a; if (push) { armL.rotation.x = armR.rotation.x = 1.05; return; } armL.rotation.x = -a * 0.8; armR.rotation.x = a * 0.8; },
    wave(t) { armR.rotation.x = 0.2; armR.rotation.z = 2.5 + Math.sin(t * 7) * 0.3; },
    rest() { armR.rotation.z = 0; armR.rotation.x = seated ? 1.15 : 0; },
  };
  return g;
}

// Clothes at the entrance. Hanging things: origin = the hook. Things on the bench: origin = middle, on the bench; toes point to +x.
export function gear(id) {
  const b = new Builder(), m = mats();
  const cut = (mat, pts, depth) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.02, bevelSegments: 2 }); g.translate(0, 0, -depth / 2); b.add(g, mat); };
  if (id === 'vest' || id === 'coat') {
    b.caps(m.steel, 0.006, 0.36, 0, -0.08, 0, 0, 0, Math.PI / 2); b.cyl(m.steel, 0.005, 0.005, 0.09, 0, -0.04, 0);
    const half = id === 'vest' ? [[0, -0.27], [0.07, -0.09], [0.13, -0.08], [0.2, -0.13], [0.175, -0.27], [0.215, -0.4], [0.21, -0.74]] : [[0, -0.15], [0.07, -0.07], [0.13, -0.08], [0.22, -0.14], [0.31, -0.62], [0.235, -0.64], [0.195, -0.36], [0.2, -0.76]];
    const all = [...half, ...half.slice(1).reverse().map(([x, y]) => [-x, y])];
    if (id === 'vest') { const y = std('#d9f014', { roughness: 0.75, emissive: '#7d8c00', emissiveIntensity: 0.35 }), s = std('#e9edf0', { roughness: 0.3, metalness: 0.35 }); cut(y, all, 0.05); for (const h of [-0.48, -0.6]) b.box(s, 0.43, 0.05, 0.104, 0, h, 0); for (const x of [-0.125, 0.125]) b.box(s, 0.045, 0.34, 0.1, x, -0.29, 0); b.box(m.dark, 0.008, 0.47, 0.1, 0, -0.505, 0); }
    else { const c = std('#4a4f58', { roughness: 0.95 }); cut(c, all, 0.07); b.box(m.dark, 0.01, 0.56, 0.118, 0, -0.46, 0); b.add(new THREE.TorusGeometry(0.085, 0.035, 8, 16, Math.PI), c, 0, -0.14, -0.02, 0.5); for (const x of [-0.1, 0.1]) b.box(std('#3c4149'), 0.11, 0.14, 0.116, x, -0.62, 0); }
  }
  if (id === 'phones') { const w = std('#e9e9ec', { roughness: 0.35 }); b.add(new THREE.TorusGeometry(0.085, 0.011, 8, 22, Math.PI), w, 0, -0.085, 0); for (const s of [-1, 1]) { b.cyl(w, 0.042, 0.042, 0.03, s * 0.085, -0.12, 0, 0, 0, Math.PI / 2, 18); b.cyl(m.dark, 0.038, 0.04, 0.022, s * 0.062, -0.12, 0, 0, 0, Math.PI / 2, 18); } }
  if (id === 'boots' || id === 'sneakers') for (const z of [-0.075, 0.075]) {
    const boot = id === 'boots', up = boot ? m.dark : std('#d24a3c', { roughness: 0.8 }), sole = boot ? std('#d39a2d', { roughness: 0.8 }) : std('#f2f2ee');
    b.rbox(sole, 0.3, 0.03, 0.108, 0.013, 0.01, 0.016, z); b.rbox(up, 0.25, 0.075, 0.1, 0.035, 0.0, 0.066, z); b.rbox(boot ? m.grey : sole, 0.09, 0.06, 0.104, 0.028, 0.108, 0.056, z);
    b.rbox(up, 0.13, boot ? 0.2 : 0.1, 0.096, 0.035, -0.066, boot ? 0.15 : 0.1, z); for (let i = 0; i < (boot ? 4 : 2); i++) b.box(boot ? sole : m.dark, 0.012, 0.008, 0.06, 0.004 + (i < 2 ? 0.045 - i * 0.03 : -0.002), 0.106 + i * (boot ? 0.035 : 0.012), z);
    if (!boot) b.box(sole, 0.07, 0.012, 0.103, 0.0, 0.07, z, 0, 0, 0.6); if (boot) b.box(m.vestY ||= std('#d8e021', { roughness: 0.6 }), 0.01, 0.06, 0.04, -0.133, 0.2, z);
  }
  return b.build();
}

// The picking cart. Its origin is where the person pushing it stands; it reaches NOSE metres ahead (-z).
export const NOSE = 1.56;
export function cart() {
  const m = mats(), g = new THREE.Group(), b = new Builder();
  b.rbox(m.paint, 0.66, 0.05, 1.24, 0.02, 0, 0.2, -0.95); for (const s of [-1, 1]) { b.cyl(m.steel, 0.016, 0.016, 0.82, s * 0.3, 0.6, -0.36); b.box(m.steel, 0.02, 0.03, 1.18, s * 0.34, 0.36, -0.95); }
  b.cyl(m.dark, 0.021, 0.021, 0.64, 0, 1.0, -0.36, 0, 0, Math.PI / 2); for (const y of [0.45, 0.72]) b.cyl(m.steel, 0.01, 0.01, 0.6, 0, y, -0.36, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) b.cyl(m.steel, 0.014, 0.014, 0.3, s * 0.3, 0.35, -1.55); b.cyl(m.steel, 0.014, 0.014, 0.6, 0, 0.5, -1.55, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) for (const z of [-0.5, -1.36]) { b.cyl(m.rubber, 0.07, 0.07, 0.04, s * 0.24, 0.07, z, 0, 0, Math.PI / 2); b.box(m.steel, 0.05, 0.1, 0.05, s * 0.24, 0.14, z); }
  g.add(b.build({ cast: false }));
  const arms = new Builder(); for (const s of [-1, 1]) { glove(arms, s * 0.2, 1.01, -0.355, -s); arms.caps(m.navy, 0.045, 0.3, s * 0.24, 1.07, -0.16, 1.25, 0, 0); }
  const hands = arms.build({ cast: false }); g.add(hands);
  const sh = shadowBlob(1.0, 1.7); sh.position.z = -0.92; g.add(sh);
  // where the seven boxes go: bottom row first, then on top
  g.userData = { hands, slots: [[0, 0.225, -0.585], [0, 0.225, -0.965], [-0.16, 0.225, -1.34], [0.16, 0.225, -1.34], [0, 0.53, -1.4], [0, 0.53, -1.03], [0, 0.53, -0.62]] };
  return g;
}
function glove(b, x, y, z, thumb) { const m = mats(); b.rbox(m.dark, 0.085, 0.075, 0.1, 0.03, x, y, z); b.caps(m.dark, 0.016, 0.05, x + thumb * 0.05, y + 0.02, z - 0.01, 1.2); b.cyl(m.vestY ||= std('#d8e021', { roughness: 0.6 }), 0.05, 0.05, 0.03, x, y + 0.005, z + 0.062, Math.PI / 2); }
// Your own two hands, shown while you lift a box. Origin = middle of the box, +z = towards you.
export function hands() {
  const m = mats(), g = new THREE.Group(), part = s => { const b = new Builder(); glove(b, 0, 0, 0, -s); const o = b.build({ cast: false, receive: false }); g.add(o); return o; };
  const geo = new THREE.CylinderGeometry(0.068, 0.044, 1, 14, 1, true); geo.translate(0, 0.5, 0); geo.rotateX(Math.PI / 2);   // sleeve from the wrist (0) to the shoulder (z = 1)
  const sides = [-1, 1].map(s => { const hand = part(s), sleeve = new THREE.Mesh(geo, m.navy); sleeve.frustumCulled = false; g.add(sleeve); return { s, hand, sleeve }; });
  const z = new THREE.Vector3(0, 0, 1), a = new THREE.Vector3(), w = new THREE.Vector3(); g.visible = false;
  g.userData = {
    grip(half) { for (const { s, hand } of sides) hand.position.x = s * (half + 0.035); },
    // reach(eye, yaw): point both hands and sleeves at your own shoulders
    reachFrom(eye, yaw) {
      g.updateMatrixWorld(); for (const { s, hand, sleeve } of sides) {
        a.set(eye.x + Math.cos(yaw) * s * 0.25 + Math.sin(yaw) * 0.14, eye.y - 0.33, eye.z - Math.sin(yaw) * s * 0.25 + Math.cos(yaw) * 0.14); g.worldToLocal(a).sub(hand.position); const len = a.length(); a.normalize();
        hand.quaternion.setFromUnitVectors(z, a); w.set(0, 0.005, 0.06).applyQuaternion(hand.quaternion); sleeve.position.copy(hand.position).add(w); sleeve.quaternion.copy(hand.quaternion); sleeve.scale.z = len;
      }
    },
  }; return g;
}

export function palletGeo(b, mat, x, y, z, w = 1.2, d = 0.8, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (u, h, v, bw, bh, bd) => b.box(mat, bw, bh, bd, x + u * c + v * s, y + h, z - u * s + v * c, 0, ry);
  for (let i = 0; i < 5; i++) at(0, 0.133, -d / 2 + 0.06 + i * (d - 0.12) / 4, w, 0.022, 0.11);
  for (const v of [-d / 2 + 0.06, 0, d / 2 - 0.06]) { at(0, 0.011, v, w, 0.022, 0.1); for (const u of [-w / 2 + 0.07, 0, w / 2 - 0.07]) at(u, 0.072, v, 0.14, 0.1, 0.1); }
}

export function forklift({ load = true, blue = false } = {}) {
  const m = mats(), g = new THREE.Group(), b = new Builder();
  // chassis, counterweight, seat and steering wheel
  b.rbox(m.grey, 1.06, 0.34, 1.75, 0.08, 0, 0.36, 0.12); b.rbox(m.paint, 1.1, 0.62, 0.72, 0.16, 0, 0.74, 0.84); b.rbox(m.paint, 1.08, 0.3, 0.9, 0.08, 0, 0.62, 0.15);
  b.rbox(m.grey, 0.62, 0.05, 0.36, 0.02, 0, 1.06, 0.9); b.rbox(m.paint, 1.08, 0.42, 0.16, 0.06, 0, 0.6, -0.5);
  b.rbox(m.dark, 0.52, 0.14, 0.5, 0.06, 0, 0.87, 0.3); b.rbox(m.dark, 0.5, 0.6, 0.12, 0.05, 0, 1.16, 0.56, 0.14);
  b.cyl(m.dark, 0.03, 0.03, 0.5, 0, 0.95, -0.34, -0.5); b.add(new THREE.TorusGeometry(0.15, 0.018, 8, 20), m.dark, 0, 1.16, -0.23, -0.95);
  // overhead guard
  for (const s of [-1, 1]) { b.box(m.grey, 0.06, 1.42, 0.07, s * 0.49, 1.46, -0.42, 0.16); b.box(m.grey, 0.06, 1.2, 0.07, s * 0.46, 1.6, 0.78, -0.12); b.box(m.grey, 0.06, 0.06, 1.16, s * 0.47, 2.18, 0.2); }
  for (let i = 0; i < 6; i++) b.box(m.grey, 0.92, 0.035, 0.05, 0, 2.2, -0.3 + i * 0.2);
  // mast, backrest and forks
  for (const s of [-1, 1]) { b.box(m.grey, 0.09, 2.15, 0.13, s * 0.36, 1.2, -0.82); b.box(m.steel, 0.06, 2.05, 0.07, s * 0.27, 1.2, -0.86); b.cyl(m.steel, 0.03, 0.03, 1.7, s * 0.17, 1.1, -0.82); }
  for (const y of [0.3, 1.2, 2.24]) b.box(m.grey, 0.8, 0.09, 0.06, 0, y, -0.8);
  b.box(m.dark, 0.96, 0.1, 0.06, 0, 0.34, -0.93); b.box(m.dark, 0.96, 0.1, 0.06, 0, 0.72, -0.93);
  for (let i = 0; i < 5; i++) b.box(m.dark, 0.025, 0.95, 0.03, -0.4 + i * 0.2, 1.15, -0.93);
  for (const s of [-1, 1]) { b.box(m.steel, 0.12, 0.55, 0.045, s * 0.27, 0.5, -0.98); b.box(m.steel, 0.12, 0.04, 1.1, s * 0.27, 0.24, -1.52); }
  // lights
  for (const s of [-1, 1]) { b.rbox(m.grey, 0.15, 0.15, 0.1, 0.03, s * 0.44, 2.04, -0.6); b.cyl(m.lampOn, 0.055, 0.055, 0.02, s * 0.44, 2.04, -0.655, Math.PI / 2); b.box(m.red, 0.08, 0.16, 0.02, s * 0.42, 1.95, 0.9); }
  b.cyl(m.amber, 0.06, 0.07, 0.1, 0, 2.28, 0.66);
  g.add(b.build({ receive: false }));
  const wheels = [];
  for (const [x, z, r] of [[-0.47, -0.52, 0.31], [0.47, -0.52, 0.31], [-0.45, 0.86, 0.24], [0.45, 0.86, 0.24]]) {
    const w = new Builder();
    w.cyl(m.rubber, r, r, 0.2, 0, 0, 0, 0, 0, Math.PI / 2, 20); w.cyl(m.steel, r * 0.55, r * 0.55, 0.21, 0, 0, 0, 0, 0, Math.PI / 2, 12);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; w.box(m.dark, 0.22, 0.05, 0.05, 0, Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36); }
    const o = w.build({ receive: false }); o.position.set(x, r, z); o.userData.r = r; g.add(o); wheels.push(o);
  }
  const driver = person({ seated: true, dark: true, helmet: true }); driver.position.set(0, 1.0, 0.28); g.add(driver);
  if (load) {   // stacked high on purpose: it blocks the driver's view
    const l = new Builder(); palletGeo(l, m.wood, 0, 0.24, -1.52, 1.2, 0.95);
    for (let y = 0; y < 4; y++) for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) l.box(y === 3 && i === 1 ? m.box3 : m.box0, 0.385, 0.385, 0.45, -0.395 + i * 0.395, 0.58 + y * 0.39, -1.75 + k * 0.46);
    g.add(l.build({ receive: false }));
    const s2 = shadowBlob(1.9, 1.6); s2.position.z = -1.5; g.add(s2);
  }
  const sh = shadowBlob(2.1, 3.1); sh.position.z = 0.05; g.add(sh);
  if (blue) {   // the blue warning light many trucks project on the floor ahead of them
    const spot = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: T.glow('60,130,255'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    spot.rotation.x = -Math.PI / 2; spot.position.set(0, 0.02, -5.2); spot.renderOrder = 3; g.add(spot);
  }
  g.userData = { driver: driver.userData, hasLoad: load, roll(d) { for (const w of wheels) w.rotation.x -= d / w.userData.r; } };
  return g;
}
