// Everything green for the greenhouse: sky, grass, tall tomato plants, flowers in pots, trees, a windmill, and what drives around there.
import * as THREE from 'three';
import { Builder, std, rng, clamp } from './kit.js';
import { tex, canvas, glow } from './textures.js';
import { person, shadowBlob, heapGeo } from './actors.js';

const TAU = Math.PI * 2;

/* ---- pictures ---- */
export function skyPicture() {
  return tex(canvas(2048, 512, (g, w, h) => {
    const r = rng(5), q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#1f7fd6'); q.addColorStop(0.5, '#5fb0ec'); q.addColorStop(0.9, '#cfeaf8'); q.addColorStop(1, '#cfeaf8'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {   // clouds: soft balls with a flat bottom
      const x = r() * w, y = h * (0.42 + r() * 0.4), s = 22 + r() * 46, n = 7 + Math.floor(r() * 7);
      for (let k = 0; k < n; k++) { const a = x + (k - n / 2) * s * 0.62, b = y - Math.sin(Math.PI * (k + 0.5) / n) * s * 0.7 * (0.6 + r() * 0.5), c = s * (0.65 + r() * 0.5); for (const dx of [-w, 0, w]) { const p = g.createRadialGradient(a + dx, b, 0, a + dx, b, c); p.addColorStop(0, 'rgba(255,255,255,.85)'); p.addColorStop(0.5, 'rgba(255,255,255,.4)'); p.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = p; g.fillRect(a + dx - c, b - c, c * 2, c * 1.35); } }
    }
  }));
}
export function grass() {
  return tex(canvas(512, 512, (g, w, h) => {
    const r = rng(3); g.fillStyle = '#4f8a2c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, s = 30 + r() * 80, c = r() > 0.5 ? '150,180,80' : '60,100,45'; for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, s); q.addColorStop(0, `rgba(${c},.28)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x + dx - s, y + dy - s, s * 2, s * 2); } }
    for (let i = 0; i < 9000; i++) { g.strokeStyle = r() > 0.5 ? 'rgba(190,215,110,.35)' : 'rgba(40,75,30,.35)'; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 4 - 2, y - 3 - r() * 5); g.stroke(); }
    for (let i = 0; i < 34; i++) { g.fillStyle = r() > 0.4 ? '#fff' : '#ffe04a'; g.beginPath(); g.arc(r() * w, r() * h, 2, 0, 7); g.fill(); }
  }), true);
}
export function bricks() {   // the red-brown clinkers of a farmyard, in herringbone
  return tex(canvas(512, 512, (g, w) => {
    const r = rng(8), u = 32; g.fillStyle = '#6b5a4c'; g.fillRect(0, 0, w, w); const c = ['#a4664c', '#b0745a', '#96593f', '#a96d58', '#8d5745', '#b58068'];
    const one = (x, y, a, b) => { g.fillStyle = c[Math.floor(r() * 6)]; for (const dx of [-w, 0, w]) for (const dy of [-w, 0, w]) g.fillRect(x * u + dx + 1.5, y * u + dy + 1.5, a * u - 3, b * u - 3); };
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const k = (((x - y) % 4) + 4) % 4; if (k === 0) one(x, y, 2, 1); if (k === 3) one(x, y, 1, 2); }
    for (let i = 0; i < 5000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,235,215,.08)' : 'rgba(40,20,10,.1)'; g.fillRect(r() * w, r() * w, 2, 2); }
  }), true);
}
export function boards() {   // dark green boards of a shed
  return tex(canvas(256, 256, (g, w, h) => { const r = rng(6); for (let i = 0; i < 8; i++) { g.fillStyle = ['#20503a', '#235640', '#1d4a35', '#265a43'][i % 4]; g.fillRect(i * 32, 0, 32, h); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(i * 32, 0, 2.5, h); g.fillStyle = 'rgba(255,255,255,.09)'; g.fillRect(i * 32 + 3, 0, 2, h); } for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(r() * w, r() * h, 1, 10 + r() * 40); } }), true);
}
export function tomatoPlant() {   // one metre of a row of tomato plants, seen from the side; what is empty stays see-through
  const t = tex(canvas(512, 1280, (g, w, h) => {
    const r = rng(14), leaf = (x, y, s, a, c) => {   // a leaf of a tomato plant is a stem with small leaves on both sides
      g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = c[1]; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.5, -s * 0.12, s, 0); g.stroke();
      for (let k = 1; k <= 4; k++) for (const q of [-1, 1]) { const d = s * k / 4.4; g.save(); g.translate(d, -s * 0.06); g.rotate(q * (1.0 - k * 0.12)); g.fillStyle = c[(k + (q > 0 ? 1 : 0)) % 2]; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(s * 0.1, -s * 0.16, s * 0.3, -s * 0.12, s * 0.42, 0); g.bezierCurveTo(s * 0.3, s * 0.12, s * 0.1, s * 0.16, 0, 0); g.fill(); g.restore(); }
      g.fillStyle = c[0]; g.beginPath(); g.ellipse(s * 1.08, 0, s * 0.2, s * 0.11, 0, 0, 7); g.fill(); g.restore();
    };
    const tones = [['#1f5a2a', '#1a4d24'], ['#2f7a36', '#276a2f'], ['#44953f', '#3a8537'], ['#62ad4b', '#539e43']], at = () => [r() * w, 30 + r() * (h * 0.86)], wrap = (x, f) => { f(x); if (x < 120) f(x + w); if (x > w - 120) f(x - w); };
    for (let i = 0; i < 4; i++) { const x = 64 + i * 128; g.strokeStyle = '#7fa35a'; g.lineWidth = 9; g.beginPath(); g.moveTo(x, h); g.bezierCurveTo(x - 24, h * 0.7, x + 24, h * 0.4, x, 0); g.stroke(); g.strokeStyle = 'rgba(245,245,240,.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 9, h); g.lineTo(x + 9, 0); g.stroke(); }
    for (let layer = 0; layer < 4; layer++) {
      for (let i = 0; i < 74; i++) { const [x, y] = at(), s = 54 + r() * 46, a = (r() > 0.5 ? 0 : Math.PI) + (r() - 0.5) * 1.3 + (x > 256 ? 0.15 : -0.15); if (y > h * 0.7 && r() > 0.45) continue; wrap(x, q => leaf(q, y, s, a, tones[layer])); }
      if (layer === 1 || layer === 2) for (let i = 0; i < 5; i++) {   // bunches: ripe at the bottom, green higher up
        const x = 50 + r() * (w - 100), y = h * (0.46 + r() * 0.42), ripe = y > h * 0.6; g.strokeStyle = '#5d8a3c'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y - 34); g.lineTo(x, y + 50); g.stroke();
        for (let k = 0; k < 6; k++) { const a = x + (k % 2 ? 17 : -17), b = y - 24 + Math.floor(k / 2) * 30, q = g.createRadialGradient(a - 5, b - 6, 1, a, b, 18); q.addColorStop(0, ripe ? '#ff8a6b' : '#cfe08a'); q.addColorStop(0.35, ripe ? (k > 3 ? '#ef8a2c' : '#dd2c22') : '#9cc255'); q.addColorStop(1, ripe ? (k > 3 ? '#c8641a' : '#a3140f') : '#6b9437'); g.fillStyle = q; g.beginPath(); g.arc(a, b, 17, 0, 7); g.fill(); }
      }
    }
  })); t.wrapS = THREE.RepeatWrapping; return t;
}

