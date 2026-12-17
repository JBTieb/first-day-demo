// Every texture is drawn in code: nothing to download, and each customer can get their own signs.
import * as THREE from 'three';
import { rng } from './kit.js';

function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function tex(c, repeat) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
const FONT = '"Arial Narrow", "Roboto Condensed", Arial, sans-serif';

export function concrete() {
  return tex(canvas(1024, 1024, (g, w, h) => {
    const r = rng(7);
    g.fillStyle = '#a3a6a5'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {   // soft clouds; drawn 4 times around the edges so the tile repeats without seams
      const x = r() * w, y = r() * h, s = 40 + r() * 170, a = 0.03 + r() * 0.05, c = r() > 0.5 ? '255,255,250' : '70,74,78';
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
        if (x + dx < -s || x + dx > w + s || y + dy < -s || y + dy > h + s) continue;
        const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, s); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = q; g.fillRect(x + dx - s, y + dy - s, s * 2, s * 2);
      }
    }
    for (let i = 0; i < 9000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(30,34,38,.08)'; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    g.lineCap = 'round';
    for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(40,42,46,${0.03 + r() * 0.06})`; g.lineWidth = 2 + r() * 7; const x = r() * w, y = r() * h; g.beginPath(); g.arc(x, y, 100 + r() * 300, r() * 6, r() * 6 + 0.7); g.stroke(); }   // tyre marks
    g.strokeStyle = 'rgba(50,54,58,.5)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h);   // joint between floor slabs
  }), true);
}

export function panelWall() {
  return tex(canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#dfe3e4'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 64) { const q = g.createLinearGradient(x, 0, x + 64, 0); q.addColorStop(0, 'rgba(60,70,78,.34)'); q.addColorStop(0.08, 'rgba(255,255,255,.5)'); q.addColorStop(0.2, 'rgba(255,255,255,0)'); q.addColorStop(0.92, 'rgba(60,70,78,.05)'); q.addColorStop(1, 'rgba(60,70,78,.28)'); g.fillStyle = q; g.fillRect(x, 0, 64, h); }
  }), true);
}

// kind 0 brown with label, 1 white with blue print, 2 brown with arrows, 3 wrapped in stretch film
export function carton(kind) {
  return tex(canvas(256, 256, (g, w, h) => {
    const r = rng(40 + kind), base = ['#c09362', '#e6e4de', '#b1834f', '#a98c6b'][kind];
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,240,210' : '90,60,30'},.05)`; g.fillRect(r() * w, r() * h, 10 + r() * 60, 1); }
    g.fillStyle = kind === 1 ? 'rgba(190,200,210,.8)' : 'rgba(226,200,150,.75)'; g.fillRect(w * 0.43, 0, w * 0.14, h);   // tape
    if (kind === 0) { g.fillStyle = '#f7f7f3'; g.fillRect(22, 130, 84, 62); g.fillStyle = '#222'; for (let x = 28; x < 98; x += 3 + r() * 4) g.fillRect(x, 138, 1 + r() * 2, 28); g.fillRect(28, 172, 50, 4); g.fillRect(28, 180, 34, 4); }
    if (kind === 1) { g.fillStyle = '#2d6fae'; g.fillRect(0, 196, w, 22); g.beginPath(); g.arc(62, 100, 26, 0, 7); g.fill(); g.fillStyle = '#e6e4de'; g.beginPath(); g.arc(62, 100, 13, 0, 7); g.fill(); }
    if (kind === 2) { g.fillStyle = 'rgba(60,35,15,.75)'; for (const x of [170, 206]) { g.fillRect(x, 150, 8, 40); g.beginPath(); g.moveTo(x - 9, 152); g.lineTo(x + 4, 132); g.lineTo(x + 17, 152); g.fill(); } g.fillRect(160, 198, 62, 5); }
    if (kind === 3) { for (let i = 0; i < 46; i++) { g.strokeStyle = `rgba(255,255,255,${0.05 + r() * 0.16})`; g.lineWidth = 1 + r() * 4; const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + 20 - r() * 40, 170, y + 20 - r() * 40, w, y + 30 - r() * 60); g.stroke(); } }
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(255,255,255,.1)'); q.addColorStop(1, 'rgba(50,25,5,.2)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(55,32,12,.6)'; g.lineWidth = 7; g.strokeRect(0, 0, w, h);
  }));
}

