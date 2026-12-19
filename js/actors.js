// People and forklifts. Every actor faces -z when its rotation.y is 0.
import * as THREE from 'three';
import { Builder, std, rng, clamp, twoBone } from './kit.js';
import * as T from './textures.js';

let M;
function mats() {
  if (M) return M;
  M = {
    vest: std('#ffffff', { map: T.vest(), roughness: 0.7 }), navy: std('#22304a'), dark: std('#17191c', { roughness: 0.6 }), skin: std('#c99272', { roughness: 0.6 }), skin2: std('#7d5237', { roughness: 0.6 }),
    hair: std('#2b1d14'), eye: std('#f3f1ec', { roughness: 0.4 }), lip: std('#7c3f38'), boot: std('#101113'), helmet: std('#f4f6f7', { roughness: 0.35 }),
    paint: std('#0f8f96', { roughness: 0.32, metalness: 0.1 }), grey: std('#31363b', { roughness: 0.5, metalness: 0.3 }), steel: std('#8b9298', { roughness: 0.35, metalness: 0.8 }),
    polo: std('#2f8f52', { roughness: 0.85 }), collar: std('#f1f4ee', { roughness: 0.8 }), work: std('#3a4048', { roughness: 0.9 }), nitrile: std('#2f74c4', { roughness: 0.55 }), bare: std('#b9805f', { roughness: 0.6 }), rubber: std('#141517', { roughness: 0.9 }), lampOn: new THREE.MeshBasicMaterial({ color: '#fff6dc' }), red: new THREE.MeshBasicMaterial({ color: '#e5202a' }), amber: new THREE.MeshBasicMaterial({ color: '#ffa31a' }),
    wood: std('#ffffff', { map: T.wood() }), box0: std('#ffffff', { map: T.carton(0) }), box3: std('#ffffff', { map: T.carton(3), roughness: 0.32 }),
    shadow: new THREE.MeshBasicMaterial({ map: T.blob(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }),
  };
  return M;
}

export function shadowBlob(w, d) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats().shadow);
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.renderOrder = 2; return m;
}

