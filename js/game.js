// The walk: you push a cart along a fixed path with room to step aside, look freely, lift boxes and report what is unsafe.
// Everything is recorded for the replay.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, lerp, wrap, yawTo } from './kit.js';
import { LANGS, TEXT } from './i18n.js';
import { buildWorld } from './world.js';
import { forklift, hands as makeHands, NOSE } from './actors.js';
import { Audio } from './audio.js';
import { Replay } from './replay.js';

const params = new URLSearchParams(location.search);
const siteId = (params.get('site') || 'demo').replace(/[^a-z0-9-]/gi, '');
const site = (await import(`../sites/${siteId}.js`)).default;
const $ = s => document.querySelector(s), icon = (el, id) => el.setAttribute('href', '#i-' + id);
const WALK = 1.8, BACK = 1.2, SIDE = 1.35, EYE = 1.62, FREE = [0.45, 0.45];
const MOUSE = 0.0021, SWIPE = 0.0058;
let pc = matchMedia('(hover: hover) and (pointer: fine)').matches;   // computer or touch screen; follows what you really use

/* ---- renderer, light ---- */
const canvas = $('#scene'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio || 1, 1.75); renderer.setPixelRatio(ratio);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#cdd6da'); scene.fog = new THREE.Fog('#cdd6da', 26, 78);
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5;
scene.add(new THREE.HemisphereLight('#f2f8ff', '#8d8577', 1.25));
const sun = new THREE.DirectionalLight('#fff7ea', 1.9); sun.position.set(site.size.x / 2 + 7, 30, site.size.z / 2 + 5); sun.target.position.set(site.size.x / 2, 0, site.size.z / 2);
Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 23, bottom: -23, near: 4, far: 48 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0004; sun.castShadow = true; scene.add(sun, sun.target);
const camera = new THREE.PerspectiveCamera(70, 1, 0.08, 120); camera.rotation.order = 'YXZ';

const world = buildWorld(scene, site), audio = new Audio(), hands = makeHands(), cart = world.cart; scene.add(hands);
const boxes = Object.values(world.picks).flatMap(p => p.boxes); for (const b of boxes) b.userData.home = { p: b.position.clone(), y: b.rotation.y };

/* ---- the path ---- */
const pts = site.path.map(p => ({ ...p, s: 0 })); for (let i = 1; i < pts.length; i++) pts[i].s = pts[i - 1].s + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
const total = pts.at(-1).s, sAt = id => pts.find(p => p.id === id).s, ptAt = id => pts.find(p => p.id === id);
const seg = s => { let i = 1; while (i < pts.length - 1 && pts[i].s < s) i++; return i; };
function raw(s) { s = clamp(s, 0, total); const i = seg(s), a = pts[i - 1], b = pts[i], t = (s - a.s) / (b.s - a.s); return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) }; }
function at(s) { let x = 0, z = 0; for (let k = -2; k <= 2; k++) { const p = raw(s + k * 0.22); x += p.x / 5; z += p.z / 5; } return { x, z }; }   // rounded corners
function heading(s) { const a = raw(s - 0.25), b = raw(s + 0.85); return yawTo(b.x - a.x, b.z - a.z); }
// how far you may step aside here; a narrow spot ahead already counts for the cart
function freeAt(s) { let l = 9, r = 9; for (const k of [0, NOSE]) { const f = pts[seg(Math.min(total, s + k))].free || FREE; l = Math.min(l, f[0]); r = Math.min(r, f[1]); } return [l, r]; }
const beside = (p, h, o) => ({ x: p.x + Math.cos(h) * o, z: p.z - Math.sin(h) * o }), ahead = (p, h, d) => ({ x: p.x - Math.sin(h) * d, z: p.z - Math.cos(h) * d });

/* ---- forklifts ---- */
const trucks = [];
function makeTruck(cfg, conflict) {
  const [a, b] = cfg.route, len = Math.hypot(b[0] - a[0], b[1] - a[1]), dir = { x: (b[0] - a[0]) / len, z: (b[1] - a[1]) / len };
  const obj = forklift({ load: cfg.load !== false, blue: !!cfg.blue }); obj.traverse(o => { o.castShadow = false; }); scene.add(obj);
  const t = { id: trucks.length, cfg, obj, dir, state: 'wait', speed: 0, len, x: a[0], z: a[1], yaw: cfg.reversing ? yawTo(-dir.x, -dir.z) : yawTo(dir.x, dir.z), d: 0 };
  t.d0 = conflict ? (conflict.x - a[0]) * dir.x + (conflict.z - a[1]) * dir.z - cfg.lead / WALK * cfg.speed : 0;   // both arrive at the same moment if the walker does not stop
  trucks.push(t); return t;
}
function resetTruck(t) { t.d = t.d0; t.state = 'wait'; t.speed = 0; t.hold = false; placeTruck(t); t.obj.visible = !!t.cfg.parked; t.obj.userData.driver.rest(); }
function placeTruck(t) { const a = t.cfg.route[0]; t.x = a[0] + t.dir.x * t.d; t.z = a[1] + t.dir.z * t.d; t.obj.position.set(t.x, 0, t.z); t.obj.rotation.y = t.yaw; }
const crossings = site.crossings.map(cfg => ({ cfg, id: cfg.id, lineS: sAt(cfg.line), atS: sAt(cfg.at), truck: makeTruck(cfg, ptAt(cfg.at)) }));
const behind = { cfg: site.passBehind, atS: sAt(site.passBehind.at), truck: makeTruck({ ...site.passBehind, load: false }) };

/* ---- state ---- */
let lang = params.get('lang') || (navigator.languages || []).map(l => l.slice(0, 2)).find(l => site.languages.includes(l)) || 'nl', t = TEXT[lang];
let mode = 'menu', P, gates, gate, results, marks, rec, recT, playT, reported, boxesDone, tweens = [], usedWalk = false;
const boxesTotal = boxes.filter(b => !b.userData.shape).length + site.picks.reduce((n, p) => n + (p.count || 0), 0);

function homeBox(b) { const u = b.userData; world.group.add(b); b.position.copy(u.home.p); b.rotation.set(0, u.home.y, 0); b.visible = true; b.castShadow = true; u.edge.visible = false; b.material.emissiveIntensity = 0; u.taken = false; }
function reset() {
  P = { s: 0, o: 0, v: 0, vo: 0, hold: false, joy: 0, yaw: heading(0), pitch: -0.05, look: -9, turned: 0, bob: 0, lastStep: 0, frozen: false, min: 0, cartYaw: heading(0), dip: 0, off: null };
  lifts = {}; liftAt = null; liftBad = null; world.helper.visible = false; world.helper.userData.rest(); for (const { userData: u } of world.gear.items) { u.worn = false; u.obj.visible = true; u.obj.position.copy(u.home); u.obj.scale.setScalar(1); } for (const k in world.gear.ticks) world.gear.ticks[k].visible = false; world.gear.items.forEach(m => { const u = m.userData; u.yaw ??= u.obj.rotation.y; u.obj.rotation.y = u.yaw; });
  gates = [{ id: 'gear', s: sAt('gear'), type: 'gear', look: world.gear.look }, { id: 'film', s: sAt('film'), type: 'film' }, ...site.picks.map(p => ({ id: p.id, s: sAt(p.id), type: 'pick', pick: world.picks[p.id] })), { id: 'desk', s: total - 0.02, type: 'end' }]; gate = null;
  results = {}; marks = {}; rec = []; recT = 0; playT = 0; reported = new Set(); boxesDone = 0; tweens = []; hands.visible = false; cart.userData.hands.visible = true;
  for (const c of crossings) { Object.assign(c, { state: 'wait', stop: 0, near: false, done: false, min: 99 }); resetTruck(c.truck); }
  Object.assign(behind, { state: 'wait', min: 99, seen: false, atShelf: false }); resetTruck(behind.truck);
  for (const p of Object.values(world.picks)) p.left = p.count || 1; for (const b of boxes) { homeBox(b); b.userData.takenAt = b.userData.placedAt = 1e9; }
  world.hazards.film.visible = true; world.openDoor.position.y = 3.05; world.dayLight.visible = true; world.top.visible = true; cart.visible = true;
  for (const d of dots) d.state = ''; renderer.shadowMap.needsUpdate = true; scanner();
}
const tween = (dur, fn, end) => { tweens.push({ t: 0, dur, fn, end }); }, later = (sec, fn) => tween(sec, () => {}, fn);   // game time, not clock time
const ease = k => k * k * (3 - 2 * k);