/* ---- plants ---- */
export function cropRows(segs, r) {   // segs: one entry per metre {x, z, ry}
  const H = 2.65, P = [], N = [], U = []; const quad = (x0, z0, x1, z1, nx, nz, u0, u1) => {   // both sides, with light from above so that no side turns black
    const len = Math.hypot(nx, 0.9, nz), n = s => [s * nx / len, 0.9 / len, s * nz / len], v = [[x0, 0, z0, u0, 0], [x1, 0, z1, u1, 0], [x1, H, z1, u1, 1], [x0, H, z0, u0, 1]];
    for (const [s, order] of [[1, [0, 1, 2, 0, 2, 3]], [-1, [0, 2, 1, 0, 3, 2]]]) for (const i of order) { P.push(v[i][0], v[i][1], v[i][2]); U.push(v[i][3], v[i][4]); N.push(...n(s)); }
  };
  quad(-0.52, 0.2, 0.52, 0.2, 0, 1, 0, 1); quad(0.52, -0.2, -0.52, -0.2, 0, -1, 0.3, 1.3); for (const [x, d, u] of [[-0.28, 0.12, 0.1], [0.24, -0.1, 0.55]]) quad(x + d, 0.46, x - d, -0.46, 1, 0.2, u, u + 0.9);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ map: tomatoPlant(), alphaTest: 0.42, roughness: 0.75, envMapIntensity: 0.5 }), segs.length), o = new THREE.Object3D(), c = new THREE.Color();
  segs.forEach((s, i) => { o.position.set(s.x, 0.12, s.z); o.rotation.y = s.ry + (r() > 0.5 ? Math.PI : 0) + (r() - 0.5) * 0.08; o.scale.set(1.04, 0.93 + r() * 0.1, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setHSL(0.25, 0.05 + r() * 0.12, 0.86 + r() * 0.1)); });
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
}
const PETALS = ['#e8407c', '#f7b51b', '#9a4fd0', '#ffffff', '#ef5a2a', '#ff8fb8'];
export function flowerGeo(b, M, x, y, z, petal, ry = 0) {   // one flower in a pot, for small numbers
  b.cyl(M.pot, 0.062, 0.046, 0.1, x, y + 0.05, z, 0, 0, 0, 10); b.add(new THREE.IcosahedronGeometry(0.085, 1), M.leaf, x, y + 0.145, z);
  for (let i = 0; i < 5; i++) { const a = ry + i * TAU / 5, d = i ? 0.058 : 0; b.add(new THREE.IcosahedronGeometry(0.034, 0), petal, x + Math.cos(a) * d, y + (i ? 0.215 : 0.24), z + Math.sin(a) * d); }
}
export const flowerMats = () => ({ pot: std('#8f4a30', { roughness: 0.8 }), leaf: std('#3f8a3a', { roughness: 0.8 }), petals: PETALS.map(c => std(c, { roughness: 0.6 })) });
export function flowers(list, r) {   // many flowers in pots: {x, y, z, c: colour}, with pot: false for a flower bed
  const g = new THREE.Group(), o = new THREE.Object3D(), M = flowerMats(), col = new THREE.Color(), make = f => { const b = new Builder(); f(b); return b.build().children[0].geometry; };
  const parts = [[make(b => b.cyl(M.pot, 0.062, 0.046, 0.1, 0, 0.05, 0, 0, 0, 0, 7)), M.pot, 0], [make(b => b.add(new THREE.IcosahedronGeometry(0.09, 0), M.leaf, 0, 0.145, 0)), M.leaf, 1], [make(b => { for (let i = 0; i < 5; i++) { const a = i * TAU / 5, d = i ? 0.06 : 0; b.add(new THREE.OctahedronGeometry(0.042, 0), M.pot, Math.cos(a) * d, i ? 0.215 : 0.245, Math.sin(a) * d); } }), std('#ffffff', { roughness: 0.6 }), 2]];
  const ms = parts.map(([geo, mat]) => { const m = new THREE.InstancedMesh(geo, mat, list.length); m.receiveShadow = true; m.castShadow = false; m.frustumCulled = false; g.add(m); return m; });
  list.forEach((f, i) => { o.position.set(f.x, f.y, f.z); o.rotation.y = r() * 6; o.scale.setScalar((f.s || 1) * (0.9 + r() * 0.25)); o.updateMatrix(); for (const m of ms) m.setMatrixAt(i, o.matrix); ms[1].setColorAt(i, col.setScalar(0.8 + r() * 0.4)); ms[2].setColorAt(i, col.set(PETALS[f.c % PETALS.length])); });
  return g;
}