// A person with real knees and elbows. Feet stay where they are put down; hands go to a point you give them.
//   tick(dt)            walks by itself: looks at how far the figure was moved since the last call
//   grab(l, r, w)       hands to these two world points (w = 0 hanging .. 1 holding); bends back and knees as far as needed
//   wave(t), rest()     what the other hand does when it holds nothing
const ARM = [0.29, 0.31], LEG = [0.41, 0.415], KNEE = new THREE.Vector3(0, 0.02, -1);
//   grower: clothes of a greenhouse (company shirt with short sleeves, gloves) instead of a safety vest; cap: against the sun
export function person({ dark = false, seated = false, helmet = false, grower = false, cap = false } = {}) {
  const m = mats(), g = new THREE.Group(), skin = dark ? m.skin2 : m.skin, body = new Builder(), hip = seated ? 0 : 0.92, shirt = grower ? m.polo : m.navy, legsOf = grower ? m.work : m.navy;
  body.rbox(grower ? m.polo : m.vest, 0.42, 0.56, 0.25, 0.09, 0, 0.33, 0); body.rbox(legsOf, 0.36, 0.2, 0.23, 0.07, 0, 0.02, 0); if (grower) { body.add(new THREE.TorusGeometry(0.068, 0.016, 8, 18), m.collar, 0, 0.6, 0, Math.PI / 2); body.box(m.collar, 0.028, 0.13, 0.008, 0, 0.5, -0.1255); body.box(m.collar, 0.07, 0.045, 0.006, -0.1, 0.45, -0.1255); }
  body.cyl(skin, 0.055, 0.06, 0.12, 0, 0.65, 0); const face = new Builder(); face.ball(skin, 0.115, 0, 0.11, -0.01); face.ball(skin, 0.02, 0, 0.1, -0.125, 8); for (const x of [-1, 1]) { face.ball(m.eye, 0.0165, x * 0.041, 0.128, -0.103, 10); face.ball(m.hair, 0.0105, x * 0.041, 0.128, -0.1165, 8); face.rbox(m.hair, 0.044, 0.009, 0.014, 0.004, x * 0.042, 0.16, -0.108); face.ball(skin, 0.026, x * 0.112, 0.108, 0.004, 8); } face.add(new THREE.TorusGeometry(0.034, 0.0042, 6, 12, 1.7), m.lip, 0, 0.087, -0.112, 0, 0, Math.PI + 0.72);
  for (const x of [-1, 1]) body.ball(shirt, 0.072, x * 0.235, 0.545, 0, 12);   // shoulders
  if (helmet) { face.add(new THREE.SphereGeometry(0.135, 16, 8, 0, 7, 0, Math.PI / 2), m.helmet, 0, 0.14, 0); face.cyl(m.helmet, 0.145, 0.15, 0.015, 0, 0.14, -0.02); }
  else face.add(new THREE.SphereGeometry(0.124, 14, 8, 0, 7, 0, Math.PI * 0.52), m.hair, 0, 0.12, 0.014, 0.28);
  if (cap) { face.add(new THREE.SphereGeometry(0.131, 16, 8, 0, 7, 0, Math.PI * 0.45), m.polo, 0, 0.135, 0.004); face.rbox(m.polo, 0.15, 0.012, 0.12, 0.006, 0, 0.165, -0.155, 0.12); }
  const torso = body.build(); torso.position.y = hip; g.add(torso); const head = face.build(); head.position.y = 0.665; head.rotation.order = 'YXZ'; torso.add(head);
  const bone = (mat, r0, r1, len, extra) => { const b = new Builder(); b.cyl(mat, r0, r1, len, 0, -len / 2, 0, 0, 0, 0, 12); b.ball(mat, r0, 0, 0, 0, 12); b.ball(mat, r1, 0, -len, 0, 10); extra?.(b, len); const o = b.build(); g.add(o); return o; };
  const arms = [-1, 1].map(x => ({ x, a: bone(shirt, 0.062, 0.052, ARM[0]), b: bone(grower ? skin : m.navy, grower ? 0.046 : 0.052, grower ? 0.036 : 0.042, ARM[1] - 0.06, (b, l) => b.rbox(grower ? m.nitrile : m.dark, 0.075, 0.12, 0.06, 0.026, 0, -l - 0.05, 0)), at: new THREE.Vector3(), from: new THREE.Vector3(), joint: new THREE.Vector3(), end: new THREE.Vector3(), over: 0 })), legs = [];
  if (seated) {
    const b = new Builder(); for (const x of [-1, 1]) { b.caps(legsOf, 0.085, 0.34, x * 0.11, -0.02, -0.22, Math.PI / 2); b.caps(legsOf, 0.07, 0.32, x * 0.11, -0.24, -0.46); b.rbox(m.boot, 0.11, 0.09, 0.25, 0.03, x * 0.11, -0.45, -0.52); } g.add(b.build());
  } else {
    for (const x of [-1, 1]) { const f = new Builder(); f.rbox(m.boot, 0.11, 0.1, 0.27, 0.04, 0, -0.04, -0.05); const foot = f.build(); g.add(foot); legs.push({ x, a: bone(legsOf, 0.088, 0.066, LEG[0]), b: bone(legsOf, 0.066, 0.05, LEG[1]), foot }); }
    g.add(shadowBlob(0.9, 0.8));
  }
  const p = { phase: 0, amp: 0, vx: 0, vz: 0, w: 0, l: new THREE.Vector3(), r: new THREE.Vector3(), waving: null, eyes: null, turn: 0, nod: 0, t: Math.abs(dark * 1.7) }, was = new THREE.Vector3(NaN), from = new THREE.Vector3(), to = new THREE.Vector3(), pole = new THREE.Vector3(), tl = new THREE.Vector3(), tr = new THREE.Vector3();
  const pose = () => {
    let crouch = 0, lean = seated ? 0.16 : 0.02 + Math.sin(p.t * 1.5) * 0.008 + p.amp * 0.05, back = 0; g.updateMatrixWorld(); tl.copy(p.l); tr.copy(p.r); if (p.w > 0) { g.worldToLocal(tl); g.worldToLocal(tr); }
    if (p.w > 0 && !seated) { const y = (tl.y + tr.y) / 2, far = Math.max(0, -(tl.z + tr.z) / 2); lean += p.w * clamp((1.16 - y) * 0.62 + (far - 0.4) * 0.9, 0, 0.75); crouch = p.w * clamp((1.02 - y) * 0.62, 0, 0.46); back = lean * 0.2 + crouch * 0.2; }
    const hy = hip - crouch - (seated ? 0 : p.amp * (0.016 + 0.016 * Math.cos(p.phase * 2))); torso.position.set(0, hy, back); torso.rotation.x = -lean; if (seated) torso.rotation.y = p.turn * 0.22; head.rotation.set(p.nod + lean * 0.7, p.turn, 0); const co = Math.cos(lean), si = Math.sin(lean);
    for (const q of arms) {
      const t = q.x < 0 ? tl : tr; from.set(q.x * 0.235, hy + 0.545 * co, back - 0.545 * si); to.set(q.x * 0.285, from.y - 0.555, from.z - 0.06 - Math.sin(p.phase) * q.x * 0.2 * p.amp); if (seated) to.set(q.x * 0.13, 0.17, -0.5);
      if (p.waving !== null && q.x > 0) to.set(0.42 + Math.sin(p.waving * 7) * 0.1, from.y + 0.4, from.z - 0.12); if (p.w > 0) to.lerp(t, p.w);
      pole.set(q.x * 0.55, -0.7, 0.6); q.over = twoBone(q.a, q.b, from, to, pole, ARM[0], ARM[1], q.joint, q.end); q.from.copy(from);
    }
    const sp = Math.hypot(p.vx, p.vz) || 1;
    for (const q of legs) {
      const f = ((p.phase + (q.x < 0 ? Math.PI : 0)) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI), stance = f < Math.PI, k = stance ? f / Math.PI : (f - Math.PI) / Math.PI, o = (stance ? 1 - 2 * k : -1 + 2 * k * k * (3 - 2 * k)) * p.stride * p.amp, up = stance ? 0 : Math.sin(k * Math.PI) * 0.11 * p.amp;
      from.set(q.x * 0.1, hy - 0.03, back); to.set(q.x * (0.11 + crouch * 0.12) + p.vx / sp * o, 0.09 + up, p.vz / sp * o); twoBone(q.a, q.b, from, to, KNEE, LEG[0], LEG[1], null, pole); q.foot.position.copy(pole); q.foot.rotation.x = stance ? 0 : -Math.sin(k * Math.PI) * 0.35 * p.amp;
    }
  };
  p.stride = 0.3; pose();
  const world = v => g.localToWorld(v.clone());
  g.userData = {
    tick(dt) {
      p.t += dt; let dx = g.position.x - was.x, dz = g.position.z - was.z, d = Math.hypot(dx, dz); if (!(d < 1.5)) d = dx = dz = 0; was.copy(g.position); const v = dt > 0 ? d / dt : 0, c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y);
      if (d > 1e-5) { const e = Math.min(1, dt * 14); p.vx += ((dx * c - dz * s) / d - p.vx) * e; p.vz += ((dx * s + dz * c) / d - p.vz) * e; p.stride = clamp(0.1 + v * 0.14, 0.12, 0.36); p.phase += Math.min(0.7, d * Math.PI / (2 * p.stride)); }
      let ty = 0, tx = 0; if (p.eyes) { pole.copy(p.eyes); g.worldToLocal(pole); pole.y -= torso.position.y + 0.8; const out = Math.hypot(pole.x, pole.z); if (out > 0.15) { ty = clamp(Math.atan2(-pole.x, -pole.z), seated ? -1.5 : -1.15, seated ? 1.5 : 1.15); tx = clamp(Math.atan2(pole.y, out), -0.9, 0.5); } } const ez = 1 - Math.exp(-dt * 6); p.turn += (ty - p.turn) * ez; p.nod += (tx - p.nod) * ez;
      p.amp += ((v > 0.12 ? 1 : 0) - p.amp) * Math.min(1, dt * 9); if (p.amp < 0.02) p.amp = 0; pose();
    },
    grab(l, r, w) { p.w = w; if (w > 0) { p.l.copy(l); p.r.copy(r); } }, look(v) { p.eyes = v ? (p.eyes || new THREE.Vector3()).copy(v) : null; }, wave(t) { p.waving = t; if (seated) pose(); }, rest() { p.waving = null; p.w = 0; pose(); },
    get over() { return p.w > 0.98 ? Math.max(arms[0].over, arms[1].over) : 0; },
    segments() { g.updateMatrixWorld(); return arms.flatMap(q => [['upper arm', world(q.from), world(q.joint), 0.05], ['forearm', world(q.joint), world(q.end), 0.045]]); },
  };
  return g;
}