/* ---- interface ---- */
let toastTimer, hintText = '';
function toast(title, text = '', kind = '') { const el = $('#toast'); el.className = 'on ' + kind; icon(el.querySelector('use'), kind === 'bad' ? 'no' : 'ok'); el.querySelector('b').textContent = title; el.querySelector('span').textContent = text; clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 1700 + text.length * 42); }
function hint(text, pic = '') { if (text + pic === hintText) return; hintText = text + pic; const el = $('#hint'); if (text) { el.querySelector('span').textContent = text; el.querySelector('svg').style.display = pic ? '' : 'none'; if (pic) icon(el.querySelector('use'), pic); } el.classList.toggle('on', !!text); }
function scanner() {
  const g = gates.find(g => g.type !== 'film' && g.type !== 'gear' && !g.done), end = g?.type === 'end', want = g?.pick?.want, n = want ? g.pick.count : 0;
  $('#scanLabel').textContent = t.goto; $('#scanTarget').textContent = end ? t.desk : g?.pick?.label || ''; $('#scanTarget').classList.toggle('long', end); $('#scanCount').textContent = `${boxesDone}/${boxesTotal}`;
  $('#scanItem').hidden = !want; if (want) $('#scanItem b').textContent = `${n - g.pick.left}/${n}`;
}
const TD = k => t[k + (pc ? 'D' : 'T')];
function texts() {
  t = TEXT[lang]; document.documentElement.lang = lang; document.title = t.title; document.body.classList.toggle('pc', pc); $('#siteName').textContent = site.name; $('#mTitle').textContent = t.title; $('#mIntro').textContent = t.intro; $('#mStart').textContent = t.start; $('#mMeta').textContent = `${t.minutes} · ${t.sound}`;
  for (const k of ['Walk', 'Look', 'Grab', 'Report']) { $(`#h${k} b`).textContent = t['how' + k]; $(`#h${k} small`).textContent = TD('how' + k); } $('#hReport2').textContent = t.howReport2;
  $('#hOk').textContent = t.ok; $('#chip span').textContent = t.unsafe; $('#walk span').textContent = t.hold; $('#pTitle').textContent = t.paused; $('#pOk').textContent = t.resume;
  for (const b of document.querySelectorAll('#langs button')) b.setAttribute('aria-pressed', b.dataset.l === lang); if (gates) scanner(); hintText = '?';
}
for (const l of site.languages) { const b = document.createElement('button'); b.textContent = LANGS[l]; b.dataset.l = l; b.lang = l; b.onclick = () => { lang = l; texts(); }; $('#langs').append(b); }
document.documentElement.style.setProperty('--accent', site.accent);
$('#mStart').onclick = () => { audio.start(); audio.tick(); $('#menu').hidden = true; $('#how').hidden = false; };
$('#hOk').onclick = () => { audio.start(); audio.good(); $('#how').hidden = true; lock(); begin(); };
$('#mute').onclick = () => { audio.setMuted(!audio.muted); $('#mute').classList.toggle('off', audio.muted); };
function begin() { reset(); mode = 'play'; $('#hud').hidden = false; $('#mute').hidden = false; $('#walk').classList.toggle('used', usedWalk); }
function modal(pic, title, text, then, good = false, button = t.cont) {
  mode = 'modal'; release(); hint(''); $('#toast').classList.remove('on'); unlock(); $('#modal .pic').className = good ? 'pic' : 'pic bad'; icon($('#moPic'), pic); $('#moTitle').textContent = title; $('#moText').textContent = text; $('#moOk').textContent = button; $('#modal').hidden = false; if (pc) $('#moOk').focus({ preventScroll: true });
  $('#moOk').onclick = () => { audio.tick(); $('#modal').hidden = true; if (!good) { mode = 'play'; lock(); } then?.(); };
}

/* ---- mouse: the pointer disappears and the mouse turns your head ---- */
let locked = false, wanted = false, cursor = { x: innerWidth / 2, y: innerHeight / 2 };
// Some windows refuse this (or only just after Esc). Then the visible pointer turns your head, and the next click tries again.
function lock() { if (!pc || !canvas.requestPointerLock) return; wanted = true; try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* same */ } }
function unlock() { wanted = false; if (document.pointerLockElement) document.exitPointerLock(); }
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; if (locked && !wanted) { document.exitPointerLock(); return; } document.body.classList.toggle('locked', locked); if (!locked && wanted && mode === 'play') pause(); });
function pause() { wanted = false; mode = 'pause'; release(); audio.quiet(); $('#pause').hidden = false; $('#pOk').focus({ preventScroll: true }); }
$('#pOk').onclick = () => { $('#pause').hidden = true; mode = 'play'; lock(); };
function usePc(on) { if (pc === on) return; pc = on; texts(); }
let entered = true; document.addEventListener('mouseleave', () => { entered = true; });
document.addEventListener('mousemove', e => { cursor = { x: e.clientX, y: e.clientY }; if (entered) { entered = false; return; } if (mode !== 'play' || !pc) return; look(-clamp(e.movementX, -220, 220) * MOUSE, -clamp(e.movementY, -220, 220) * MOUSE); });
function look(dy, dp) { if (mode !== 'play' || P.frozen) return; P.yaw = wrap(P.yaw + dy); P.pitch = clamp(P.pitch + dp, -1.25, 1.1); P.look = playT; P.turned += Math.abs(dy); }

/* ---- touch: one thumb walks, the other looks and taps ---- */
const walkBtn = $('#walk'); let walkPtr = null, walkX = 0, dragPtr = null, drag = null; const keys = new Set(), key = (...k) => k.some(c => keys.has(c));
function release() { walkPtr = null; dragPtr = null; keys.clear(); if (P) { P.hold = false; P.joy = 0; } walkBtn.classList.remove('held'); walkBtn.style.setProperty('--x', '0px'); }
walkBtn.addEventListener('pointerdown', e => { e.preventDefault(); walkPtr = e.pointerId; walkX = e.clientX; try { walkBtn.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } setHold(true); });
walkBtn.addEventListener('pointermove', e => { if (e.pointerId !== walkPtr) return; const d = e.clientX - walkX; P.joy = Math.abs(d) < 14 ? 0 : clamp((d - Math.sign(d) * 14) / 34, -1, 1); walkBtn.style.setProperty('--x', clamp(d, -38, 38) + 'px'); });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) walkBtn.addEventListener(n, e => { if (e.pointerId === walkPtr) { walkPtr = null; P.joy = 0; walkBtn.style.setProperty('--x', '0px'); setHold(false); } });
function setHold(on) { if (!P || (on && mode !== 'play')) return; P.hold = on; walkBtn.classList.toggle('held', on); if (on) { usedWalk = true; walkBtn.classList.add('used'); } }
canvas.addEventListener('pointerdown', e => {
  usePc(e.pointerType === 'mouse' || (e.pointerType === '' && pc)); if (mode !== 'play') return;
  if (pc) { if (e.button) return; if (locked) act(innerWidth / 2, innerHeight / 2); else { act(e.clientX, e.clientY); if (mode === 'play') lock(); } return; }
  dragPtr = e.pointerId; drag = { x: e.clientX, y: e.clientY, moved: 0, t0: performance.now() }; try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
});
canvas.addEventListener('pointermove', e => { if (e.pointerId !== dragPtr) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy); if (drag.moved < 9) return; look(-dx * SWIPE, -dy * SWIPE * 0.8); });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, e => { if (e.pointerId !== dragPtr) return; dragPtr = null; if (n === 'pointerup' && drag.moved < 12 && performance.now() - drag.t0 < 450) act(e.clientX, e.clientY); });
addEventListener('keydown', e => { if (mode !== 'play') return; if (/^(Key[WASD]|Arrow|Space|Shift)/.test(e.code)) { e.preventDefault(); if (!e.repeat) usePc(true); keys.add(e.code); if (/^Shift/.test(e.code) && !e.repeat && key('KeyW', 'ArrowUp')) { toast(t.run, '', 'bad'); audio.wrong(); } } if (e.code === 'KeyE' && !e.repeat) act(locked ? innerWidth / 2 : cursor.x, locked ? innerHeight / 2 : cursor.y); });
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', release); addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden) { release(); audio.ctx?.suspend(); } else audio.ctx?.resume(); });