/* ---- outside ---- */
export function trees(list, r) {   // {x, z, s: size, bush}
  const leaf = std('#ffffff', { roughness: 0.9 }), trunk = std('#6b513c'), o = new THREE.Object3D(), col = new THREE.Color(), g = new THREE.Group();
  const ball = new THREE.IcosahedronGeometry(1, 1), p = ball.attributes.position, n = ball.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + Math.sin(v.x * 5.1 + v.y * 3.3) * 0.09 + Math.sin(v.z * 6.7 - v.y * 4.1) * 0.08; p.setXYZ(i, v.x * k, v.y * k, v.z * k); } ball.computeVertexNormals();
  const tops = new THREE.InstancedMesh(ball, leaf, list.length * 4), stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.2, 2, 7), trunk, list.length); let k = 0;
  list.forEach((t, i) => {
    const s = t.s || 1, h = t.bush ? 0.2 : 1.9 * s; o.rotation.set(0, 0, 0); o.position.set(t.x, h / 2, t.z); o.scale.set(s, t.bush ? 0.01 : h / 2 + 0.3, s); o.updateMatrix(); stems.setMatrixAt(i, o.matrix); const hue = 0.24 + r() * 0.07, l = 0.17 + r() * 0.08;
    for (const [x, y, z, q] of [[0, 0.95, 0, 1.15], [0.75, 0.45, 0.2, 0.8], [-0.65, 0.5, -0.35, 0.85], [0.05, 0.4, 0.75, 0.75]]) { o.position.set(t.x + x * s, h + y * s, t.z + z * s); o.rotation.set(r(), r() * 6, 0); o.scale.setScalar(q * s * (0.9 + r() * 0.25)); o.updateMatrix(); tops.setMatrixAt(k, o.matrix); tops.setColorAt(k++, col.setHSL(hue, 0.62, l + r() * 0.05)); }
  });
  tops.castShadow = stems.castShadow = true; tops.frustumCulled = stems.frustumCulled = false; g.add(tops, stems); return g;
}
export function windmill() {
  const g = new THREE.Group(), b = new Builder(), brick = std('#8d4a36'), green = std('#1f4d38'), white = std('#f1efe6'), dark = std('#3a3129'), s = new THREE.Group(), q = new Builder();
  b.cyl(brick, 2.6, 3.1, 4, 0, 2, 0, 0, 0, 0, 8); b.cyl(dark, 1.7, 2.5, 6.5, 0, 7.2, 0, 0, 0, 0, 8); b.cyl(white, 3.5, 3.5, 0.18, 0, 4, 0, 0, 0, 0, 16); b.add(new THREE.SphereGeometry(1.85, 10, 6, 0, TAU, 0, Math.PI / 2), green, 0, 10.4, 0); b.box(white, 0.9, 2, 0.1, 0, 1.2, 2.95); for (const y of [5.6, 8.2]) b.box(white, 0.6, 0.8, 0.1, 0, y, 2.32 - (y - 5.6) * 0.12); b.cyl(dark, 0.2, 0.2, 1.4, 0, 11, 2, Math.PI / 2); g.add(b.build({ cast: false }));
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), n = Math.sin(a); q.box(dark, 0.16, 6.6, 0.12, n * -3.3, c * 3.3, 0, 0, 0, a); q.box(white, 1.1, 5.2, 0.05, n * -3.9 + c * 0.62, c * 3.9 + n * 0.62, -0.03, 0, 0, a); for (let k = 0; k < 7; k++) q.box(dark, 1.2, 0.05, 0.08, n * -(1.4 + k * 0.82) + c * 0.6, c * (1.4 + k * 0.82) + n * 0.6, 0.02, 0, 0, a); }
  s.add(q.build({ cast: false })); s.position.set(0, 11, 2.75); s.rotation.z = 0.5; g.add(s); g.userData.sails = s; return g;
}