// Clothes at the entrance. Hanging things: origin = the hook. Things on the bench: origin = middle, on the bench; toes point to +x.
export function gear(id, hanger = false) {   // hanger: only the hanger, it stays on its hook when you take the clothes
  const b = new Builder(), m = mats();
  const cut = (mat, pts, depth) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.02, bevelSegments: 2 }); g.translate(0, 0, -depth / 2); b.add(g, mat); };
  if (id === 'vest' || id === 'coat') {
    if (hanger) { b.caps(m.steel, 0.006, 0.36, 0, -0.08, 0, 0, 0, Math.PI / 2); b.cyl(m.steel, 0.005, 0.005, 0.09, 0, -0.04, 0); return b.build(); }
    const half = id === 'vest' ? [[0, -0.27], [0.07, -0.09], [0.13, -0.08], [0.2, -0.13], [0.175, -0.27], [0.215, -0.4], [0.21, -0.74]] : [[0, -0.15], [0.07, -0.07], [0.13, -0.08], [0.22, -0.14], [0.31, -0.62], [0.235, -0.64], [0.195, -0.36], [0.2, -0.76]];
    const all = [...half, ...half.slice(1).reverse().map(([x, y]) => [-x, y])];
    if (id === 'vest') { const y = std('#d9f014', { roughness: 0.75, emissive: '#7d8c00', emissiveIntensity: 0.35 }), s = std('#e9edf0', { roughness: 0.3, metalness: 0.35 }); cut(y, all, 0.05); for (const h of [-0.48, -0.6]) b.box(s, 0.43, 0.05, 0.104, 0, h, 0); for (const x of [-0.125, 0.125]) b.box(s, 0.045, 0.34, 0.1, x, -0.29, 0); b.box(m.dark, 0.008, 0.47, 0.1, 0, -0.505, 0); }
    else { const c = std('#4a4f58', { roughness: 0.95 }); cut(c, all, 0.07); b.box(m.dark, 0.01, 0.56, 0.118, 0, -0.46, 0); b.add(new THREE.TorusGeometry(0.085, 0.035, 8, 16, Math.PI), c, 0, -0.14, -0.02, 0.5); for (const x of [-0.1, 0.1]) b.box(std('#3c4149'), 0.11, 0.14, 0.116, x, -0.62, 0); }
  }
  if (id === 'shirt') {   // the green company shirt
    if (hanger) { b.caps(m.steel, 0.006, 0.36, 0, -0.08, 0, 0, 0, Math.PI / 2); b.cyl(m.steel, 0.005, 0.005, 0.09, 0, -0.04, 0); return b.build(); }
    const half = [[0, -0.15], [0.07, -0.075], [0.14, -0.085], [0.3, -0.25], [0.245, -0.335], [0.2, -0.28], [0.205, -0.74]]; cut(m.polo, [...half, ...half.slice(1).reverse().map(([x, y]) => [-x, y])], 0.05);
    for (const s of [-1, 1]) b.rbox(m.collar, 0.1, 0.03, 0.1, 0.01, s * 0.05, -0.115, 0, 0, 0, s * -0.75); b.box(m.collar, 0.026, 0.16, 0.098, 0, -0.23, 0); b.box(m.collar, 0.075, 0.05, 0.098, -0.1, -0.29, 0);
  }
  if (id === 'gloves') {   // a pair on a clip
    b.box(m.steel, 0.05, 0.03, 0.03, 0, -0.03, 0); for (const s of [-1, 1]) { const x = s * 0.055; b.rbox(m.nitrile, 0.072, 0.13, 0.03, 0.014, x, -0.11, s * 0.012, 0, 0, s * 0.1); b.rbox(m.nitrile, 0.084, 0.09, 0.034, 0.015, x + s * 0.012, -0.2, s * 0.012, 0, 0, s * 0.1); for (let i = 0; i < 4; i++) b.caps(m.nitrile, 0.0098, 0.062 - Math.abs(i - 1.4) * 0.01, x + s * 0.02 + (i - 1.5) * 0.0215, -0.275, s * 0.012, 0, 0, s * 0.1); b.caps(m.nitrile, 0.0105, 0.05, x - s * 0.04, -0.2, s * 0.012, 0, 0, s * -0.6); }
  }
  if (id === 'phones') { const w = std('#e9e9ec', { roughness: 0.35 }); b.add(new THREE.TorusGeometry(0.085, 0.011, 8, 22, Math.PI), w, 0, -0.085, 0); for (const s of [-1, 1]) { b.cyl(w, 0.042, 0.042, 0.03, s * 0.085, -0.12, 0, 0, 0, Math.PI / 2, 18); b.cyl(m.dark, 0.038, 0.04, 0.022, s * 0.062, -0.12, 0, 0, 0, Math.PI / 2, 18); } }
  if (id === 'muffs') { const y = std('#f2c200', { roughness: 0.4 }); b.add(new THREE.TorusGeometry(0.095, 0.013, 8, 24, Math.PI), m.dark, 0, -0.09, 0); b.add(new THREE.TorusGeometry(0.099, 0.011, 8, 20, 1.7), y, 0, -0.088, 0, 0, 0, 0.72); for (const s of [-1, 1]) { b.cyl(y, 0.052, 0.058, 0.04, s * 0.105, -0.135, 0, 0, 0, s * Math.PI / 2, 20); b.cyl(m.dark, 0.055, 0.05, 0.026, s * 0.073, -0.135, 0, 0, 0, Math.PI / 2, 20); } }
  if (id === 'scarf' && !hanger) {   // folded over the hook, two loose ends
    const r = std('#b5392f', { roughness: 0.95 }), l = std('#e9dfd0', { roughness: 0.95 });
    b.add(new THREE.TorusGeometry(0.055, 0.036, 8, 14, Math.PI), r, 0, -0.045, 0);
    for (const [x, len, tilt] of [[-0.07, 0.62, 0.05], [0.075, 0.5, -0.07]]) { b.rbox(r, 0.15, len, 0.04, 0.018, x + tilt * -0.3, -0.04 - len / 2, 0, 0, 0, tilt); for (const k of [0.3, 0.55, 0.8]) b.box(l, 0.153, 0.03, 0.043, x + tilt * (-0.3 + len * k * 0.4), -0.04 - len * k, 0, 0, 0, tilt); for (let i = 0; i < 6; i++) b.box(r, 0.011, 0.06, 0.012, x - 0.06 + i * 0.024 + tilt * 0.1, -0.06 - len, 0); }
  }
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
  const sh = shadowBlob(1.0, 1.7); sh.position.z = -0.92; g.add(sh);
  // Where the seven boxes go: [x, y, z], + x = the side you load from. The heavy one on the floor of the cart, light ones on top.
  g.userData = { slots: [[0, 0.225, -0.585], [0, 0.225, -0.965], [-0.158, 0.53, -0.565], [0, 0.53, -0.885], [0.158, 0.53, -0.565], [0, 0.225, -1.345], [0, 0.53, -1.28]] };
  return g;
}
function glove(b, x, y, z, thumb, mat) { const m = mats(); b.rbox(mat || m.dark, 0.085, 0.075, 0.1, 0.03, x, y, z); b.caps(mat || m.dark, 0.016, 0.05, x + thumb * 0.05, y + 0.02, z - 0.01, 1.2); if (mat) b.cyl(mat, 0.044, 0.047, 0.05, x, y + 0.005, z + 0.07, Math.PI / 2); else b.cyl(m.vestY ||= std('#d8e021', { roughness: 0.6 }), 0.05, 0.05, 0.03, x, y + 0.005, z + 0.062, Math.PI / 2); }
// Your own two hands, shown while you lift a box. Origin = middle of the box, +z = towards you.
export function hands(grower = false) {   // grower: bare arms, and no gloves or company shirt until you put them on
  const m = mats(), skin = m.bare, own = { hand: skin.clone(), sleeve: m.navy.clone() }, g = new THREE.Group(), part = s => { const b = new Builder(); glove(b, 0, 0, 0, -s, grower ? own.hand : null); const o = b.build({ cast: false, receive: false }); g.add(o); return o; }, tube = (r0, r1, len, mat = m.navy) => { const b = new Builder(); b.cyl(mat, r0, r1, len, 0, -len / 2, 0, 0, 0, 0, 16); b.ball(mat, r0, 0, 0, 0, 14); const o = b.build({ cast: false, receive: false }); g.add(o); return o; };
  const L1 = 0.31, L2 = 0.33, sides = [-1, 1].map(s => ({ s, hand: part(s), a: tube(0.07, 0.058, L1, grower ? own.sleeve : m.navy), b: grower ? tube(0.05, 0.038, L2, skin) : tube(0.058, 0.044, L2), from: new THREE.Vector3(), joint: new THREE.Vector3(), end: new THREE.Vector3(), over: 0 }));
  const z = new THREE.Vector3(0, 0, 1), to = new THREE.Vector3(), pole = new THREE.Vector3(), dir = new THREE.Vector3(); g.visible = false; g.traverse(o => { o.frustumCulled = false; });
  g.userData = {
    dress(gloves, shirt) { own.hand.color.copy((gloves ? m.nitrile : skin).color); own.sleeve.color.copy((shirt ? m.polo : m.navy).color); },
    // both hands to world points l and r; k = 0 just below your view .. 1 there
    pose(eye, yaw, l, r, k, bend = 0) {
      const c = Math.cos(yaw), n = Math.sin(yaw), low = 0.31 * Math.cos(bend), back = 0.05 + 0.31 * Math.sin(bend);
      for (const q of sides) {
        q.from.set(eye.x + c * q.s * 0.21 + n * back, eye.y - low, eye.z - n * q.s * 0.21 + c * back); to.copy(q.s < 0 ? l : r); dir.set(eye.x + c * q.s * 0.27 - n * 0.2, eye.y - 0.88, eye.z - n * q.s * 0.27 - c * 0.2); const ky = 1 - (1 - k) ** 2, kh = k * k; to.set(dir.x + (to.x - dir.x) * kh, dir.y + (to.y - dir.y) * ky, dir.z + (to.z - dir.z) * kh);   // up or down first, then forward: never through what is in front of the box
        pole.set(c * q.s * 0.5, -0.8, -n * q.s * 0.5); dir.copy(to).sub(q.from).normalize(); q.hand.position.copy(to); to.addScaledVector(dir, -0.055); q.over = twoBone(q.a, q.b, q.from, to, pole, L1, L2, q.joint, q.end); if (q.over) q.b.position.addScaledVector(dir, q.over);
        q.hand.quaternion.setFromUnitVectors(z, dir.copy(q.joint).sub(q.end).normalize());
      }
    },
    get over() { return Math.max(sides[0].over, sides[1].over); },
    segments() { return sides.flatMap(q => [['upper arm', q.from.clone(), q.joint.clone(), 0.05], ['forearm', q.joint.clone(), q.end.clone(), 0.042], ['hand', q.hand.position.clone(), q.hand.position.clone(), 0.04]]); },
  }; return g;
}