/* ---- what can you check or pick up, and what are you pointing at ---- */
const dots = world.proxies.map(m => { const el = document.createElement('i'); el.innerHTML = '<svg><use href="#i-ok"/></svg>'; $('#dots').append(el); return { m, id: m.userData.hazard, el, at: m.userData.dot, state: '', x: 0, y: 0, on: false, shown: false }; });
const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), box3 = new THREE.Box3(), v3 = new THREE.Vector3(), to = new THREE.Vector3();
function behindRack(p, margin = 0.6) {   // is a rack in between?
  to.copy(p).sub(camera.position); const far = to.length(); ray.ray.set(camera.position, to.normalize());
  return world.aabbs.some(b => { box3.min.set(b.x0 + 0.1, 0, b.z0 + 0.1); box3.max.set(b.x1 - 0.1, 7, b.z1 - 0.1); const q = ray.ray.intersectBox(box3, v3); return q && q.distanceTo(camera.position) < far - margin; });
}
function placeDots() {
  for (const d of dots) {
    const far = d.at.distanceTo(camera.position); let on = mode === 'play' && !P.frozen && far < (d.id === 'film' ? 6 : 7) && !(d.id === 'film' && !world.hazards.film.visible);
    if (on) { v3.copy(d.at).project(camera); on = v3.z < 1 && Math.abs(v3.x) < 0.97 && Math.abs(v3.y) < 0.95; d.x = (v3.x + 1) / 2 * innerWidth; d.y = (1 - v3.y) / 2 * innerHeight; if (on) on = !behindRack(d.at); }
    d.on = on; if (on) d.el.style.transform = `translate(${d.x.toFixed(1)}px,${d.y.toFixed(1)}px)`; if (on !== d.shown) { d.shown = on; d.el.classList.toggle('on', on); }
    if (d.el.dataset.s !== d.state) d.el.dataset.s = d.state;
  }
}
function aim(x, y, reach) {
  const free = dots.filter(d => d.on && !d.state).map(d => ({ d, r: Math.hypot(d.x - x, d.y - y) })).sort((a, b) => a.r - b.r)[0]; if (free && free.r < reach) return { dot: free.d };
  v2.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(v2, camera);
  const list = gate?.type === 'pick' ? gate.pick.boxes.filter(b => !b.userData.taken) : gate?.type === 'gear' ? world.gear.items.filter(m => !m.userData.worn) : [], hits = ray.intersectObjects([...list, ...dots.filter(d => !d.state && d.id !== 'film' || (d.id === 'film' && !d.state && world.hazards.film.visible)).map(d => d.m)], false);
  for (const h of hits) { if (h.distance > 11) continue; const id = h.object.userData.hazard; if (!id) return { box: h.object }; const d = dots.find(d => d.id === id); if (!behindRack(h.point, 0.9)) return { dot: d }; }
  return {};
}
function act(x, y) { if (mode !== 'play' || P.frozen) return; const a = aim(x, y, pc ? 30 : 44); if (a.box) takeBox(a.box); else if (a.dot) report(a.dot.id); }
let tagged = '';
function showAim() {   // the name of what you point at (computer) or what is nearest to the middle (touch)
  let a = {}; if (mode === 'play' && !P.frozen) { if (pc) a = aim(locked ? innerWidth / 2 : cursor.x, locked ? innerHeight / 2 : cursor.y, 30); else { const d = dots.filter(d => d.on && !d.state).map(d => ({ d, r: Math.hypot(d.x - innerWidth / 2, d.y - innerHeight * 0.47) })).sort((p, q) => p.r - q.r)[0]; if (d && d.r < innerWidth * 0.36) a = { dot: d.d }; } }
  for (const d of dots) d.el.classList.toggle('aim', d === a.dot); const tag = $('#tag');
  if (gate?.pick?.want) for (const b of gate.pick.boxes) b.userData.edge.visible = b === a.box;
  const name = a.dot ? t['i' + a.dot.m.userData.key] : a.box && pc ? (a.box.userData.item ? t['g' + gearName(a.box.userData.item)] : t.iBox) : '', act = a.dot ? t.toReport : a.box?.userData.item ? t.toWear : t.toGrab;
  if (gate?.type === 'gear' && !P.frozen) for (const m of world.gear.items) { const u = m.userData; if (!u.worn) u.obj.position.x += (u.home.x + (m === a.box ? 0.07 : 0) - u.obj.position.x) * 0.25; } document.body.classList.toggle('aiming', !!name);
  if (name) { const label = name + '|' + act; if (label !== tagged) { tagged = label; tag.querySelector('b').textContent = name; tag.querySelector('span').textContent = act; } let x, y; if (a.dot?.on) { x = a.dot.x; y = a.dot.y; } else { x = locked || !pc ? innerWidth / 2 : cursor.x; y = locked || !pc ? innerHeight / 2 : cursor.y; } tag.style.transform = `translate(${clamp(x, 90, innerWidth - 90).toFixed(0)}px,${(y + 24).toFixed(0)}px)`; }
  tag.classList.toggle('on', !!name);
}
function report(id) {
  const d = dots.find(d => d.id === id); if (d.state) return; reported.add(id); d.state = d.m.userData.fine ? 'fine' : 'sent';
  if (d.m.userData.fine) { audio.tick(); toast(t['i' + d.m.userData.key], t.fine, 'calm'); return; }
  marks[id] = rec.length; audio.good();
  if (id === 'film') { toast(t.reported, t.filmDone); world.hazards.film.visible = false; gates.find(g => g.id === 'film').done = true; if (gate?.id === 'film') finishGate(); return; }
  results[id] = 'ok'; toast(t.reported, { rack: t.rRack, load: t.rLoad, exit: t.rExit, dock: t.rDock }[id]); if (id === 'dock') closeDock();
}
function closeDock() { audio.door(); tween(1.5, k => { world.openDoor.position.y = 3.05 * (1 - ease(k)); }, () => { world.dayLight.visible = false; }); }
function finishGate() { gate.done = true; gate = null; hint(''); scanner(); }