/* ---- what drives and hangs ---- */
const paint = () => ({ red: std('#c9382b', { roughness: 0.4 }), cream: std('#efe7d2', { roughness: 0.5 }), grey: std('#3d4449', { roughness: 0.6 }), dark: std('#1c2023', { roughness: 0.7 }), steel: std('#aab2b7', { roughness: 0.35, metalness: 0.7 }), rubber: std('#17191a', { roughness: 0.95 }), glass: std('#cfe4ee', { roughness: 0.05, transparent: true, opacity: 0.25 }), green: std('#2c8a4b', { roughness: 0.5 }), wood: std('#a9835a'), lamp: new THREE.MeshBasicMaterial({ color: '#fff6d8' }), amber: new THREE.MeshBasicMaterial({ color: '#ffa81f' }), tomato: std('#d93a26', { roughness: 0.45 }), pepper: std('#f2b01e', { roughness: 0.45 }) });
function wheelsOn(g, list, m, hub) {
  return list.map(([x, z, r, w]) => { const b = new Builder(); b.cyl(m.rubber, r, r, w, 0, 0, 0, 0, 0, Math.PI / 2, 22); b.cyl(hub, r * 0.58, r * 0.58, w + 0.02, 0, 0, 0, 0, 0, Math.PI / 2, 14); const n = Math.round(r * 24); for (let i = 0; i < n; i++) { const a = i / n * TAU; b.box(m.rubber, w, 0.05, 0.07, 0, Math.cos(a) * (r + 0.005), Math.sin(a) * (r + 0.005), a); } for (let i = 0; i < 5; i++) b.box(m.dark, w + 0.03, 0.04, 0.04, 0, Math.cos(i * 1.257) * r * 0.38, Math.sin(i * 1.257) * r * 0.38); const o = b.build({ receive: false }); o.position.set(x, r, z); o.userData.r = r; g.add(o); return o; });
}
const roller = wheels => d => { for (const w of wheels) w.rotation.x -= d / w.userData.r; };
// A trolley that rides on the heating pipes between the plants, with its platform up. The gate at the end (+x) turns on its own hinge.
export const DECK = 1.5;
export function railLift() {
  const m = paint(), y = std('#f2b705', { roughness: 0.45 }), g = new THREE.Group(), b = new Builder(), L = 1.7, W = 0.6, x0 = -L / 2, x1 = L / 2, z1 = W / 2 - 0.02;
  b.rbox(y, L, 0.14, 0.5, 0.02, 0, 0.3, 0); b.rbox(m.dark, 0.5, 0.16, 0.36, 0.02, -0.35, 0.44, 0); for (const x of [-0.6, 0.6]) for (const s of [-1, 1]) { b.cyl(m.steel, 0.085, 0.085, 0.05, x, 0.21, s * 0.25, Math.PI / 2); b.cyl(m.dark, 0.1, 0.1, 0.014, x, 0.21, s * 0.215, Math.PI / 2); }
  const h = DECK - 0.5, len = Math.hypot(1.3, h), a = Math.atan2(h, 1.3); for (const s of [-1, 1]) for (const t of [-1, 1]) b.box(m.steel, len, 0.055, 0.025, 0, 0.4 + h / 2, s * (0.2 + (t > 0 ? 0.03 : 0)), 0, 0, t * a); for (const s of [-1, 1]) b.cyl(m.dark, 0.03, 0.03, 0.1, 0, 0.4 + h / 2, s * 0.215, Math.PI / 2);
  b.rbox(y, L, 0.07, W, 0.015, 0, DECK - 0.075, 0); b.box(m.grey, L - 0.06, 0.01, W - 0.06, 0, DECK - 0.036, 0); for (let i = 0; i < 8; i++) b.box(i % 2 ? m.dark : y, 0.006, 0.072, W / 8, x1 + 0.001, DECK - 0.075, -W / 2 + (i + 0.5) * W / 8);   // striped edge on the open side
  for (const s of [-1, 1]) { for (const x of [x0 + 0.02, 0, x1 - 0.02]) b.cyl(y, 0.017, 0.017, 0.94, x, DECK + 0.43, s * z1); for (const k of [0.46, 0.9]) b.cyl(y, 0.017, 0.017, L - 0.04, 0, DECK + k, s * z1, 0, 0, Math.PI / 2); } for (const k of [0.46, 0.9]) b.cyl(y, 0.017, 0.017, W - 0.04, x0 + 0.02, DECK + k, 0, Math.PI / 2);
  b.rbox(m.green, 0.36, 0.24, 0.5, 0.03, x0 + 0.25, DECK + 0.09, 0); heapGeo(b, m.tomato, x0 + 0.25, DECK + 0.21, 0, 0.3, 0.4, 14, 0.08, 9);   // a crate of tomatoes on board
  g.add(b.build()); const d = new Builder(), w = W - 0.05, r = std('#e4352b', { roughness: 0.45 }); for (const z of [0.018, w - 0.018]) d.cyl(r, 0.017, 0.017, 0.86, 0, 0.5, z); for (const k of [0.08, 0.5, 0.92]) d.cyl(r, 0.017, 0.017, w - 0.036, 0, k, w / 2, Math.PI / 2); d.box(m.collar || std('#ffffff'), 0.012, 0.16, 0.3, 0, 0.71, w / 2);
  const gate = d.build(); gate.position.set(x1 + 0.005, DECK - 0.03, -z1); g.add(gate); g.userData.gate = gate; return g;
}
// Cones with a red and white tape around a spot where nobody should walk.
export function fenceOff(w, d) {
  const g = new THREE.Group(), b = new Builder(), o = std('#f26a1b', { roughness: 0.6 }), c = std('#f6f7f5', { roughness: 0.5 }), r = std('#d7262b', { roughness: 0.6 }), k = std('#24282b', { roughness: 0.9 }), P = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
  for (const [x, z] of P) { b.rbox(k, 0.28, 0.03, 0.28, 0.01, x, 0.015, z); b.cyl(o, 0.02, 0.1, 0.66, x, 0.36, z); b.cyl(c, 0.049, 0.066, 0.14, x, 0.4, z); b.cyl(o, 0.026, 0.026, 0.05, x, 0.71, z); }
  P.forEach(([x, z], i) => { const [u, v] = P[(i + 1) % 4], l = Math.hypot(u - x, v - z), n = Math.round(l / 0.16); for (let j = 0; j < n; j++) { const t = (j + 0.5) / n; b.box(j % 2 ? r : c, u === x ? 0.008 : l / n, 0.07, u === x ? l / n : 0.008, x + (u - x) * t, 0.66 - Math.sin(t * Math.PI) * 0.035, z + (v - z) * t); } });
  g.add(b.build()); return g;
}
export function tractor() {   // with a trailer full of vegetables; the nose points to -z, like every truck
  const m = paint(), g = new THREE.Group(), b = new Builder();
  b.rbox(m.red, 0.72, 0.55, 1.55, 0.1, 0, 1.05, -1.15); b.rbox(m.dark, 0.62, 0.4, 0.06, 0.03, 0, 1.02, -1.94); b.rbox(m.grey, 0.5, 0.34, 2.5, 0.06, 0, 0.66, -0.5); for (const s of [-1, 1]) { b.cyl(m.lamp, 0.07, 0.07, 0.03, s * 0.22, 1.12, -1.965, Math.PI / 2); b.rbox(m.red, 0.42, 0.07, 1.15, 0.03, s * 0.72, 1.62, 0.72); b.rbox(m.red, 0.42, 0.5, 0.07, 0.03, s * 0.72, 1.38, 0.17, 0.35); for (let i = 0; i < 4; i++) b.box(m.dark, 0.02, 0.2, 0.06, s * 0.365, 1.08, -1.6 + i * 0.22); }
  b.cyl(m.dark, 0.035, 0.035, 0.9, 0.24, 1.75, -0.75); b.rbox(m.dark, 0.5, 0.14, 0.5, 0.06, 0, 1.2, 0.72); b.rbox(m.dark, 0.48, 0.55, 0.1, 0.05, 0, 1.5, 0.98, 0.1); b.cyl(m.dark, 0.025, 0.025, 0.45, 0, 1.35, 0.12, -0.6); b.add(new THREE.TorusGeometry(0.18, 0.018, 8, 20), m.dark, 0, 1.52, 0.2, -0.95);
  for (const x of [-0.62, 0.62]) { for (const z of [-0.25, 1.15]) b.box(m.dark, 0.06, 1.5, 0.06, x, 2.0, z); b.box(m.glass, 0.02, 1.1, 1.3, x, 2.05, 0.45); } b.box(m.glass, 1.2, 1.1, 0.02, 0, 2.05, -0.27); b.rbox(m.cream, 1.45, 0.12, 1.75, 0.05, 0, 2.8, 0.45); b.cyl(m.amber, 0.06, 0.07, 0.12, 0.4, 2.92, 1.0); b.rbox(m.grey, 1.1, 0.1, 1.2, 0.03, 0, 1.06, 0.4);
  // trailer
  b.box(m.grey, 0.1, 0.1, 1.2, 0, 0.6, 1.95); b.box(m.wood, 1.7, 0.1, 3.3, 0, 0.82, 4.05); b.box(m.grey, 0.5, 0.14, 3.2, 0, 0.7, 4.05); for (const s of [-1, 1]) b.box(m.green, 0.05, 0.3, 3.3, s * 0.85, 1.0, 4.05); for (const s of [-1, 1]) b.box(m.green, 1.7, 0.3, 0.05, 0, 1.0, 4.05 + s * 1.65);
  for (const [z, c] of [[3.25, m.tomato], [4.85, m.pepper]]) { b.box(m.wood, 1.35, 0.06, 1.2, 0, 0.92, z); for (const s of [-1, 1]) { b.box(m.wood, 1.35, 0.72, 0.05, 0, 1.28, z + s * 0.6); b.box(m.wood, 0.05, 0.72, 1.2, s * 0.67, 1.28, z); } b.box(m.dark, 1.25, 0.04, 1.1, 0, 1.45, z); heapGeo(b, c, 0, 1.5, z, 1.2, 1.05, 44, 0.16, 5 + Math.round(z)); }
  g.add(b.build({ receive: false })); const wheels = wheelsOn(g, [[-0.72, 0.72, 0.78, 0.4], [0.72, 0.72, 0.78, 0.4], [-0.58, -1.35, 0.42, 0.26], [0.58, -1.35, 0.42, 0.26], [-0.72, 4.0, 0.36, 0.22], [0.72, 4.0, 0.36, 0.22]], m, m.cream);
  const driver = person({ seated: true, dark: true, grower: true }); driver.position.set(0, 1.33, 0.66); g.add(driver); for (const [w, d, z] of [[2.5, 4.2, -0.3], [2.5, 4.2, 4.05]]) { const s = shadowBlob(w, d); s.position.z = z; g.add(s); }
  g.userData = { driver: driver.userData, hasLoad: false, front: 2.1, rear: 5.8, roll: roller(wheels) }; return g;
}
export function tug() {   // electric tow tractor with two harvest carts; quiet, and it just fits between the plants
  const m = paint(), g = new THREE.Group(), b = new Builder();
  b.rbox(m.green, 0.92, 0.42, 1.9, 0.1, 0, 0.46, -0.3); b.rbox(m.green, 0.86, 0.5, 0.5, 0.12, 0, 0.78, -0.98); b.rbox(m.dark, 0.94, 0.14, 0.12, 0.04, 0, 0.3, -1.28); for (const s of [-1, 1]) b.cyl(m.lamp, 0.065, 0.065, 0.03, s * 0.27, 0.82, -1.235, Math.PI / 2); b.rbox(m.dark, 0.5, 0.12, 0.46, 0.05, 0, 0.74, 0.18); b.rbox(m.dark, 0.48, 0.5, 0.1, 0.05, 0, 1.02, 0.44, 0.1); b.cyl(m.dark, 0.025, 0.025, 0.5, 0, 0.98, -0.56, -0.5); b.add(new THREE.TorusGeometry(0.15, 0.018, 8, 20), m.dark, 0, 1.2, -0.44, -0.95); b.cyl(m.steel, 0.02, 0.02, 1.1, 0.4, 1.3, 0.56); b.cyl(m.amber, 0.06, 0.07, 0.12, 0.4, 1.9, 0.56);
  const list = [[-0.42, -0.85, 0.23, 0.14], [0.42, -0.85, 0.23, 0.14], [-0.42, 0.35, 0.23, 0.14], [0.42, 0.35, 0.23, 0.14]];
  for (const [c, f] of [[1.75, m.tomato], [3.5, m.pepper]]) {
    b.box(m.grey, 0.06, 0.06, 0.5, 0, 0.3, c - 0.95); b.box(m.steel, 0.92, 0.05, 1.4, 0, 0.36, c); for (const s of [-1, 1]) for (const t of [-1, 1]) { b.box(m.steel, 0.04, 1.7, 0.04, s * 0.44, 1.2, c + t * 0.68); list.push([s * 0.36, c + t * 0.5, 0.15, 0.08]); } for (const s of [-1, 1]) b.box(m.steel, 0.92, 0.04, 0.04, 0, 2.04, c + s * 0.68);
    for (let y = 0; y < 4; y++) for (const z of [-0.33, 0.33]) { const Y = 0.4 + y * 0.4; b.rbox(y % 2 ? m.dark : m.green, 0.86, 0.3, 0.6, 0.03, 0, Y + 0.15, c + z); heapGeo(b, f, 0, Y + 0.29, c + z, 0.76, 0.5, 14, 0.11, 3 + y); }
  }
  g.add(b.build({ receive: false })); const wheels = wheelsOn(g, list, m, m.steel), driver = person({ seated: true, dark: true, grower: true }); driver.position.set(0, 0.87, 0.12); g.add(driver); for (const [d, z] of [[2.6, -0.3], [4, 2.6]]) { const s = shadowBlob(1.6, d); s.position.z = z; g.add(s); }
  g.userData = { driver: driver.userData, hasLoad: false, front: 1.4, rear: 4.4, roll: roller(wheels) }; return g;
}
export function plantHoist() {   // a table full of flowers that hangs from a trolley on a rail; it moves over your head
  const m = paint(), F = flowerMats(), g = new THREE.Group(), b = new Builder(), lo = new Builder(), swing = new THREE.Group(), top = 3.16, r = rng(4);
  b.rbox(m.green, 0.62, 0.26, 0.32, 0.05, 0, 3.24, 0); b.cyl(m.grey, 0.13, 0.13, 0.34, 0.32, 3.24, 0, 0, 0, Math.PI / 2); for (const s of [-0.2, 0.2]) b.cyl(m.steel, 0.06, 0.06, 0.26, s, 3.4, 0, Math.PI / 2); b.cyl(m.amber, 0.06, 0.07, 0.1, -0.2, 3.07, 0); g.add(b.build({ receive: false }));
  const y = 2.2 - top; lo.box(m.steel, 2.0, 0.03, 1.3, 0, y, 0); for (const s of [-1, 1]) { lo.box(m.steel, 2.0, 0.09, 0.03, 0, y + 0.04, s * 0.65); lo.box(m.steel, 0.03, 0.09, 1.3, s * 1.0, y + 0.04, 0); } lo.box(m.dark, 1.96, 0.01, 1.26, 0, y + 0.02, 0);
  for (const s of [-1, 1]) for (const t of [-1, 1]) { const to = new THREE.Vector3(s * 0.95, y + 0.08, t * 0.6), l = to.length(), c = new THREE.CylinderGeometry(0.011, 0.011, l, 6); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().normalize())); lo.add(c, m.steel, to.x / 2, to.y / 2, to.z / 2); }
  for (let i = 0; i < 7; i++) for (let k = 0; k < 5; k++) flowerGeo(lo, F, -0.84 + i * 0.28, y + 0.03, -0.5 + k * 0.25, F.petals[(i + k) % 2 ? 0 : 5], r() * 6); swing.position.y = top; swing.add(lo.build({ receive: false })); g.add(swing);
  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({ map: glow('255,170,40'), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); lamp.position.set(-0.2, 3.05, 0); g.add(lamp); const s = shadowBlob(2.5, 1.8); g.add(s);
  let t = 0, was = null, v = 0, a = 0, w = 0; const nothing = () => {};
  g.userData = { hasLoad: false, front: 1.0, rear: 1.0, roll: nothing, driver: { look: nothing, rest: nothing, wave: nothing, tick(dt) { t += dt; const now = g.position.x + g.position.z, q = was === null || !(dt > 0) ? 0 : clamp((now - was) / dt, -3, 3); was = now; w += (-a * 9 - w * 0.9 - (q - v) * 0.35) * dt; v = q; a = clamp(a + w * dt, -0.12, 0.12); swing.rotation.set(0, 0, a); lamp.visible = Math.abs(q) > 0.05 && t % 0.7 < 0.4; } } };
  return g;
}