export function palletGeo(b, mat, x, y, z, w = 1.2, d = 0.8, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (u, h, v, bw, bh, bd) => b.box(mat, bw, bh, bd, x + u * c + v * s, y + h, z - u * s + v * c, 0, ry);
  for (let i = 0; i < 5; i++) at(0, 0.133, -d / 2 + 0.06 + i * (d - 0.12) / 4, w, 0.022, 0.11);
  for (const v of [-d / 2 + 0.06, 0, d / 2 - 0.06]) { at(0, 0.011, v, w, 0.022, 0.1); for (const u of [-w / 2 + 0.07, 0, w / 2 - 0.07]) at(u, 0.072, v, 0.14, 0.1, 0.1); }
}

export function heapGeo(b, mat, x, y, z, w, d, n, size, seed = 1, seg = 8) {   // a heap of tomatoes, potatoes, bulbs
  const r = rng(seed); for (let i = 0; i < n; i++) { const u = (r() - 0.5) * (w - size), v = (r() - 0.5) * (d - size), k = size * (0.42 + r() * 0.14), g = new THREE.SphereGeometry(k, seg, seg - 2); g.scale(1, 1.12, 1); b.add(g, mat, x + u, y + (0.5 - Math.max(Math.abs(u) / w, Math.abs(v) / d)) * size * 1.5, z + v, r() * 2, r() * 3, 0); }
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