/* ---- lifting a box: step up to it, bend, lift, turn, put it on the cart ---- */
const HOLD = new THREE.Vector3(0, -0.4, -0.64), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), wp = new THREE.Vector3();
const nearest = (yaw, ref, part = Math.PI / 2) => ref + Math.round(wrap(yaw - ref) / part) * part;   // turn a box as little as possible
const width = (b, rel) => { const g = b.geometry.parameters, c = Math.abs(Math.cos(rel)), s = Math.abs(Math.sin(rel)); return (c > s ? g.width : g.depth) / 2; };
let carry = null, lifts = {}, liftAt = null, liftBad = null;   // { b, yaw, k: 0 = still on the shelf .. 1 = in your hands .. 2 = on the cart }
function takeBox(b) {
  if (b.userData.item) { wear(b); return; }
  const p = gate.pick, u = b.userData; if (p.kg && !gate.how) { openLift(b); return; } const help = gate.how === 'two' && world.helper;
  if (p.want && u.shape !== p.want) { audio.wrong(); const x = u.home.p.x; tween(0.3, k => { b.position.x = x + Math.sin(k * 25) * 0.02 * (1 - k); }); gate.wrongT = playT; return; }
  const unsafe = gate.id === 'pick5' && !reported.has('dock'), q = here(), c = b.position, dx = c.x - q.x, dz = c.z - q.z, dist = Math.hypot(dx, dz), go = Math.max(0, dist - 0.66), off = P.off = { x: 0, z: 0 }, sx = dx / dist * go, sz = dz / dist * go;
  const y0 = P.yaw, turn = wrap(yawTo(dx, dz) - y0), p0 = P.pitch, dip = clamp((1.12 - c.y) * 0.72, 0, 0.66), down = Math.atan2(c.y - (EYE - dip), 0.66) * 0.82, slot = cart.userData.slots[boxesDone];
  P.frozen = true; P.v = P.vo = 0; hint(''); audio.scan(); u.edge.visible = false; b.material.emissiveIntensity = 0; if (help) tween(0.4, k => help.userData.arms(0.85 * k));
  tween(clamp(dist / 2.5, 0.35, 1.1), k => { const e = ease(k); off.x = sx * e; off.z = sz * e; P.yaw = y0 + turn * ease(Math.min(1, k * 1.5)); P.pitch = lerp(p0, down, e); P.dip = dip * ease(clamp(k * 1.8 - 0.8, 0, 1)); hands.userData.reach = clamp(k * 2 - 1, 0, 1); if (k > 0.5 && !carry) grip(b); }, () => {
    u.taken = true; u.takenAt = rec.length; b.castShadow = false; renderer.shadowMap.needsUpdate = true; audio.grab(); const y1 = P.yaw; carry.from = b.position.clone();
    tween(help ? 0.85 : p.kg ? 0.75 : 0.5, k => { const e = ease(k); carry.k = e; if (help) help.userData.arms(0.85 + 0.45 * e); P.dip = dip * (1 - e); P.pitch = lerp(down, -0.3, e); }, unsafe ? () => stumble(b) : () => {
      const w = here(), s = beside(ahead({ x: cart.position.x, z: cart.position.z }, P.cartYaw, 0.95), P.cartYaw, 0), tx = s.x, tz = s.z, home = beside(at(P.s), heading(P.s), P.o), ty = wrap(yawTo(tx - home.x, tz - home.z) - y1), tp = -0.74;
      if (help) { const c = cart.position, cz = -Math.cos(P.cartYaw), side = Math.sign(u.home.p.x - c.x); helpGo(c.x + side * 0.88, c.z - cz * slot[2], yawTo(-side, 0), 1.1); }
      tween((help ? 0.75 : 0.5) + go * 0.14, k => { const e = ease(k); off.x = sx * (1 - e); off.z = sz * (1 - e); P.yaw = y1 + ty * e; P.pitch = lerp(-0.3, tp, ease(clamp(k * 1.6 - 0.6, 0, 1))); }, () => {
        const size = b.geometry.parameters.height / 2; carry.start = b.position.clone(); carry.qs = b.quaternion.clone(); carry.end = new THREE.Vector3(...slot); carry.end.y += size; carry.ey = nearest(b.rotation.y, P.cartYaw, Math.PI);
        const bend = clamp(1.05 - carry.end.y, 0, 0.6) * 0.12, lean = 0.46, down2 = -Math.atan2(EYE - bend - carry.end.y, -slot[2] - lean) * 0.86, fx = -Math.sin(P.cartYaw) * lean, fz = -Math.cos(P.cartYaw) * lean; tween(0.75, k => { carry.k = 1 + Math.max(k, 1e-4); const e = -slot[2] > 0.9 ? ease(Math.min(1, k * 1.6)) : ease(clamp((k - 0.45) / 0.55, 0, 1)); off.x = fx * e; off.z = fz * e; P.pitch = lerp(tp, down2, e); P.dip = bend * ease(clamp(k * 2 - 0.7, 0, 1)); }, () => {
          cart.attach(b); b.position.copy(carry.end); b.rotation.set(0, carry.ey - P.cartYaw, 0); u.slot = { p: b.position.clone(), y: b.rotation.y }; u.placedAt = rec.length; audio.thud(); if (help) helpLeave(); boxesDone++; p.left--; carry = null; scanner();
          const y2 = P.yaw, last = p.left === 0, aimAt = last ? heading(P.s) : yawTo(p.look.x - home.x, p.look.z - home.z), back = wrap(aimAt - y2), p2 = P.pitch, up = last ? -0.06 : pitchTo(p.look); if (last) finishGate();
          tween(0.42, k => { const e = ease(k); P.yaw = y2 + back * e; P.pitch = lerp(p2, up, e); P.dip = bend * (1 - e); off.x = fx * (1 - e); off.z = fz * (1 - e); hands.userData.reach = 1 - clamp(k * 2.5, 0, 1); }, () => { P.yaw = wrap(P.yaw); P.off = null; P.frozen = false; P.look = playT; hands.visible = false; cart.userData.hands.visible = true; });
        });
      });
    });
  });
}
/* ---- how do you lift this one? ---- */
const heavy = kg => kg > site.lift.alone, fill = s => s.replace('{kg}', gate.pick.kg).replace('{max}', site.lift.alone);
function openLift(b, wrong) {
  mode = 'lift'; release(); hint(''); unlock(); audio.scan(); const kg = gate.pick.kg; $('#lTitle').textContent = t.liftQ; $('#lKg').textContent = kg + ' kg'; $('#lKg').className = heavy(kg) ? 'heavy' : '';
  for (const el of document.querySelectorAll('#lift [data-how]')) { const how = el.dataset.how; el.querySelector('span').textContent = t['lift_' + how]; if (!wrong) el.disabled = false; if (wrong === how) el.disabled = true; el.onclick = () => { $('#lift').hidden = true; mode = 'play'; lock(); lift(b, how); }; }
  $('#lift').hidden = false;
}
function lift(b, how) {
  const { id, kg } = gate.pick, good = heavy(kg) ? how === 'two' : how !== 'back', first = !(id in lifts); if (first) lifts[id] = good;
  if (first && results.lift !== 'no') { marks.lift = rec.length; liftAt = b.userData.home.p; if (!good) { results.lift = 'no'; liftBad = heavy(kg) ? 'Heavy' : 'Back'; } else if (site.picks.filter(p => p.kg).every(p => lifts[p.id])) results.lift = 'ok'; }
  if (!good) { strain(b, how); return; }
  audio.good(); if (!heavy(kg)) { gate.how = 'knees'; toast(how === 'two' ? t.liftToo : t.liftGood, fill(how === 'two' ? t.liftTooText : t.liftKnees)); takeBox(b); return; }
  gate.how = 'two'; toast(t.liftGood, fill(t.liftTwo)); P.frozen = true; P.v = P.vo = 0; const h = world.helper, u = b.userData.home.p, c = cart.position, cz = -Math.cos(P.cartYaw), out = Math.sign(c.x - u.x), o0 = P.o; h.position.set(u.x + out * 1.0, 0, u.z - cz * 5.6); h.visible = true; h.userData.arms(0);
  tween(0.5, k => { P.o = o0 * (1 - ease(k)); });   // a little room for your colleague
  const y0 = P.yaw; helpGo(u.x + out * 0.74, u.z + cz * 0.7, yawTo(-out, -cz * 0.6), 2.4, () => takeBox(b), k => { const q = here(), to = wrap(yawTo(h.position.x - q.x, h.position.z - q.z) - y0); P.yaw = y0 + clamp(to, -1.1, 1.1) * ease(clamp(k * 5, 0, 1)); });
}
function helpGo(x, z, yaw, speed, end, each) {   // your colleague walks in a straight line and then turns to `yaw`
  const h = world.helper, x0 = h.position.x, z0 = h.position.z, d = Math.hypot(x - x0, z - z0), go = yawTo(x - x0, z - z0), r0 = h.rotation.y, dur = Math.max(0.2, d / speed), side = speed < 1.5; let last = 0;
  tween(dur, k => { h.position.set(lerp(x0, x, k), 0, lerp(z0, z, k)); h.rotation.y = side ? r0 + wrap(yaw - r0) * ease(k) : k > 0.85 ? go + wrap(yaw - go) * (k - 0.85) / 0.15 : r0 + wrap(go - r0) * Math.min(1, k * 8); h.userData.walk((k - last) * dur, speed * 0.55); if (side) h.userData.arms(1.3); last = k; each?.(k); }, () => { h.userData.walk(0, 0); if (side) h.userData.arms(1.3); end?.(); });
}
function helpLeave() {
  const h = world.helper, c = cart.position, cz = -Math.cos(P.cartYaw), side = Math.sign(h.position.x - c.x);
  tween(0.35, k => h.userData.arms(1.3 * (1 - k)), () => tween(0.9, () => h.userData.wave(playT), () => { h.userData.rest(); helpGo(c.x + side * 1.2, c.z - cz * 7, cz > 0 ? 0 : Math.PI, 1.9, () => { h.visible = false; }); }));
}
function strain(b, how) {   // the wrong way: it hurts, or the box does not move
  const tooHeavy = heavy(gate.pick.kg), q = here(), c = b.position, dx = c.x - q.x, dz = c.z - q.z, dist = Math.hypot(dx, dz), go = Math.max(0, dist - (how === 'back' ? 0.5 : 0.66)), off = P.off = { x: 0, z: 0 }, sx = dx / dist * go, sz = dz / dist * go;
  const y0 = P.yaw, turn = wrap(yawTo(dx, dz) - y0), p0 = P.pitch, dip = clamp((1.12 - c.y) * (how === 'back' ? 0.45 : 0.72), 0, 0.66), down = how === 'back' ? Math.min(-0.95, Math.atan2(c.y - (EYE - dip), 0.5) * 0.95) : Math.atan2(c.y - (EYE - dip), 0.66) * 0.82, home = b.userData.home.p;
  P.frozen = true; P.v = P.vo = 0; b.userData.edge.visible = false; b.material.emissiveIntensity = 0; hands.userData.grip(width(b, nearest(b.rotation.y, yawTo(dx, dz)) - yawTo(dx, dz))); const hold = () => { hands.userData.at = b.position.clone(); }; hold(); hands.visible = true; cart.userData.hands.visible = false;
  tween(1.0, k => { const e = ease(k); off.x = sx * e; off.z = sz * e; P.yaw = y0 + turn * ease(Math.min(1, k * 1.5)); P.pitch = lerp(p0, down, e); P.dip = dip * ease(clamp(k * 1.8 - 0.8, 0, 1)); hands.userData.reach = clamp(k * 2 - 1, 0, 1); }, () => {
    audio.grab(); const up = tooHeavy ? 0.035 : 0.17;
    tween(0.75, k => { b.position.y = home.y + up * Math.sin(Math.min(1, k * 1.25) * Math.PI / 2) + Math.sin(k * 60) * 0.003; P.pitch = down + 0.1 * k; P.shake = 0.004 + k * 0.01; hold(); }, () => {
      audio.strain(); flash(); navigator.vibrate?.(140); const y1 = b.position.y; P.shake = 0.03;
      tween(0.16, k => { b.position.y = lerp(y1, home.y, k * k); hold(); }, () => { audio.thud(); P.shake = 0; hands.userData.reach = 0.55; });
      later(0.9, () => modal('lift', tooHeavy ? t.liftHeavyT : t.liftBackT, fill(tooHeavy ? t.liftHeavyX : t.liftBackX), () => {
        const p1 = P.pitch, d1 = P.dip; tween(0.55, k => { const e = ease(k); off.x = sx * (1 - e); off.z = sz * (1 - e); P.dip = d1 * (1 - e); P.pitch = lerp(p1, pitchTo(gate.pick.look), e); hands.userData.reach = 0.55 * (1 - e); }, () => { hands.visible = false; cart.userData.hands.visible = true; P.yaw = wrap(P.yaw); P.off = null; P.frozen = false; P.look = playT; b.userData.edge.visible = true; openLift(b, how); });
      }));
    });
  });
}