export function wood() {
  return tex(canvas(256, 64, (g, w, h) => { const r = rng(3); g.fillStyle = '#b8935f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(80,50,20,${r() * 0.16})`; g.fillRect(0, r() * h, w, 1 + r() * 2); } g.strokeStyle = 'rgba(50,30,10,.4)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); }));
}
export function upright() {
  return tex(canvas(64, 128, (g, w, h) => { g.fillStyle = '#23558f'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(6,14,28,.85)'; for (const y of [18, 82]) { g.fillRect(14, y, 12, 26); g.fillRect(38, y, 12, 26); } g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, 0, 4, h); }), true);
}

export function sign(text, { bg = '#10202b', fg = '#fff', w = 256, h = 256, size = 170, border = null, sub = null } = {}) {
  return tex(canvas(w, h, g => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (border) { g.strokeStyle = border; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold ${size}px ${FONT}`; g.fillText(text, w / 2, h * (sub ? 0.42 : 0.54));
    if (sub) { g.font = `bold ${size * 0.28}px ${FONT}`; g.fillText(sub, w / 2, h * 0.82); }
  }));
}
export function exitSign() {
  return tex(canvas(512, 256, (g, w, h) => {
    g.fillStyle = '#0a8f4c'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.strokeStyle = '#fff';
    g.fillRect(330, 40, 110, 176); g.fillStyle = '#0a8f4c'; g.fillRect(344, 54, 82, 162); g.fillStyle = '#fff';
    g.beginPath(); g.arc(246, 62, 22, 0, 7); g.fill(); g.lineWidth = 24; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(236, 98); g.lineTo(214, 146); g.lineTo(252, 168); g.lineTo(238, 212); g.moveTo(214, 146); g.lineTo(176, 178); g.lineTo(140, 176); g.stroke();
    g.lineWidth = 16; g.beginPath(); g.moveTo(236, 102); g.lineTo(278, 122); g.lineTo(304, 106); g.moveTo(232, 100); g.lineTo(190, 106); g.lineTo(172, 134); g.stroke();
    g.beginPath(); g.moveTo(40, 128); g.lineTo(96, 84); g.lineTo(96, 172); g.fill();
  }));
}
// Floor marking "stop and look": two footprints behind a red bar, with an eye
export function stopMark() {
  return tex(canvas(512, 384, (g, w) => {
    g.fillStyle = '#d7262b'; g.fillRect(0, 8, w, 64);
    g.fillStyle = '#fff'; g.font = `bold 56px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STOP', w / 2, 43);
    g.fillStyle = '#ffd21f';
    for (const s of [-1, 1]) { g.save(); g.translate(w / 2 + s * 56, 236); g.rotate(s * 0.08); g.beginPath(); g.ellipse(0, -32, 32, 56, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, 66, 24, 30, 0, 0, 7); g.fill(); g.restore(); }
    for (const s of [-1, 1]) { g.save(); g.translate(w / 2 + s * 178, 220); g.scale(s, 1); g.beginPath(); g.moveTo(44, 0); g.lineTo(0, -44); g.lineTo(0, -16); g.lineTo(-44, -16); g.lineTo(-44, 16); g.lineTo(0, 16); g.lineTo(0, 44); g.fill(); g.restore(); }
  }));
}
export function hatch(a = '#d7262b', b = 'rgba(0,0,0,0)') {
  return tex(canvas(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); if (b !== 'rgba(0,0,0,0)') { g.fillStyle = b; g.fillRect(0, 0, w, h); } g.fillStyle = a; for (let i = -1; i < 2; i++) { g.beginPath(); g.moveTo(i * 128, 128); g.lineTo(i * 128 + 64, 128); g.lineTo(i * 128 + 192, 0); g.lineTo(i * 128 + 128, 0); g.fill(); } }), true);
}
export function chevrons() {
  return tex(canvas(256, 128, (g) => { g.clearRect(0, 0, 256, 128); g.fillStyle = '#ffd21f'; g.beginPath(); g.moveTo(128, 8); g.lineTo(240, 108); g.lineTo(176, 108); g.lineTo(128, 64); g.lineTo(80, 108); g.lineTo(16, 108); g.fill(); }));
}
export function blob() {
  return tex(canvas(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 4, 64, 64, 62); q.addColorStop(0, 'rgba(0,0,0,.62)'); q.addColorStop(0.55, 'rgba(0,0,0,.36)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }));
}
export function glow(rgb = '255,255,255') {
  return tex(canvas(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, `rgba(${rgb},1)`); q.addColorStop(0.4, `rgba(${rgb},.45)`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }));
}
export function streak() {   // the soft reflection of a lamp on the polished floor
  return tex(canvas(64, 256, (g) => { for (let y = 0; y < 256; y++) { const a = Math.sin(Math.PI * y / 256) ** 1.5; const q = g.createLinearGradient(0, 0, 64, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.5, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, y, 64, 1); } }));
}
export function yard() {
  return tex(canvas(1024, 512, (g, w, h) => {
    const r = rng(12), q = g.createLinearGradient(0, 0, 0, 330); q.addColorStop(0, '#8fc3ea'); q.addColorStop(1, '#eef6fa'); g.fillStyle = q; g.fillRect(0, 0, w, 330);
    for (let i = 0; i < 26; i++) { const x = r() * w, y = 40 + r() * 170, s = 40 + r() * 90; const c = g.createRadialGradient(x, y, 0, x, y, s); c.addColorStop(0, 'rgba(255,255,255,.5)'); c.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = c; g.fillRect(x - s, y - s, s * 2, s * 2); }
    g.fillStyle = '#6d8f5c'; for (let x = 0; x < w; x += 22) { g.beginPath(); g.arc(x, 322 - r() * 16, 20 + r() * 20, 0, 7); g.fill(); }
    g.fillStyle = '#767b80'; g.fillRect(0, 326, w, h); g.fillStyle = '#d8dcdf'; g.fillRect(610, 214, 280, 116); g.fillStyle = '#b9bfc4'; g.fillRect(610, 312, 280, 12); g.fillStyle = '#2b6cb0'; g.fillRect(900, 240, 74, 88); g.fillStyle = '#cfe4f2'; g.fillRect(912, 250, 50, 32); g.fillStyle = '#1c1f22'; for (const x of [650, 690, 730, 930]) { g.beginPath(); g.arc(x, 334, 15, 0, 7); g.fill(); }
  }));
}
const SHAPES = {
  star(g, s) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * 0.45 : s; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); },
  dot(g, s) { g.beginPath(); g.arc(0, 0, s * 0.82, 0, 7); g.fill(); },
  tri(g, s) { g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.95, s * 0.7); g.lineTo(-s * 0.95, s * 0.7); g.fill(); },
  square(g, s) { g.fillRect(-s * 0.75, -s * 0.75, s * 1.5, s * 1.5); },
};
export const SHAPE_COLORS = { star: '#d7262b', dot: '#2b6cb0', tri: '#0a8f4c', square: '#7a3ea1' };
export function shapeBox(shape) {
  return tex(canvas(256, 256, (g, w, h) => {
    g.fillStyle = '#c79d6c'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(60,35,12,.55)'; g.lineWidth = 8; g.strokeRect(0, 0, w, h);
    g.fillStyle = '#faf9f5'; g.fillRect(46, 46, 164, 164); g.fillStyle = SHAPE_COLORS[shape]; g.translate(128, 130); SHAPES[shape](g, 60);
  }));
}
export function weightBox(kg, heavy) {   // a carton with its weight in big figures
  const base = carton(2).image; return tex(canvas(256, 256, (g, w, h) => {
    g.drawImage(base, 0, 0, w, h); g.fillStyle = heavy ? '#ffcf1a' : '#f7f7f3'; g.fillRect(16, 22, 224, 104); g.strokeStyle = '#14181b'; g.lineWidth = 6; g.strokeRect(19, 25, 218, 98);
    g.fillStyle = '#14181b'; g.font = '800 74px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(kg + ' kg', w / 2, 78);
  }));
}
export function gearSign(ids) {   // blue 'you must wear this' signs, one under the other
  return tex(canvas(256, 256 * ids.length, (g, w) => ids.forEach((id, i) => {
    g.save(); g.translate(0, i * 256); g.fillStyle = '#f4f6f7'; g.fillRect(0, 0, w, 256); g.fillStyle = '#0b5fb0'; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#0b5fb0'; g.lineWidth = 9;
    if (id === 'vest') { g.beginPath(); for (const [x, y] of [[92, 54], [108, 54], [128, 92], [148, 54], [164, 54], [184, 70], [178, 108], [182, 202], [74, 202], [78, 108], [72, 70]]) g.lineTo(x, y); g.fill(); for (const y of [140, 170]) { g.beginPath(); g.moveTo(70, y); g.lineTo(186, y); g.stroke(); } g.beginPath(); g.moveTo(128, 92); g.lineTo(128, 204); g.lineWidth = 5; g.stroke(); }
    if (id === 'boots') { const b = (x, y) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 44, y); g.lineTo(x + 46, y + 52); g.quadraticCurveTo(x + 92, y + 58, x + 96, y + 84); g.lineTo(x + 96, y + 92); g.lineTo(x - 2, y + 92); g.closePath(); g.fill(); g.stroke(); }; g.lineWidth = 6; b(64, 58); b(88, 100); }
    g.restore();
  })));
}
export function vest() {
  return tex(canvas(128, 128, (g) => { g.fillStyle = '#e8f01c'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#e4e8ea'; g.fillRect(0, 70, 128, 16); g.fillRect(0, 34, 128, 14); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 68, 128, 2); g.fillRect(0, 86, 128, 2); }));
}
export function screen() {
  return tex(canvas(256, 160, (g) => { g.fillStyle = '#0f2a3a'; g.fillRect(0, 0, 256, 160); g.fillStyle = '#1fb58f'; g.fillRect(14, 14, 150, 18); g.fillStyle = '#35586b'; for (let i = 0; i < 6; i++) g.fillRect(14, 46 + i * 17, 120 + (i * 37) % 90, 9); g.fillStyle = '#ffd21f'; g.fillRect(190, 14, 50, 50); }));
}