/* ---- at the entrance: put on what is needed here ---- */
const gearName = id => id[0].toUpperCase() + id.slice(1);
function wear(m) {
  const u = m.userData, o = u.obj, n = gearName(u.item); if (u.worn) return;
  if (!u.ok) { audio.wrong(); toast(t['g' + n], t['x' + n], 'bad'); tween(0.4, k => { o.position.z = u.home.z + Math.sin(k * 22) * 0.025 * (1 - k); }); return; }
  u.worn = true; P.frozen = true; hint(''); audio.cloth(); const boots = u.item === 'boots', p0 = P.pitch, a = o.position.clone(), r0 = o.rotation.y, q = here(), low = boots ? 0.02 : 0.95, reach = boots ? 0.35 : 0.3;
  tween(0.8, k => { const e = ease(k); camera.updateMatrixWorld(); wp.set(q.x - Math.sin(P.yaw) * reach + (P.back?.x || 0), low, q.z - Math.cos(P.yaw) * reach); o.position.lerpVectors(a, wp, e); o.position.y += Math.sin(k * Math.PI) * 0.12; if (boots) { o.rotation.y = r0 + wrap(P.yaw + Math.PI / 2 - r0) * e; P.pitch = lerp(p0, -1.05, e); } else o.scale.setScalar(1 + 0.5 * e); }, () => {
    o.visible = false; world.gear.ticks[u.item].visible = true; if (boots) { audio.step(); later(0.22, () => audio.step()); } else audio.cloth(); const all = world.gear.items.every(i => !i.userData.ok || i.userData.worn), y1 = P.yaw, p1 = P.pitch, back = all ? wrap(heading(P.s) - y1) : 0;
    later(0.3, () => { if (all) { audio.good(); toast(t.gearDone, t.gearDoneText); finishGate(); } tween(all ? 0.7 : 0.35, k => { const e = ease(k); P.yaw = y1 + back * e; P.pitch = lerp(p1, all ? -0.06 : p0, e); }, () => { P.yaw = wrap(P.yaw); P.frozen = false; P.look = playT; }); });
  });
}
function grip(b) { carry = { b, k: 0, yaw: nearest(b.rotation.y, P.yaw) - P.yaw }; hands.userData.grip(width(b, carry.yaw)); hands.visible = true; cart.userData.hands.visible = false; }
function moveHands() {   // after the camera is in place
  if (!hands.visible) return; const r = hands.userData.reach ?? 1;
  if (carry) {
    const { b } = carry; if (carry.k > 0 && carry.k <= 1) { camera.updateMatrixWorld(); wp.copy(HOLD); if (camera.aspect < 1) wp.set(0, -0.5, -0.8); wp.y += (b.geometry.parameters.height - 0.3) / 2 + 0.02; wp.applyAxisAngle(UP, camera.rotation.y).add(camera.position); b.position.lerpVectors(carry.from, wp, carry.k); b.rotation.set(0, P.yaw + carry.yaw, 0); }
    else if (carry.k > 1) { const e = carry.k - 1; wp.copy(carry.end).applyMatrix4(cart.matrixWorld); const a = ease(clamp(e / 0.45, 0, 1)), low = ease(clamp((e - 0.4) / 0.6, 0, 1)); b.position.lerpVectors(carry.start, wp, a); b.position.y = lerp(carry.start.y + a * 0.05, wp.y, low); b.quaternion.slerpQuaternions(carry.qs, qb.setFromAxisAngle(UP, carry.ey), a); }   // first straight above its place, over the handle, then down
    else if (carry.drop) return;
    hands.userData.at = b.position.clone();
  }
  if (hands.userData.at) hands.position.copy(hands.userData.at); hands.rotation.y = P.yaw; const down = 1 - r; wp.set(0, -0.5 * down, 0.45 * down).applyAxisAngle(UP, P.yaw); hands.position.add(wp); hands.userData.reachFrom(camera.position, P.yaw);
}

/* ---- the two kinds of accident that almost happen ---- */
function flash() { $('#vignette').classList.add('on'); later(0.35, () => $('#vignette').classList.remove('on')); }
function nearMiss(c) {
  c.near = true; c.truck.hold = true; marks[c.id] = rec.length; P.v = P.vo = 0; P.frozen = true; audio.shock(); audio.horn(); navigator.vibrate?.([60, 40, 120]); flash();
  const q = here(), y0 = P.yaw, turn = wrap(yawTo(c.truck.x - q.x, c.truck.z - q.z) - y0), p0 = P.pitch;
  tween(0.32, k => { P.yaw = y0 + turn * ease(k); P.pitch = lerp(p0, 0.04, k); P.shake = (1 - k) * 0.05; }, () => later(0.65, () => modal('warn', t.nearT, { corner: t.nearCorner, reverse: t.nearReverse }[c.id] || t.nearCross, () => {
    const s0 = P.s, back = Math.min(s0, c.lineS - 0.35), y1 = P.yaw, home = wrap(heading(back) - y1); tween(0.8, k => { P.s = lerp(s0, back, ease(k)); P.yaw = y1 + home * ease(k); }, () => { P.yaw = wrap(P.yaw); P.frozen = false; c.truck.hold = false; });
  })));
}
function stumble(b) {   // you lift the box with your back to a 1.25 m drop: one step too far
  results.dock = 'no'; reported.add('dock'); dots.find(d => d.id === 'dock').state = 'sent'; const d = site.hazards.dock, q = at(P.s), off = P.off, a = { ...off }, p0 = P.pitch, y0 = P.yaw, turn = wrap(-Math.PI - y0), gx = d.x - 0.1 - q.x, gz = site.size.z - 0.7 - q.z; let gone = false;
  tween(0.75, k => {
    const e = ease(k); off.x = lerp(a.x, gx, e); off.z = lerp(a.z, gz, e); P.yaw = y0 + turn * e; P.pitch = lerp(p0, -1.02, ease(clamp(k * 1.7 - 0.7, 0, 1)));
    if (k > 0.45 && !gone) {   // the box slips out of your hands and shows how deep it is
      gone = true; marks.dock = rec.length; audio.shock(); navigator.vibrate?.(150); flash(); const from = b.position.clone(), end = new THREE.Vector3(d.x + 0.25, -1.03, site.size.z + 1.05), q0 = b.quaternion.clone(); carry = null; hands.userData.reach = 0.4;
      tween(0.62, j => { b.position.lerpVectors(from, end, j); b.position.y = lerp(from.y, end.y, j * j); b.quaternion.copy(q0).multiply(qa.setFromEuler(new THREE.Euler(-j * 1.57, j * 0.5, 0))); }, () => audio.thud());
    }
  }, () => later(1.0, () => modal('dock', t.dockT, t.dockFall, () => {
    hands.visible = false; cart.userData.hands.visible = true; const c = { ...off }, p1 = P.pitch, y1 = P.yaw, look = gate.pick.look, w = at(P.s), home = wrap(yawTo(look.x - w.x, look.z - w.z) - y1);
    tween(1.0, k => { const e = ease(k); off.x = c.x * (1 - e); off.z = c.z * (1 - e); P.pitch = lerp(p1, -0.1, e); P.yaw = y1 + home * e; }, () => { P.yaw = wrap(P.yaw); P.off = null; P.frozen = false; P.look = playT; homeBox(b); b.userData.edge.visible = true; b.userData.takenAt = 1e9; renderer.shadowMap.needsUpdate = true; }); closeDock(); toast(t.rDock);
  })));
}

/* ---- one step of the walk ---- */
const here = () => { const p = beside(at(P.s), heading(P.s), P.o); return { x: p.x + (P.off?.x || 0), z: p.z + (P.off?.z || 0) }; };
const pitchTo = l => { const q = beside(at(P.s), heading(P.s), P.o); return Math.atan2(l.y - EYE, Math.hypot(l.x - q.x, l.z - q.z)) * 0.85; };
function play(dt) {
  playT += dt; const h = heading(P.s), rel = wrap(P.yaw - h);
  // W always follows the path in the direction you look; A and D step aside
  const f = (P.hold || key('KeyW', 'ArrowUp', 'Space') ? 1 : 0) - (key('KeyS', 'ArrowDown') ? 1 : 0), side = clamp((key('KeyD', 'ArrowRight') ? 1 : 0) - (key('KeyA', 'ArrowLeft') ? 1 : 0) + P.joy, -1, 1);
  let along = 0, lat = 0; if (!P.frozen) { if (f) { const c = Math.cos(rel), dir = Math.abs(rel) < 1.95 ? Math.max(c, 0.6) : Math.min(c, -0.6); along = f * (Math.abs(dir) > 0.7 ? Math.sign(dir) : dir); if (Math.abs(rel) > 0.6) lat = f * -Math.sin(rel) * 0.8; } if (side) { along += side * Math.sin(rel); lat += side * Math.cos(rel); } }
  const want = clamp(along, -1, 1), vw = want > 0 ? want * WALK : want * BACK, soft = v => clamp(v, -(Math.abs(vw) < Math.abs(P.v) ? 9 : 6) * dt, (Math.abs(vw) < Math.abs(P.v) ? 9 : 6) * dt); P.v += soft(vw - P.v); P.vo += clamp(clamp(lat, -1, 1) * SIDE - P.vo, -8 * dt, 8 * dt);
  const next = gates.find(g => !g.done); let s = Math.max(P.s + P.v * dt, Math.max(P.min, gate ? gate.s - 1.4 : 0)); if (s > P.s + P.v * dt + 1e-9) P.v = Math.max(0, P.v);
  if (next && s >= next.s) { s = next.s; P.v = Math.min(0, P.v); if (gate !== next) arrive(next); if (mode !== 'play') return; }
  if (P.s < s && blockedBy(behind.truck, s)) { s = P.s; P.v = 0; }
  if (!P.frozen) {
    const [l, r] = freeAt(s); let o = P.o + P.vo * dt; if (o < -l) { o = Math.min(-l, Math.max(o, P.o) + 1.6 * dt); P.vo = Math.max(0, P.vo); } if (o > r) { o = Math.max(r, Math.min(o, P.o) - 1.6 * dt); P.vo = Math.min(0, P.vo); }
    P.bob += Math.hypot(s - P.s, o - P.o); P.s = s; P.o = o; if (P.bob - P.lastStep > 0.72) { P.lastStep = P.bob; audio.step(); }
  }
  // the path leads you: while you walk and do not look around yourself, your view turns along with it
  const idle = playT - P.look; if (!P.frozen && dragPtr === null && f > 0 && P.v > 0.5 && Math.abs(rel) < 1.7 && idle > (pc ? 0.45 : 0.6)) { const k = (1 - Math.exp(-dt * (pc ? 2.5 : 3))) * clamp((idle - 0.4) * 2.5, 0, 1); P.yaw = wrap(P.yaw - rel * k); P.pitch += (-0.05 - P.pitch) * k * 0.7; }
  if (gate && !pc && dragPtr === null && idle > 3.5 && !P.frozen && (gate.look || gate.pick)) { const l = gate.look || gate.pick.look, q = here(), k = 1 - Math.exp(-dt * 2.4); P.yaw = wrap(P.yaw + wrap(yawTo(l.x - q.x, l.z - q.z) - P.yaw) * k); P.pitch += (pitchTo(l) - P.pitch) * k; }
  if (!locked && pc && !P.frozen && !entered) { const e = cursor.x / innerWidth; if (e > 0.94 || e < 0.06) look((e > 0.5 ? -1 : 1) * 1.7 * dt, 0); }
  const q = beside(at(P.s), h, P.o); P.cartYaw = wrap(P.cartYaw + wrap(heading(P.s) - P.cartYaw) * (1 - Math.exp(-dt * 9))); cart.position.set(q.x, 0, q.z); cart.rotation.y = P.cartYaw; cart.updateMatrixWorld(); audio.wheels(P.frozen ? 0 : Math.hypot(P.v, P.vo));
  walkBtn.classList.toggle('off', !!gate && (P.frozen || P.s >= gate.s - 0.05));   // stays ready while you put the last box down
  $('#hint').classList.toggle('low', pc || !!gate); walkBtn.classList.toggle('call', !gate && !P.hold && usedWalk && playT - (P.idle ?? 0) > 4); if (P.hold || gate) P.idle = playT;

  const me = here(), nose = ahead(q, P.cartYaw, NOSE - 0.1);
  for (const c of crossings) stepCrossing(c, me, nose, dt);
  if (behind.state === 'wait' && gate?.id === site.passBehind.at && playT - gate.t0 > 0.3) { behind.state = 'run'; behind.truck.state = 'run'; behind.truck.obj.visible = true; }
  const give = inFront(behind.truck, me, 1.5, 6.5, 1.5) || inFront(behind.truck, nose, 1.5, 6.5, 1.1); if (give && !behind.truck.hold) audio.horn(); behind.truck.hold = give;
  for (const c of [...crossings, behind]) stepTruck(c, dt);
  if (behind.state === 'run') { const b = behind.truck, d = Math.hypot(b.x - me.x, b.z - me.z), gap = Math.max(0, Math.abs(b.z - me.z) - 0.55); if (!P.frozen && Math.abs(b.x - me.x) < 6 && Math.abs(wrap(yawTo(b.x - me.x, b.z - me.z) - P.yaw)) < 0.6) behind.seen = true; if (d < behind.min) { behind.min = d; behind.side = gap; behind.atShelf = gate?.id === site.passBehind.at; marks.behind = rec.length; } }
  hints();
  for (const [id, m] of [['rack', 9], ['exit', 8], ['load', 7]]) if (results[id] === undefined && P.s > sAt(id) + m) results[id] = 'no';

  recT -= dt; if (recT <= 0) { recT += 0.1; rec.push({ x: me.x, z: me.z, yaw: P.yaw, v: Math.hypot(P.v, P.vo), cart: [q.x, q.z, P.cartYaw], dock: world.openDoor.position.y, help: world.helper.visible ? [world.helper.position.x, world.helper.position.z, world.helper.rotation.y] : null, trucks: trucks.map(t => t.obj.visible ? [t.x, t.z, t.speed] : null) }); }
  for (const c of trucks) { const dx = c.x - me.x, dz = c.z - me.z, d = Math.hypot(dx, dz), a = wrap(yawTo(dx, dz) - P.yaw); if (c.obj.visible) audio.truck(c.id, d, -Math.sin(a), c.speed, c.cfg.reversing && c.state === 'run' && !c.hold, dt); }
}
// The forklift behind the shelf is not a scored situation: its driver sees you and gives way, and you cannot walk into its side.
function inFront(b, q, from, to, wide) { if (b.state !== 'run') return false; const f = (q.x - b.x) * b.dir.x + (q.z - b.z) * b.dir.z, l = Math.abs((q.x - b.x) * b.dir.z - (q.z - b.z) * b.dir.x); return l < wide && f > from && f < to; }
function blockedBy(b, s) { const q = beside(at(s + 0.25), heading(s), P.o); return inFront(b, q, -1.7, 2.6, 1.5) || inFront(b, ahead(q, heading(s), NOSE), -1.7, 2.6, 0.85); }
function arrive(g) {
  gate = g; if (g.type === 'end') { finish(); return; } P.v = 0;
  const y0 = P.yaw, p0 = P.pitch, look = (yaw, pitch) => { const turn = wrap(yaw - y0); P.frozen = true; tween(0.45, k => { P.yaw = y0 + turn * ease(k); P.pitch = lerp(p0, pitch, ease(k)); }, () => { P.yaw = wrap(P.yaw); P.frozen = false; P.look = playT; }); };
  if (g.type === 'film') look(heading(P.s), -0.42);
  if (g.type === 'gear') { g.t0 = playT; const q = here(); look(yawTo(g.look.x - q.x, g.look.z - q.z), pitchTo(g.look)); }
  if (g.type === 'pick') { audio.scan(); g.t0 = playT; const q = here(), l = g.pick.look; look(yawTo(l.x - q.x, l.z - q.z), pitchTo(l)); if (!g.pick.want) for (const b of g.pick.boxes) b.userData.edge.visible = true; }
}
function stepCrossing(c, q, nose, dt) {
  if (c.state === 'wait' && P.s >= c.atS - c.cfg.lead) { c.state = 'run'; c.truck.state = 'run'; c.truck.obj.visible = true; }
  if (c.state !== 'run' || c.done) return;
  const b = c.truck, front = c.cfg.reversing ? 1.35 : 2.1, rear = c.cfg.reversing ? 2.1 : 1.3;
  if (!c.near && Math.abs(P.v) < 0.12 && P.s > c.lineS - 2.6 && P.s < c.lineS + 0.55) c.stop += dt;
  if (!c.near && !P.frozen && b.state === 'run' && (inFront(b, q, -rear, front + 0.9, 1.05) || inFront(b, nose, -rear, front + 0.9, 0.7))) { nearMiss(c); return; }
  const d = Math.hypot(q.x - b.x, q.z - b.z); if (!c.near && d < c.min) { c.min = d; marks[c.id] = rec.length; }
  if (P.s > c.atS + 1.6) { c.done = true; P.min = c.atS + 1.6; results[c.id] = c.near ? 'no' : c.stop > 0.35 ? 'ok' : 'luck'; }
}
function stepTruck(c, dt) {
  const b = c.truck; if (b.state === 'wait') return;
  const left = b.len - b.d, want = b.hold || b.state === 'end' ? 0 : b.cfg.reversing ? Math.min(b.cfg.speed, Math.max(0.25, left * 1.4)) : b.cfg.speed;
  b.speed = b.hold ? 0 : b.speed + clamp(want - b.speed, -6 * dt, (b.cfg.parked ? 6 : 99) * dt); b.d += b.speed * dt; b.obj.userData.roll(b.speed * dt * (b.cfg.reversing ? -1 : 1));
  if (b.d >= b.len) { b.d = b.len; b.state = 'end'; b.speed = 0; if (!b.cfg.reversing) b.obj.visible = false; }
  if (b.cfg.reversing && b.state === 'end' && !c.done) b.obj.userData.driver.wave(playT); else if (c.done) b.obj.userData.driver.rest();
  placeTruck(b);
}
function hints() {
  if (P.frozen) { hint(''); return; }
  if (gate?.type === 'gear') hint(t.gearHint);
  else if (gate?.type === 'film') hint(pc ? t.filmD : t.film);
  else if (gate?.type === 'pick') { const p = gate.pick; if (p.want) hint(playT - (gate.wrongT ?? -9) < 1.8 ? t.wrong : t.order, 'label'); else hint(gate.id === 'pick5' && !reported.has('dock') ? t.dockQ : gate.pick.kg ? t.grabKg : t.grab); }
  else if (!gates[1].done) hint(P.turned < 0.9 && P.s < 0.4 ? `${t.trLook}. ${TD('howLook')}` : TD('trWalk'));
  else { const c = crossings[0]; hint(!c.done && P.s > c.lineS - 4.4 && P.s < c.atS ? t.cross : ''); }
}
function finish() {
  for (const id of site.scored) results[id] ??= 'no'; audio.good(); audio.quiet(); placeDots();
  modal('ok', t.done, t.doneSub, () => { $('#hud').hidden = true; mode = 'replay'; hands.visible = false; replay.start({ rec, marks, results, behind, t, liftAt, liftBad }); }, true, t.watch);
}
const replay = new Replay({ scene, camera, renderer, world, site, trucks, audio, ptAt, boxes, $, icon, onEnd: showEnd });
function showEnd() {
  mode = 'end'; const ok = site.scored.filter(id => results[id] === 'ok').length, m = Math.floor(playT / 60), sec = String(Math.floor(playT % 60)).padStart(2, '0');
  $('#eScore').textContent = t.score.replace('{n}', ok).replace('{m}', site.scored.length); $('#eText').textContent = ok === site.scored.length ? t.scoreAll : t.scoreSome; const list = $('#eList'); list.replaceChildren();
  const pics = { lift: 'lift', rack: 'rack', corner: 'corner', exit: 'exit', load: 'load', reverse: 'truck', dock: 'dock' }, names = { lift: t.nLift, rack: t.nRack, corner: t.nCorner, exit: t.nExit, load: t.nLoad, reverse: t.nReverse, dock: t.nDock };
  for (const id of site.scored) { const li = document.createElement('li'), good = results[id] === 'ok'; if (good) li.className = 'ok'; li.innerHTML = `<svg><use href="#i-${pics[id]}"/></svg><span></span><svg><use href="#i-${good ? 'ok' : 'no'}"/></svg>`; li.querySelector('span').textContent = names[id]; list.append(li); }
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', rnd = crypto.getRandomValues(new Uint8Array(4)); $('#eCode small').textContent = t.code; $('#eCode b').textContent = `D${ok}-${[...rnd].map(n => abc[n % abc.length]).join('')}`; $('#eAgain').textContent = t.again;
  $('#eDemo').textContent = `${t.time} ${m}:${sec} · ${t.checked.replace('{n}', reported.size)} · ${t.demo}${site.contact ? ' ' + site.contact : ''}`; $('#end').hidden = false;
}
$('#eAgain').onclick = () => { audio.tick(); $('#end').hidden = true; replay.stop(); lock(); begin(); };

/* ---- frame ---- */
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; applyFov(); }
function applyFov() { camera.fov = mode === 'replay' || mode === 'end' ? 50 : camera.aspect < 1 ? 78 : 64; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
let menuT = 0, slow = 0, lastMode;
function step(dt) {
  if (mode !== lastMode) { lastMode = mode; applyFov(); document.body.dataset.mode = mode; }
  for (const w of [...tweens]) { if (mode === 'pause') break; w.t += dt; const k = Math.min(1, w.t / w.dur); if (k >= 1) tweens.splice(tweens.indexOf(w), 1); w.fn(k); if (k >= 1) w.end?.(); }
  for (const p of world.colleagues) p.rotation.z = Math.sin(performance.now() / 900 + p.position.x) * 0.012;
  if (mode === 'play') play(dt);
  if (mode === 'replay' || mode === 'end') { replay.step(dt, mode === 'end'); return; }
  if (mode === 'menu') { menuT += dt; camera.position.set(19.6 + Math.sin(menuT * 0.12) * 0.5, 1.9, 24.9); camera.rotation.set(-0.02, 0.62 + Math.sin(menuT * 0.1) * 0.12, 0); return; }
  const q = here(), sh = P.shake || 0, b = P.bob / 0.72 * Math.PI; if (gate?.type === 'pick' && mode === 'play') for (const o of gate.pick.boxes) if (!o.userData.taken) o.material.emissiveIntensity = o.userData.edge.visible && !P.frozen ? 0.1 + Math.sin(playT * 5) * 0.1 : 0;
  P.stepBack = lerp(P.stepBack || 0, gate?.pick?.want && !P.frozen ? 0.45 : 0, 1 - Math.exp(-dt * 5));
  P.back = { x: (P.back?.x || 0) + ((gate?.type === 'gear' ? (camera.aspect < 1 ? 1.0 : 0.95) : 0) - (P.back?.x || 0)) * (1 - Math.exp(-dt * 5)) };
  camera.position.set(q.x + P.back.x + (Math.random() - 0.5) * sh, EYE - P.dip + Math.abs(Math.sin(b)) * 0.028 + (Math.random() - 0.5) * sh, q.z + P.stepBack); camera.rotation.set(P.pitch, P.yaw, Math.sin(b) * 0.0035); camera.updateMatrixWorld();
  if (!hands.visible) cart.userData.hands.visible = Math.abs(wrap(P.yaw - P.cartYaw)) < 0.75 && !P.off;   // looking aside: you let go of the handle
  moveHands(); placeDots(); showAim();
}
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const rawDt = (now - last) / 1000, dt = Math.min(rawDt, 0.05); last = now; if (window.demo.manual) return;
  step(dt); renderer.render(scene, camera);
  if (mode === 'play' && !document.hidden) { slow = rawDt > 0.036 ? slow + rawDt : Math.max(0, slow - rawDt * 2); if (slow > 2.5 && ratio > 0.85) { slow = 0; ratio = Math.max(0.8, ratio * 0.78); renderer.setPixelRatio(ratio); resize(); } }   // slower phones: a little less sharp, still smooth
}
// For tests: run the demo without waiting for real time (see tools/).
window.demo = { manual: false, step(dt, n = 1) { for (let i = 0; i < n; i++) step(dt); renderer.render(scene, camera); }, get P() { return P; }, get mode() { return mode; }, get gate() { return gate; }, get gates() { return gates; }, get results() { return results; }, get rec() { return rec; }, get marks() { return marks; }, get pc() { return pc; }, get locked() { return locked; }, get reported() { return reported; }, get carry() { return carry; }, get lifts() { return lifts; },
  crossings, behind, world, camera, renderer, scene, replay, dots, hands, cart, boxes, heading, sAt, total, setHold, report, unreport(id) { reported.delete(id); delete results[id]; dots.find(d => d.id === id).state = ''; }, takeBox, tapAt: act, look, begin, reset, site, audio, keys };
reset(); texts(); resize(); step(0); renderer.compile(scene, camera); document.body.classList.remove('loading');
if (params.has('go')) { $('#menu').hidden = true; begin(); }   // skips the menu, for quick tests
requestAnimationFrame(n => { last = n; frame(n); });
