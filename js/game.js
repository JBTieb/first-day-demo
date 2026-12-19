// The walk: you push a cart along a fixed path with room to step aside, look freely, lift boxes and report what is unsafe.
// Everything is recorded for the replay.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clamp, lerp, wrap, yawTo } from './kit.js';
import { LANGS, TEXT } from './i18n.js';
import { SPOTS } from './spots.js';
import { buildWorld } from './world.js';
import { buildGreenhouse } from './greenhouse.js';
import { tractor, tug, plantHoist } from './garden.js';
import { forklift, hands as makeHands, NOSE } from './actors.js';
import { Audio } from './audio.js';
import { Replay } from './replay.js';

const params = new URLSearchParams(location.search);
const siteId = (params.get('site') || 'demo').replace(/[^a-z0-9-]/gi, '');
const site = (await import(`../sites/${siteId}.js`)).default;
// The loading bar: draw it first, then do the next heavy part (a hidden tab draws nothing, so do not wait for that).
const loading = (part, sec) => { window.loadTo?.(part, sec); return new Promise(done => { const t = setTimeout(done, 120); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); done(); }, 0)); }); };
await loading(0.7, 5);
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
const L = site.light; if (L) { scene.background.set(L.sky); scene.fog = new THREE.Fog(...L.fog); }   // outside: real daylight
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5;
scene.add(L ? new THREE.HemisphereLight(L.above, L.below, L.fill) : new THREE.HemisphereLight('#f2f8ff', '#8d8577', 1.25));
const sun = new THREE.DirectionalLight(L?.sun || '#fff7ea', L?.power || 1.9), from = L?.from || [7, 30, 5]; sun.position.set(site.size.x / 2 + from[0], from[1], site.size.z / 2 + from[2]); sun.target.position.set(site.size.x / 2, 0, site.size.z / 2);
Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 23, bottom: -23, near: 4, far: L ? 62 : 48 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0004; sun.castShadow = true; scene.add(sun, sun.target);
const camera = new THREE.PerspectiveCamera(70, 1, 0.08, 120); camera.rotation.order = 'YXZ';

await loading(0.85, 6);
const world = site.place === 'greenhouse' ? buildGreenhouse(scene, site) : buildWorld(scene, site), audio = new Audio(!!L?.birds), hands = makeHands(site.place === 'greenhouse'), cart = world.cart; scene.add(hands);
const boxes = Object.values(world.picks).flatMap(p => p.boxes); for (const b of boxes) b.userData.home = { p: b.position.clone(), y: b.rotation.y };

/* ---- the path ---- */
const pts = site.path.map(p => ({ ...p, s: 0 })); for (let i = 1; i < pts.length; i++) pts[i].s = pts[i - 1].s + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
const total = pts.at(-1).s, sAt = id => pts.find(p => p.id === id).s, ptAt = id => pts.find(p => p.id === id);
const seg = s => { let i = 1; while (i < pts.length - 1 && pts[i].s < s) i++; return i; };
function raw(s) { s = clamp(s, 0, total); const i = seg(s), a = pts[i - 1], b = pts[i], t = (s - a.s) / (b.s - a.s); return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) }; }
function at(s) { let x = 0, z = 0; for (let k = -2; k <= 2; k++) { const p = raw(s + k * 0.22); x += p.x / 5; z += p.z / 5; } return { x, z }; }   // rounded corners
function heading(s) { const a = raw(s - 0.25), b = raw(s + 0.85); return yawTo(b.x - a.x, b.z - a.z); }
// how far you may step aside here; a narrow spot ahead already counts for the cart
function freeAt(s) { let l = 9, r = 9; for (const k of [0, NOSE]) { const f = pts[seg(Math.min(total, s + k))].free || FREE; l = Math.min(l, f[0]); r = Math.min(r, f[1]); } if (detour && s + NOSE > detour[0] && s < detour[1]) return [0.95, -0.55]; return [l, r]; }
let detour = null;   // from, to: a spot that was closed off, you walk around it
const beside = (p, h, o) => ({ x: p.x + Math.cos(h) * o, z: p.z - Math.sin(h) * o }), ahead = (p, h, d) => ({ x: p.x - Math.sin(h) * d, z: p.z - Math.cos(h) * d });

/* ---- forklifts ---- */
const trucks = [];
function makeTruck(cfg, conflict) {
  const [a, b] = cfg.route, len = Math.hypot(b[0] - a[0], b[1] - a[1]), dir = { x: (b[0] - a[0]) / len, z: (b[1] - a[1]) / len };
  const obj = cfg.kind ? { hoist: plantHoist, tractor, tug }[cfg.kind]() : forklift({ load: cfg.load ?? true, blue: !!cfg.blue }); obj.traverse(o => { o.castShadow = false; }); scene.add(obj);
  const t = { id: trucks.length, cfg, obj, hoist: cfg.kind === 'hoist', front: obj.userData.front ?? 2.1, rear: obj.userData.rear ?? 1.3, dir, state: 'wait', speed: 0, len, x: a[0], z: a[1], yaw: cfg.reversing ? yawTo(-dir.x, -dir.z) : yawTo(dir.x, dir.z), d: 0 };
  t.d0 = conflict ? (conflict.x - a[0]) * dir.x + (conflict.z - a[1]) * dir.z - cfg.lead / WALK * cfg.speed : 0;   // both arrive at the same moment if the walker does not stop
  trucks.push(t); return t;
}
function resetTruck(t) { t.d = t.d0; t.state = 'wait'; t.speed = 0; t.hold = false; placeTruck(t); t.obj.visible = !!t.cfg.parked; t.obj.userData.driver.rest(); }
function placeTruck(t) { const a = t.cfg.route[0]; t.x = a[0] + t.dir.x * t.d; t.z = a[1] + t.dir.z * t.d; t.obj.position.set(t.x, 0, t.z); t.obj.rotation.y = t.yaw; }
const crossings = site.crossings.map(cfg => ({ cfg, id: cfg.id, lineS: sAt(cfg.line), atS: sAt(cfg.at), truck: makeTruck(cfg, ptAt(cfg.at)) }));
const PB = site.passBehind || { at: '-', speed: 1, route: [[0, -60], [1, -60]] };   // the forklift that passes behind you while you are busy; not every site has one
const behind = { cfg: PB, truck: makeTruck({ ...PB, load: false }) };

/* ---- state ---- */
const known = l => { l = (l || '').slice(0, 2).toLowerCase(); if (l === 'ua') l = 'uk'; return site.languages.includes(l) ? l : ''; };
let lang = known(params.get('lang')) || known(navigator.language) || known('nl') || site.languages[0], t;
const textOf = l => ({ ...TEXT[l], ...site.texts?.[l] });   // a site may replace texts, for example crates instead of boxes
t = textOf(lang);
let mode = 'menu', P, gates, gate, results, marks, rec, recT, playT, reported, boxesDone, tweens = [], usedWalk = false;
const boxesTotal = boxes.filter(b => !b.userData.shape).length + site.picks.reduce((n, p) => n + (p.count || 0), 0);

function homeBox(b) { const u = b.userData; world.group.add(b); b.position.copy(u.home.p); b.rotation.set(0, u.home.y, 0); b.visible = true; b.castShadow = true; u.edge.visible = false; b.material.emissiveIntensity = 0; u.taken = false; }
function reset() {
  P = { s: 0, o: 0, v: 0, vo: 0, hold: false, joy: 0, yaw: heading(0), pitch: -0.05, look: -9, turned: 0, bob: 0, lastStep: 0, frozen: false, min: 0, cartYaw: heading(0), dip: 0, lean: 0, off: null }; carry = null; falling = null; handOn = 1;
  lifts = {}; liftAt = null; liftBad = null; world.helper.visible = false; world.helper.userData.rest(); world.helper.userData.look(null); for (const { userData: u } of world.gear.items) { u.worn = false; u.obj.visible = true; u.obj.position.copy(u.home); u.obj.scale.setScalar(1); } for (const k in world.gear.ticks) world.gear.ticks[k].visible = false; world.gear.items.forEach(m => { const u = m.userData; u.yaw ??= u.obj.rotation.y; u.obj.rotation.y = u.yaw; });
  gates = [{ id: 'gear', s: sAt('gear'), type: 'gear', look: world.gear.look }, { id: 'film', s: sAt('film'), type: 'film' }, ...site.picks.map(p => ({ id: p.id, s: sAt(p.id), type: 'pick', pick: world.picks[p.id] })), { id: 'desk', s: total - 0.02, type: 'end' }]; gate = null;
  results = {}; marks = {}; rec = []; recT = 0; playT = 0; reported = new Set(); boxesDone = 0; tweens = []; hands.visible = false;
  for (const c of crossings) { Object.assign(c, { state: 'wait', stop: 0, seen: false, near: false, done: false, min: 99 }); resetTruck(c.truck); }
  Object.assign(behind, { state: 'wait', min: 99, seen: false, atShelf: false }); resetTruck(behind.truck);
  for (const p of Object.values(world.picks)) p.left = p.count || 1; for (const b of boxes) { homeBox(b); b.userData.takenAt = b.userData.placedAt = 1e9; }
  world.hazards.film.visible = true; world.reset?.(); detour = null; dress(); world.openDoor.position.y = 3.05; world.dayLight.visible = true; world.dock.set(0, 'red'); world.dock.roofs(true); Object.assign(lorry, { on: true, go: false, v: 0 }); world.top.visible = true; cart.visible = true;
  for (const d of dots) d.state = ''; renderer.shadowMap.needsUpdate = true; scanner(); warned = warnDir = ''; buzzed.clear(); $('#alert').className = $('#edge').className = ''; $('#alert').dataset.w = '';
}
const tween = (dur, fn, end) => { tweens.push({ t: 0, dur, fn, end }); }, later = (sec, fn) => tween(sec, () => {}, fn);   // game time, not clock time
const ease = k => k * k * (3 - 2 * k);

/* ---- interface ---- */
let toastTimer, hintText = '';
function toast(title, text = '', kind = '') { const el = $('#toast'); el.className = 'on ' + kind; icon(el.querySelector('use'), { bad: 'no', hint: 'look' }[kind] || 'ok'); el.querySelector('b').textContent = title; el.querySelector('span').textContent = text; clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 1700 + text.length * 42); }
function hint(text, pic = '') { if (text + pic === hintText) return; hintText = text + pic; const el = $('#hint'); if (text) { el.querySelector('span').textContent = text; el.querySelector('svg').style.display = pic ? '' : 'none'; if (pic) icon(el.querySelector('use'), pic); } el.classList.toggle('on', !!text); }
function scanner() {
  const g = gates.find(g => g.type !== 'film' && g.type !== 'gear' && !g.done), end = g?.type === 'end', want = g?.pick?.want, n = want ? g.pick.count : 0;
  $('#scanLabel').textContent = t.goto; $('#scanTarget').textContent = end ? t.desk : g?.pick?.label || ''; $('#scanTarget').classList.toggle('long', end); $('#scanCount').textContent = `${boxesDone}/${boxesTotal}`;
  $('#scanItem').hidden = !want; if (want) $('#scanItem b').textContent = `${n - g.pick.left}/${n}`;
}
const TD = k => t[k + (pc ? 'D' : 'T')];
function texts() {
  t = textOf(lang); document.documentElement.lang = lang; document.title = t.title; document.body.classList.toggle('pc', pc); $('#siteName').textContent = site.name; $('#mTitle').textContent = t.title; $('#mIntro').textContent = t.intro; $('#mStart').textContent = t.start; $('#mMeta').textContent = `${t.minutes} · ${t.sound}`; $('#mDemo').textContent = t.tailor; $('#mDemo').hidden = !site.demo;
  $('#whoT').textContent = t.who; $('#whoIn').placeholder = t.optional; $('#whoStay').textContent = t.stays;
  for (const k of ['Walk', 'Look', 'Grab', 'Report']) { $(`#h${k} b`).textContent = t['how' + k]; $(`#h${k} small`).textContent = TD('how' + k); } $('#hReport2').textContent = t.howReport2;
  $('#hOk').textContent = t.ok; $('#chip span').textContent = t.unsafe; $('#walk span').textContent = t.hold; $('#pTitle').textContent = t.paused; $('#pOk').textContent = t.resume;
  for (const b of document.querySelectorAll('#langs button')) b.setAttribute('aria-pressed', b.dataset.l === lang); if (gates) scanner(); hintText = '?';
}
for (const l of site.languages) { const b = document.createElement('button'); b.innerHTML = '<b></b><span></span>'; b.firstChild.textContent = LANGS[l][0]; b.lastChild.textContent = b.title = LANGS[l][1]; b.dataset.l = l; b.lang = l; b.onclick = () => { lang = l; texts(); }; $('#langs').append(b); }
document.documentElement.style.setProperty('--accent', site.accent);
$('#whoIn').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
$('#mStart').onclick = () => { $('#whoIn').blur(); audio.start(); audio.tick(); $('#menu').hidden = true; $('#how').hidden = false; };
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
addEventListener('blur', release); addEventListener('contextmenu', e => { if (e.target !== $('#whoIn')) e.preventDefault(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { release(); audio.ctx?.suspend(); } else audio.ctx?.resume(); });

/* ---- what can you check or pick up, and what are you pointing at ---- */
const dots = world.proxies.map(m => { const el = document.createElement('i'); el.innerHTML = '<svg><use href="#i-ok"/></svg>'; $('#dots').append(el); return { m, id: m.userData.hazard, el, at: m.userData.dot, state: '', x: 0, y: 0, on: false, shown: false }; });
const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), box3 = new THREE.Box3(), v3 = new THREE.Vector3(), to = new THREE.Vector3();
function behindRack(p, margin = 0.6) {   // is a rack in between?
  to.copy(p).sub(camera.position); const far = to.length(); ray.ray.set(camera.position, to.normalize());
  return world.aabbs.some(b => { box3.min.set(b.x0 + 0.1, 0, b.z0 + 0.1); box3.max.set(b.x1 - 0.1, b.h ?? 7, b.z1 - 0.1); const q = ray.ray.intersectBox(box3, v3); return q && q.distanceTo(camera.position) < far - margin; });
}
function placeDots() {
  for (const d of dots) {
    const far = d.at.distanceTo(camera.position); let on = mode === 'play' && !P.frozen && far < (d.id === 'film' ? 6 : SPOTS[d.id]?.far || 7) && !(d.id === 'film' && !world.hazards.film.visible);
    if (on) { v3.copy(d.at).project(camera); on = v3.z < 1 && Math.abs(v3.x) < 0.97 && Math.abs(v3.y) < 0.95; d.x = (v3.x + 1) / 2 * innerWidth; d.y = (1 - v3.y) / 2 * innerHeight; if (on) on = !behindRack(d.at); }
    d.on = on; if (on) d.el.style.transform = `translate(${d.x.toFixed(1)}px,${d.y.toFixed(1)}px)`; if (on !== d.shown) { d.shown = on; d.el.classList.toggle('on', on); }
    if (d.el.dataset.s !== d.state) d.el.dataset.s = d.state;
  }
}
function aim(x, y, reach) {
  const free = dots.filter(d => d.on && !d.state).map(d => ({ d, r: Math.hypot(d.x - x, d.y - y) })).sort((a, b) => a.r - b.r)[0]; if (free && free.r < reach) return { dot: free.d };
  v2.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(v2, camera);
  const list = gate?.type === 'pick' ? gate.pick.boxes.filter(b => !b.userData.taken) : gate?.type === 'gear' ? world.gear.items.filter(m => !m.userData.worn) : [], hits = ray.intersectObjects([...list, ...dots.filter(d => !d.state && d.id !== 'film' || (d.id === 'film' && !d.state && world.hazards.film.visible)).map(d => d.m)], false);
  for (const h of hits) { if (h.distance > 12) continue; if (!h.object.userData.hazard) return { box: h.object }; const d = dots.find(d => d.m === h.object); if (!behindRack(h.point, 0.9)) return { dot: d }; }
  return {};
}
function act(x, y) { if (mode !== 'play' || P.frozen) return; const a = aim(x, y, pc ? 30 : 44); if (a.box) takeBox(a.box); else if (a.dot) report(a.dot.id); }
let tagged = '';
function showAim() {   // the name of what you point at (computer) or what is nearest to the middle (touch)
  let a = {}; if (mode === 'play' && !P.frozen) { if (pc) a = aim(locked ? innerWidth / 2 : cursor.x, locked ? innerHeight / 2 : cursor.y, 30); else { const d = dots.filter(d => d.on && !d.state).map(d => ({ d, r: Math.hypot(d.x - innerWidth / 2, d.y - innerHeight * 0.47) })).sort((p, q) => p.r - q.r)[0]; if (d && d.r < innerWidth * 0.36) a = { dot: d.d }; } }
  for (const d of dots) d.el.classList.toggle('aim', d === a.dot); const tag = $('#tag');
  if (gate?.pick?.want) for (const b of gate.pick.boxes) b.userData.edge.visible = b === a.box;
  const name = a.dot ? t['i' + a.dot.m.userData.key] : a.box && pc ? (a.box.userData.item ? t['g' + gearName(a.box.userData.item)] : a.box.userData.bag ? t.iBag : t.iBox) : '', act = a.dot ? t[SPOTS[a.dot.id]?.act] || t.toReport : a.box?.userData.item ? t.toWear : t.toGrab;
  if (gate?.type === 'gear' && !P.frozen) for (const m of world.gear.items) { const u = m.userData; if (!u.worn) u.obj.position.x += (u.home.x + (m === a.box ? 0.07 : 0) - u.obj.position.x) * 0.25; } document.body.classList.toggle('aiming', !!name);
  if (name) { const label = name + '|' + act; if (label !== tagged) { tagged = label; tag.querySelector('b').textContent = name; tag.querySelector('span').textContent = act; } let x, y; if (a.dot?.on) { x = a.dot.x; y = a.dot.y; } else { x = locked || !pc ? innerWidth / 2 : cursor.x; y = locked || !pc ? innerHeight / 2 : cursor.y; } tag.style.transform = `translate(${clamp(x, 90, innerWidth - 90).toFixed(0)}px,${(y + 24).toFixed(0)}px)`; }
  tag.classList.toggle('on', !!name);
}
function report(id) {
  const d = dots.find(d => d.id === id); if (d.state) return; reported.add(id); for (const q of dots) if (q.id === id) q.state = q.m.userData.fine ? 'fine' : 'sent';
  if (d.m.userData.fine) { audio.tick(); toast(t['i' + d.m.userData.key], t.fine, 'calm'); return; }
  marks[id] = rec.length; audio.good();
  if (id === 'film') { toast(t.reported, t.filmDone); world.hazards.film.visible = false; if (world.hazards.filmAfter) world.hazards.filmAfter.visible = true; gates.find(g => g.id === 'film').done = true; if (gate?.id === 'film') finishGate(); return; }
  results[id] = 'ok'; toast(t[SPOTS[id].said] || t.reported, t['r' + SPOTS[id].key]); if (id === 'jam') { audio.lock(); world.jam.set(false); } if (id === 'guard') later(0.5, () => { audio.lock(); world.fix(id); }); if (id === 'height') later(0.8, () => { audio.lock(); world.fix(id); }); if (id === 'glass' && Math.abs(P.s + 0.5 - sAt(id)) > 2.1) { world.fix(id); if (P.s < sAt(id)) detour = [sAt(id) - 1.5, sAt(id) + 1.5]; } if (id === 'dock') later(0.7, () => { audio.lock(); lorry.on = false; world.dock.set(0, 'green'); });
}
const lorry = { on: true, v: 0, go: false };   // the truck with your last box: engine running, not locked to the dock
function stepLorry(dt, me) {
  if (!site.hazards.dock) return;
  if (lorry.go) { lorry.v = Math.min(5, lorry.v + dt * 1.5); world.dock.set(world.dock.gone + lorry.v * dt, 'red'); }
  audio.lorry(lorry.on ? clamp(1 - (Math.hypot(me.x - site.hazards.dock.x, me.z - site.size.z) - 2) / 13, 0, 1) ** 2 * clamp(1 - world.dock.gone / 14, 0, 1) : 0, lorry.v);
}
function hearBelts(me) { if (!world.belts) return; let v = 0, w = 0; for (const [x0, x1, z, run] of world.belts) { const d = clamp(1 - (Math.hypot(me.x - clamp(me.x, x0, x1), me.z - z) - 1) / 8, 0, 1) ** 2; if (d * run() > v * w) { v = d; w = run(); } } audio.belts(v, w); }
function closeDock() { audio.door(); tween(1.5, k => { world.openDoor.position.y = 3.05 * (1 - ease(k)); }, () => { world.dayLight.visible = false; }); }
function finishGate() { gate.done = true; gate = null; hint(''); scanner(); }

/* ---- lifting: everything below moves your feet, the box and the hands; the body follows from where the hands have to be ----
   stage: reach (walk up, bend, take hold) > pull (slide it out) > lift (straighten your legs) > carry (turn with your feet) > place > go */
let carry = null, falling = null, lifts = {}, liftAt = null, liftBad = null, handOn = 1;   // handOn: how much you hold the handle of the cart
const V3 = THREE.Vector3, gl = new V3(), gr = new V3(), hl = new V3(), hr = new V3(), wp = new V3(), qa = new THREE.Quaternion(), CHEST = 1.2, SHOULDER = 0.31;
const base = () => beside(at(P.s), heading(P.s), P.o), feet = (x, z) => { const q = base(); P.off ||= { x: 0, z: 0 }; P.off.x = x - q.x; P.off.z = z - q.z; };
const onCart = (x, z) => { const c = Math.cos(P.cartYaw), s = Math.sin(P.cartYaw); return { x: cart.position.x + x * c + z * s, z: cart.position.z - x * s + z * c }; };
const span = (k, a, b) => ease(clamp((k - a) / (b - a), 0, 1)), face = (from, to) => yawTo(to.x - from.x, to.z - from.z);
function seq(steps, end) { const [f, ...rest] = steps; if (!f) { end?.(); return; } const [dur, fn, done] = f(); tween(dur, fn, () => { done?.(); seq(rest, end); }); }   // each step looks at the situation when it starts
function route(...p) {   // a walked line with rounded corners: at(0..1)
  const l = [0]; for (let i = 1; i < p.length; i++) l.push(l[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z));
  const len = l.at(-1), raw = d => { d = clamp(d, 0, len); let i = 1; while (i < p.length - 1 && l[i] < d) i++; const t = (d - l[i - 1]) / Math.max(1e-6, l[i] - l[i - 1]); return { x: lerp(p[i - 1].x, p[i].x, t), z: lerp(p[i - 1].z, p[i].z, t) }; };
  return { len, at(k) { let x = 0, z = 0; for (let i = -2; i <= 2; i++) { const q = raw(k * len + i * 0.07 * clamp(Math.min(k, 1 - k) * 8, 0, 1)); x += q.x / 5; z += q.z / 5; } return { x, z }; } };
}
function step2(x, z, every = 0.62) { const a = here(); feet(x, z); P.bob += Math.hypot(x - a.x, z - a.z); if (P.bob - P.lastStep > every) { P.lastStep = P.bob; audio.step(); } }
const around = to => { const x = to.x - cart.position.x, z = to.z - cart.position.z, c = Math.cos(P.cartYaw), s = Math.sin(P.cartYaw), side = x * c - z * s > 0 ? 1 : -1; return x * s + z * c < 0.1 ? [onCart(side * 0.6, -0.02), to] : [to]; };   // past the end of the handle, not through it
const stride = (r, k) => { const q = r.at(k); step2(q.x, q.z); };
// where two hands hold a box, seen by somebody who looks at it in direction f: g = 0 by the front corners (neighbours in the way) .. 1 by the sides
function grips(c, l, r) {
  const { f, g, w, d, h, p } = c, s = Math.sin(f), o = Math.cos(f), side = lerp(w / 2 - 0.045, w / 2 + 0.042, clamp(g * 2.5, 0, 1)), near = lerp(d / 2 + 0.034, d * 0.16, clamp(g * 1.7 - 0.7, 0, 1)), y = p.y - h * 0.2;
  l.set(p.x - o * side + s * near, y, p.z + s * side + o * near); r.set(p.x + o * side + s * near, y, p.z - s * side + o * near);
}
// two people: one at each end of the box. a = the direction from the box to this person, n = the side of the box that came out of the rack first
function endGrips(c, a, l, r) {
  const { g, p } = c, n = { x: c.nx, z: c.nz }, k = clamp(g * 2, 0, 1), m = clamp(g * 2 - 1, 0, 1), pt = (v, u, t) => v.set(p.x + a.x * u + n.x * t, p.y - (c.h < 0.2 ? 0.01 : c.h * 0.3), p.z + a.z * u + n.z * t);
  const right = -a.x * n.z + a.z * n.x, one = right > 0 ? r : l, two = right > 0 ? l : r;
  pt(one, lerp(c.L / 2 - 0.06, c.L / 2 + 0.036, k), lerp(c.W / 2 + 0.036, 0.115, m)); pt(two, c.L / 2 + 0.036, lerp(c.W / 2 - 0.07, -0.115, span(g, 0, 1)));
}
function pickUp(b, out) {   // what we need to know about a box to handle it
  const q = b.geometry.parameters, f = yawTo(-out.x, -out.z), turn = wrap(b.rotation.y - f), flat = Math.abs(Math.sin(turn)) > 0.7;
  P.frozen = true; P.v = P.vo = 0; hint(''); b.userData.edge.visible = false; b.material.emissiveIntensity = 0;
  return carry = { b, p: b.position.clone(), f, turn, w: flat ? q.depth : q.width, d: flat ? q.width : q.depth, h: q.height, g: 0, reach: 0, stage: 'reach' };
}
const taken = b => { const u = b.userData; u.taken = true; u.takenAt = rec.length; b.castShadow = false; renderer.shadowMap.needsUpdate = true; audio.grab(); };
const loaded = (b, yaw) => { const u = b.userData; carry.held = true; cart.attach(b); b.rotation.set(0, wrap(yaw - P.cartYaw), 0); u.slot = { p: b.position.clone(), y: b.rotation.y }; u.placedAt = rec.length; audio.thud(); boxesDone++; gate.pick.left--; scanner(); };
const letGo = () => { carry = null; P.yaw = wrap(P.yaw); P.off = null; P.dip = P.lean = 0; P.frozen = false; P.look = playT; };
function backToCart(side, z) {   // let go, straighten up and walk back behind the handle
  const c = carry, p = gate.pick, last = p.left === 0, y0 = P.yaw, h = base(), end = last ? heading(P.s) : yawTo(p.look.x - h.x, p.look.z - h.z), turn = wrap(end - y0), r = route(here(), onCart(side * 0.66, Math.min(z, -0.42)), onCart(side * 0.6, -0.1), h); if (last) finishGate();
  c.stage = 'go'; seq([() => [0.28, k => { c.reach = 1 - ease(k); }], () => [Math.max(0.75, r.len / 1.7), k => { stride(r, ease(k)); P.yaw = y0 + turn * span(k, 0.05, 0.85); c.pitch = last ? -0.06 : pitchTo(p.look); }]], letGo);
}
function takeBox(b) {
  if (P.frozen) return;
  if (b.userData.item) { wear(b); return; }
  const p = gate.pick, u = b.userData; if (p.kg && !gate.how) { openLift(b); return; }
  if (p.want && u.shape !== p.want) { audio.wrong(); const x = u.home.p.x; tween(0.3, k => { b.position.x = x + Math.sin(k * 25) * 0.02 * (1 - k); }); gate.wrongT = playT; return; }
  audio.scan(); if (gate.how === 'two') liftTogether(b); else liftAlone(b);
}
const standAt = (p, c, out, gap) => ({ x: p.x + out.x * (c.d / 2 + gap), z: p.z + out.z * (c.d / 2 + gap) });
function walkUp(c, out, gap = 0.4) {   // walk to the box, bend your knees and take hold
  const to = standAt(c.p, c, out, gap), r = route(here(), ...around(to)), y0 = P.yaw, turn = wrap(c.f - y0), dur = clamp(r.len / 1.7, 0.6, 2.4), all = dur + 0.35;
  return [all, k => { const t = k * all; stride(r, ease(Math.min(1, t / dur))); P.yaw = y0 + turn * ease(Math.min(1, t / Math.min(0.8, dur))); c.reach = ease(clamp((t - dur + 0.3) / 0.6, 0, 1)); }];
}
function liftAlone(b) {
  const p = gate.pick, out = p.out, c = pickUp(b, out), home = c.p.clone(), shelf = !!(p.want || p.wall), kg = p.kg, unsafe = !!p.dock && !reported.has('dock'), slot = cart.userData.slots[boxesDone];
  const far = p.dock ? 0 : p.jam ? 0.3 : shelf ? 0.4 : 0.45, hold = c.d / 2 + 0.2, y = CHEST + (0.3 - c.h) / 2; c.g = shelf ? 0 : 1;
  const pull = () => {   // slide it out towards you; halfway your hands move from the corners to the sides
    taken(b); c.stage = 'pull'; const a = here(), q = standAt({ x: home.x + out.x * far, z: home.z + out.z * far }, c, out, 0.24);
    return [far ? (kg ? 0.65 : 0.5) : 0.01, k => { const e = ease(k), m = far ? span(k, 0.3, 1) : 0; c.p.set(home.x + out.x * far * e, home.y + 0.012 * Math.min(1, k * 4), home.z + out.z * far * e); step2(lerp(a.x, q.x, m), lerp(a.z, q.z, m)); if (shelf) c.g = span(k, 0.5, 1); }];
  }, up = () => {   // straighten your legs, the box close to your body
    if (unsafe) { lorry.go = true; audio.air(); }
    c.stage = 'lift'; const a = c.p.clone(), q = here(), z = { x: q.x - out.x * hold, z: q.z - out.z * hold }; return [kg ? 0.85 : 0.6, k => { const e = ease(k), m = span(k, 0.25, 1); c.p.set(lerp(a.x, z.x, m), lerp(a.y, y, e), lerp(a.z, z.z, m)); }];
  };
  if (p.jam && !reported.has('jam')) { seq([() => walkUp(c, out)], () => pinch(b, c, home, out)); return; }
  seq([() => walkUp(c, out), pull, up], () => {
    if (unsafe) { stumble(b, hold); return; }
    c.stage = 'carry'; const dx = cart.position.x - b.position.x, dz = cart.position.z - b.position.z, side = dx * Math.cos(P.cartYaw) - dz * Math.sin(P.cartYaw) < 0 ? 1 : -1, r = route(here(), onCart(side * 0.72, Math.min(slot[2], -0.8))), f0 = c.f;
    let turn = wrap(P.cartYaw + side * Math.PI / 2 - f0); if (Math.abs(turn) > 2.4 && turn * side < 0) turn += side * 2 * Math.PI;   // round the side of the cart without the handle
    const y0 = wrap(P.yaw - f0), dur = Math.max(kg ? 1.25 : 1.1, r.len / 1.35), spin = Math.min(1, 1.15 / dur);
    seq([
      () => [dur, k => { stride(r, ease(k)); c.f = f0 + turn * ease(Math.min(1, k / spin)); P.yaw = c.f + y0 * (1 - Math.min(1, k * 4)); const q = here(); c.p.set(q.x - Math.sin(c.f) * hold, y, q.z - Math.cos(c.f) * hold); }],
      () => { c.stage = 'place'; const a = c.p.clone(), t = onCart(side * slot[0], slot[2]), ty = slot[1] + c.h / 2; return [0.95, k => { const e = span(k, 0, 0.5), low = span(k, 0.36, 1); c.p.set(lerp(a.x, t.x, e), lerp(a.y, ty, low), lerp(a.z, t.z, e)); c.g = 1 - span(k, 0.25, 0.55); }]; },
    ], () => { loaded(b, c.f + c.turn); backToCart(side, slot[2]); });
  });
}
/* ---- two people: one at each end, out of the rack together, round the front of the cart, down together ---- */
function liftTogether(b) {
  const p = gate.pick, out = p.out, h = world.helper, hu = h.userData, f = { x: -Math.sin(P.cartYaw), z: -Math.cos(P.cartYaw) }, q = b.geometry.parameters, c = pickUp(b, out), home = c.p.clone(), slot = cart.userData.slots[boxesDone], R = q.depth / 2 + 0.41, far = 0.62;
  Object.assign(c, { pair: true, L: q.depth, W: q.width, nx: out.x, nz: out.z, ax: f.x, az: f.z, hr: 0 });
  const stand = s => ({ x: home.x + out.x * 0.6 + f.x * s * 0.5, z: home.z + out.z * 0.6 + f.z * s * 0.5 }), me0 = stand(1), he0 = stand(-1), from = { x: he0.x + out.x * 0.35 - f.x * 4.4, z: he0.z + out.z * 0.35 - f.z * 4.4 };
  const his = route(from, he0), mine = route(here(), ...around(me0)), hy = face(he0, home), go = face(from, he0), toBox = face(me0, home), y0 = P.yaw, came = his.len / 2, wait = Math.max(came, mine.len / 1.6);
  const ends = (C, a) => { c.ax = a.x; c.az = a.z; return [{ x: C.x + a.x * R, z: C.z + a.z * R }, { x: C.x - a.x * R, z: C.z - a.z * R }]; };
  h.position.set(from.x, 0, from.z); h.visible = true; hu.rest(); h.rotation.y = go;
  const meet = () => [wait, k => {   // you go and stand ready, your colleague comes to the other end
    const t = k * wait, e = his.at(1 - (1 - Math.min(1, t / came)) ** 1.35); stride(mine, ease(Math.min(1, t * 1.6 / mine.len))); h.position.set(e.x, 0, e.z); h.rotation.y = go + wrap(hy - go) * span(t / came, 0.7, 1); hu.look(camera.position);
    const yaw = toBox + clamp(wrap(face(here(), h.position) - toBox), -1.15, 1.15) * 0.75 * span(k, 0.35, 0.6) * (1 - span(k, 0.8, 1)); P.yaw = y0 + wrap(yaw - y0) * span(k, 0, 0.4); c.pitch = -0.3;
  }], hold = () => { c.pitch = null; return [0.65, k => { c.reach = c.hr = ease(k); }]; };
  const pull = () => {   // both slide it to the edge and step to the ends
    taken(b); c.stage = 'pull'; const a = here(), z = { x: h.position.x, z: h.position.z }, y1 = P.yaw, h1 = h.rotation.y;
    return [1.1, k => {
      const e = ease(k), m = span(k, 0.2, 1); c.p.set(home.x + out.x * far * e, home.y + 0.012 * Math.min(1, k * 5), home.z + out.z * far * e); const [u, v] = ends(c.p, f); step2(lerp(a.x, u.x, m), lerp(a.z, u.z, m)); h.position.set(lerp(z.x, v.x, m), 0, lerp(z.z, v.z, m));
      P.yaw = y1 + wrap(face(u, v) - y1) * m; h.rotation.y = h1 + wrap(face(v, u) - h1) * m; c.g = span(k, 0.45, 1);
    }];
  }, up = () => { c.stage = 'lift'; const y = c.p.y; return [0.6, k => { c.p.y = lerp(y, 1.1, ease(k)); }]; };
  const across = () => {   // turn together: you round the front of the cart, your colleague stays on the rack side
    c.stage = 'carry'; const a = c.p.clone(), t = onCart(0, slot[2]);
    return [2.6, k => {
      const e = span(k, 0, 0.74), th = (span(k, 0.05, 0.7) * 0.66 + span(k, 0.6, 1) * 0.34) * Math.PI / 2, bulge = Math.sin(Math.PI * k) * 0.15, co = Math.cos(th), si = Math.sin(th);
      c.p.set(lerp(a.x, t.x, e) + f.x * bulge, 1.1, lerp(a.z, t.z, e) + f.z * bulge); const [u, v] = ends(c.p, { x: f.x * co + out.x * si, z: f.z * co + out.z * si }); c.nx = out.x * co - f.x * si; c.nz = out.z * co - f.z * si; c.f = yawTo(-c.nx, -c.nz);
      step2(u.x, u.z, 0.5); h.position.set(v.x, 0, v.z); P.yaw = face(u, v); h.rotation.y = face(v, u);
    }];
  }, down = () => { c.stage = 'place'; const y = c.p.y, ty = slot[1] + c.h / 2; return [1.0, k => { c.p.y = lerp(y, ty, ease(k)); }]; };
  seq([meet, hold, pull, up, across, down], () => {
    loaded(b, c.f + c.turn); const side = out.x * Math.cos(P.cartYaw) - out.z * Math.sin(P.cartYaw) > 0 ? 1 : -1; backToCart(side, slot[2]);
    const v = { x: h.position.x, z: h.position.z }, r = route(v, { x: (v.x + he0.x) / 2, z: v.z - f.z }, { x: (v.x + he0.x) / 2, z: v.z - f.z * 8 }); let was = v;
    seq([
      () => [0.35, k => { c.hr = 1 - ease(k); hu.grab(hl, hr, c.hr); }, () => hu.rest()],
      () => { const s0 = h.rotation.y; return [1.1, k => { hu.wave(playT); h.rotation.y = s0 + wrap(face(v, here()) - s0) * ease(k); hu.look(camera.position); }, () => { hu.rest(); hu.look(null); }]; },
      () => [r.len / 1.5, k => { const n = r.at(k); if (Math.hypot(n.x - was.x, n.z - was.z) > 0.002) h.rotation.y += wrap(face(was, n) - h.rotation.y) * 0.16; h.position.set(n.x, 0, n.z); was = n; }, () => { h.visible = false; }],
    ]);
  });
}
/* ---- the body: called every frame before the camera is placed ---- */
function body(dt) {
  const c = carry; if (!c) return; let dip, lean;
  if (!c.held) { c.b.position.copy(c.p); c.b.rotation.set(0, c.f + c.turn, 0); }
  if (c.pair) {
    endGrips(c, { x: c.ax, z: c.az }, gl, gr); if (!c.held) { endGrips(c, { x: -c.ax, z: -c.az }, hl, hr); const u = world.helper.userData; if (c.hr > 0) { u.grab(hl, hr, c.hr); u.look(c.stage === 'carry' ? camera.position : c.p); } }
  } else if (!c.loose) grips(c, gl, gr);
  const q = here(), hd = Math.hypot((gl.x + gr.x) / 2 - q.x, (gl.z + gr.z) / 2 - q.z), y = (gl.y + gr.y) / 2;
  if (c.back) { c.bend = 1.22 * clamp((1.1 - c.p.y) / 0.7, 0.2, 1) * c.reach; lean = 0.7 * Math.sin(c.bend); dip = 0.7 * (1 - Math.cos(c.bend)) + 0.1 * c.reach; }   // straight legs, round back: the wrong way
  else { const v0 = EYE - SHOULDER - y, d = clamp(v0 - 0.42, 0, 0.72), far = Math.sqrt(Math.max(0.02, 0.33 - (v0 - d) ** 2)); dip = d * c.reach; lean = clamp(Math.max(hd + 0.05 - far, d * 0.22), 0, 0.45) * c.reach; }
  const e = 1 - Math.exp(-dt * 22); P.dip += (dip - P.dip) * e; P.lean += (lean - P.lean) * e; if (c.still) return;
  const ex = q.x - Math.sin(P.yaw) * P.lean, ez = q.z - Math.cos(P.yaw) * P.lean, up = c.stage === 'carry' ? (c.pair ? 0.2 : 0.1) : 0.02, aim = c.pitch ?? Math.atan2(c.p.y + up - (EYE - P.dip), Math.max(0.18, Math.hypot(c.p.x - ex, c.p.z - ez))) * 0.82;
  P.pitch += (clamp(aim, -1.25, 0.2) - P.pitch) * (1 - Math.exp(-dt * 7));
}
function moveHands(dt) {   // after the camera is in place
  const grip = carry && carry.reach > 0.001, free = P.frozen && (P.off || carry), push = !grip && !free && Math.abs(P.back?.x || 0) < 0.12 && (P.stepBack || 0) < 0.12 && Math.abs(wrap(P.yaw - P.cartYaw)) < 0.75 ? 1 : 0; handOn += clamp(push - handOn, -dt * 5, dt * 5); let k = 0, l = gl, r = gr;
  if (grip) { k = carry.reach; handOn = 0; } else if (handOn > 0) { const a = onCart(-0.2, -0.352), b = onCart(0.2, -0.352); l = wp.set(a.x, 1.012, a.z); r = wr.set(b.x, 1.012, b.z); k = ease(handOn); }   // looking aside: you let go of the handle
  hands.visible = k > 0.02; hands.userData.on = grip ? 'box' : 'cart'; if (hands.visible) hands.userData.pose(camera.position, P.yaw, l, r, k, carry?.bend || 0);
}
const wr = new V3();
/* ---- how do you lift this one? ---- */
const heavy = kg => kg > site.lift.alone, fill = s => s.replace('{kg}', gate.pick.kg).replace('{max}', site.lift.alone);
function openLift(b, wrong) {
  mode = 'lift'; release(); hint(''); unlock(); audio.scan(); const kg = gate.pick.kg; $('#lTitle').textContent = gate.pick.bags ? t.liftQBag : t.liftQ; $('#lKg').textContent = kg + ' kg'; $('#lKg').className = heavy(kg) ? 'heavy' : '';
  for (const el of document.querySelectorAll('#lift [data-how]')) { const how = el.dataset.how; el.querySelector('span').textContent = t['lift_' + how]; if (!wrong) el.disabled = false; if (wrong === how) el.disabled = true; el.onclick = () => { $('#lift').hidden = true; mode = 'play'; lock(); lift(b, how); }; }
  $('#lift').hidden = false;
}
function lift(b, how) {
  const { id, kg } = gate.pick, good = heavy(kg) ? how === 'two' : how !== 'back', first = !(id in lifts); if (first) lifts[id] = good;
  if (first && results.lift !== 'no') { marks.lift = rec.length; liftAt = b.userData.home.p; if (!good) { results.lift = 'no'; liftBad = heavy(kg) ? 'Heavy' : 'Back'; } else if (site.picks.filter(p => p.kg).every(p => lifts[p.id])) results.lift = 'ok'; }
  if (!good) { strain(b, how); return; }
  audio.good(); if (!heavy(kg)) { gate.how = 'knees'; toast(how === 'two' ? t.liftToo : t.liftGood, fill(how === 'two' ? t.liftTooText : t.liftKnees)); } else { gate.how = 'two'; toast(t.liftGood, fill(t.liftTwo)); } takeBox(b);
}
function pinch(b, c, home, out) {   // the belt was still running: it takes the crate and your hands along
  results.jam = 'no'; reported.add('jam'); dots.find(d => d.id === 'jam').state = 'sent'; marks.jam = rec.length; c.back = false; audio.grab(); const q0 = here(), y = home.y;
  seq([
    () => [0.45, k => { c.p.set(home.x + out.x * 0.05 * Math.sin(k * 22) * k, y + 0.006 * Math.sin(k * 47), home.z + out.z * 0.05 * Math.sin(k * 22) * k); P.shake = 0.004 * k; }],
    () => { audio.shock(); audio.strain(); navigator.vibrate?.([60, 40, 150]); flash(); return [0.22, k => { const e = k * k; c.p.set(home.x - out.x * 0.24 * e, y, home.z - out.z * 0.24 * e); step2(q0.x - out.x * 0.1 * e, q0.z - out.z * 0.1 * e, 9); P.shake = 0.05; }]; },
    () => { audio.lock(); world.jam.set(false); return [0.5, k => { P.shake = (1 - k) * 0.03; c.reach = 1 - 0.6 * ease(k); step2(lerp(q0.x - out.x * 0.1, q0.x + out.x * 0.12, ease(k)), lerp(q0.z - out.z * 0.1, q0.z + out.z * 0.12, ease(k)), 9); }, () => { P.shake = 0; }]; }, () => [0.5, () => {}],
  ], () => modal('hand', t.jamT, t.jamX, () => {
    const r0 = c.reach, r = route(here(), ...around(here()).slice(0, -1), base()), y0 = P.yaw, l = gate.pick.look, w = base(), turn = wrap(yawTo(l.x - w.x, l.z - w.z) - y0); c.still = false; c.pitch = pitchTo(l); toast(t.jamOff);
    tween(Math.max(0.6, r.len / 1.8), k => { stride(r, ease(k)); P.yaw = y0 + turn * ease(k); c.reach = r0 * (1 - span(k, 0, 0.5)); }, () => { b.position.copy(home); b.rotation.y = b.userData.home.y; letGo(); b.userData.edge.visible = true; });
  }));
}
function strain(b, how) {   // the wrong way: it hurts, or the box does not move
  const tooHeavy = heavy(gate.pick.kg), out = gate.pick.out, c = pickUp(b, out), home = c.p.clone(), up = tooHeavy ? 0.03 : 0.16, from = here(); c.g = 1; c.back = how === 'back';
  seq([
    () => walkUp(c, out, c.back ? 0.52 : 0.4),
    () => { audio.grab(); const p0 = P.pitch; c.still = true; return [0.75, k => { c.p.y = home.y + up * Math.sin(Math.min(1, k * 1.25) * Math.PI / 2) + Math.sin(k * 60) * 0.002; P.pitch = p0 + 0.08 * k; P.shake = 0.004 + k * 0.01; }]; },
    () => { audio.strain(); flash(); navigator.vibrate?.(140); const y1 = c.p.y; P.shake = 0.03; return [0.16, k => { c.p.y = lerp(y1, home.y, k * k); }, () => { audio.thud(); P.shake = 0; }]; },
    () => [0.45, k => { c.reach = 1 - 0.45 * ease(k); }], () => [0.45, () => {}],
  ], () => modal('lift', tooHeavy ? t.liftHeavyT : t.liftBackT, fill(tooHeavy ? t.liftHeavyX : t.liftBackX), () => {
    const r0 = c.reach, r = route(here(), ...around(here()).slice(0, -1), from), y0 = P.yaw, l = gate.pick.look, w = base(), turn = wrap(yawTo(l.x - w.x, l.z - w.z) - y0); c.still = false; c.pitch = pitchTo(l);
    tween(Math.max(0.6, r.len / 1.8), k => { stride(r, ease(k)); P.yaw = y0 + turn * ease(k); c.reach = r0 * (1 - span(k, 0, 0.5)); }, () => { b.position.copy(home); b.rotation.y = b.userData.home.y; letGo(); b.userData.edge.visible = true; openLift(b, how); });
  }));
}

/* ---- at the entrance: put on what is needed here ---- */
const dress = () => { const on = id => world.gear.items.some(m => m.userData.item === id && m.userData.worn); hands.userData.dress(on('gloves'), on('shirt')); };
const gearName = id => id[0].toUpperCase() + id.slice(1);
function wear(m) {
  const u = m.userData, o = u.obj, n = gearName(u.item), Q = 0.8; if (u.worn) return;   // Q: how long the moves take
  if (!u.ok) { audio.wrong(); toast(t['g' + n], t['x' + n], 'bad'); tween(0.4, k => { o.position.z = u.home.z + Math.sin(k * 22) * 0.025 * (1 - k); }); return; }
  u.worn = true; P.frozen = true; hint(''); const boots = u.item === 'boots', gloves = u.item === 'gloves', away = P.back.x, from = { x: here().x + away, z: here().z }, near = { x: site.gear.x + (boots ? 0.92 : 0.69), z: u.home.z }, y0 = P.yaw, p0 = P.pitch, hold = new V3();
  feet(from.x, from.z); P.back.x = 0; const c = carry = { loose: true, held: true, p: new V3(), reach: 0, stage: 'wear' }, past = { x: 1.0, z: from.z }, r = route(here(), past, near), side = boots ? 0.155 : u.item === 'muffs' ? 0.125 : gloves ? 0.1 : 0.15;
  const hands2 = () => { hold.copy(o.position); hold.y += boots ? 0.16 : -0.13; c.p.copy(hold); gl.set(hold.x + (boots ? 0.02 : 0.03), hold.y, hold.z + side); gr.set(gl.x, hold.y, hold.z - side); };   // you face the wall: left is towards + z
  hands2(); const walk = Math.max(0.5, r.len / 1.5) * Q, go = wrap(Math.PI / 2 - y0), steps = [
    () => [walk + 0.15, k => { const t = k * (walk + 0.15); stride(r, ease(Math.min(1, t / walk))); P.yaw = y0 + go * ease(Math.min(1, t / walk)); c.reach = ease(clamp((t - walk + 0.35) / 0.55, 0, 1)); }, () => audio.cloth()],
    ...boots ? [
      () => { const a = o.position.clone(), turn = wrap(P.yaw + Math.PI / 2 - o.rotation.y), r0 = o.rotation.y; return [1.15 * Q, k => { const e = span(k, 0.1, 0.6), low = span(k, 0.4, 1); o.position.set(lerp(a.x, near.x - 0.2, e), lerp(a.y, 0, low) + Math.sin(Math.PI * clamp(k / 0.55, 0, 1)) * 0.1, a.z); o.rotation.y = r0 + turn * e; step2(near.x + 0.16 * span(k, 0.1, 0.5), near.z); hands2(); }, () => audio.thud()]; },
      () => [0.3 * Q, k => { c.reach = 1 - ease(k); c.p.y = lerp(0.1, 0.7, k); }],
      () => { audio.step(); later(0.25, () => audio.step()); const a = here(); return [0.6 * Q, k => { step2(lerp(a.x, near.x - 0.02, ease(k)), near.z, 9); c.pitch = lerp(-0.9, p0, ease(k)); if (k > 0.55) o.visible = false; }]; },
    ] : [
      () => { const a = o.position.clone(), b = { x: near.x - 0.36, y: gloves ? 1.42 : 1.6 }; return [0.6 * Q, k => { const e = span(k, 0.2, 1); o.position.set(lerp(a.x, b.x, e), a.y + 0.05 * span(k, 0, 0.25) + (b.y - a.y - 0.05) * e, a.z); step2(near.x + 0.12 * e, near.z); hands2(); }]; },   // off its hanger, in front of you
      () => { const a = o.position.clone(); audio.cloth(); if (gloves) return [0.6 * Q, k => { const e = ease(k); if (k > 0.45 && o.visible) { o.visible = false; dress(); } hold.set(a.x - 0.02, a.y - 0.14, a.z); c.p.copy(hold); const w = side - 0.05 * Math.sin(Math.PI * e); gl.set(hold.x + 0.03, hold.y + 0.03 * Math.sin(k * 9), hold.z + w); gr.set(gl.x, hold.y - 0.03 * Math.sin(k * 9), hold.z - w); }]; c.pitch = -0.12; return [0.55 * Q, k => { const e = ease(k); o.position.set(lerp(a.x, here().x + 0.05, e * e), a.y + 0.42 * Math.sin(Math.min(1, k * 1.25) * Math.PI / 2), a.z); hands2(); }, () => { o.visible = false; dress(); }]; },   // over your head
      () => [0.35 * Q, k => { c.reach = 1 - ease(k); }],
    ],
  ];
  seq(steps, () => {
    world.gear.ticks[u.item].visible = true; const all = world.gear.items.every(i => !i.userData.ok || i.userData.worn), y1 = P.yaw, a = here(), h = base(), back = route(a, past, { x: all ? h.x : h.x + away, z: h.z }), turn = all ? wrap(heading(P.s) - y1) : wrap(yawTo(world.gear.look.x - h.x - away, world.gear.look.z - h.z) - y1); c.pitch = all ? -0.06 : p0;
    if (all) { audio.good(); toast(t.gearDone, t.gearDoneText); finishGate(); }
    tween(Math.max(0.7, back.len / 1.5) * Q, k => { stride(back, ease(k)); P.yaw = y1 + turn * span(k, 0.1, 1); P.back.x = 0; }, () => { if (!all) P.back.x = away; letGo(); });
  });
}

/* ---- the two kinds of accident that almost happen ---- */
function flash() { $('#vignette').classList.add('on'); later(0.35, () => $('#vignette').classList.remove('on')); }
function nearMiss(c) {
  c.near = true; c.truck.hold = true; marks[c.id] = rec.length; P.v = P.vo = 0; P.frozen = true; audio.shock(); if (!c.truck.hoist) audio.horn(); navigator.vibrate?.([60, 40, 120]); flash();
  const q = here(), y0 = P.yaw, over = c.truck.hoist, h = heading(P.s), p0 = P.pitch, turn = wrap((over ? h : yawTo(c.truck.x - q.x, c.truck.z - q.z)) - y0), fall = ahead(q, h, 2.0);
  tween(0.32, k => { P.yaw = y0 + turn * ease(k); P.pitch = lerp(p0, over ? 0.45 : 0.04, k); P.shake = (1 - k) * 0.05; }, () => {
    if (over) { world.drop(fall.x, fall.z); later(0.12, () => tween(0.42, k => { P.pitch = lerp(0.45, -0.62, k * k); })); later(0.5, () => audio.thud()); }   // you see it come down in front of your cart
    later(over ? 1.5 : 0.65, () => modal('warn', t.nearT, t['near' + SPOTS[c.id]?.key] || t.nearCross, () => {
    const s0 = P.s, back = Math.min(s0, c.lineS - 0.35), y1 = P.yaw, p1 = P.pitch, home = wrap(heading(back) - y1); tween(0.8, k => { P.s = lerp(s0, back, ease(k)); P.yaw = y1 + home * ease(k); if (over) P.pitch = lerp(p1, -0.05, ease(k)); }, () => { P.yaw = wrap(P.yaw); P.frozen = false; c.truck.hold = false; });
  }));
  });
}
function stumble(b, hold) {   // the red light was not reported: the truck drives off while you stand on the edge with the box
  results.dock = 'no'; reported.add('dock'); dots.find(d => d.id === 'dock').state = 'sent'; const d = site.hazards.dock, c = carry, f0 = c.f, y0 = P.yaw, q = here(), D = site.size.z; c.stage = 'carry'; c.pitch = -0.62;
  tween(0.5, k => { P.yaw = y0 + wrap(f0 - y0) * ease(k); c.p.y += 0.0006 * Math.sin(k * 40); }, () => {   // the box slips out of your hands into the gap, and you step back
    marks.dock = rec.length; audio.shock(); audio.horn(); navigator.vibrate?.([60, 40, 150]); flash(); const from = c.p.clone(), end = new V3(d.x + 0.12, -1.03, D + 0.72), q0 = b.quaternion.clone(); c.held = c.loose = true; falling = b; c.pitch = -0.8; const gl0 = gl.clone(), gr0 = gr.clone(), wide = gl0.clone().sub(gr0).normalize();   // your hands open first, then the box drops between them
    tween(0.6, j => { b.position.lerpVectors(from, end, j); b.position.y = lerp(from.y, end.y, j * j); b.quaternion.copy(q0).multiply(qa.setFromEuler(new THREE.Euler(-j * 1.57, Math.max(0, j - 0.45) * 0.9, 0))); const o = 0.07 * Math.min(1, j * 7); gl.copy(gl0).addScaledVector(wide, o); gr.copy(gr0).addScaledVector(wide, -o); c.reach = 1 - 0.7 * span(j, 0.45, 1); P.shake = (1 - j) * 0.04; }, () => { P.shake = 0; audio.thud(); });
    tween(0.7, j => step2(lerp(q.x, d.x - 0.05, ease(j)), lerp(q.z, D - 0.22, ease(j)), 0.3));
    later(1.9, () => modal('dock', t.dockT, t.dockFall, () => {
      const a = route(here(), ...around(here()).slice(0, -1), base()), y1 = P.yaw, look = gate.pick.look, w = base(), home = wrap(yawTo(look.x - w.x, look.z - w.z) - y1), r0 = c.reach; c.pitch = -0.1; c.stage = 'back'; closeDock(); toast(t.dockShut);
      tween(Math.max(1.6, a.len / 1.9), k => { stride(a, ease(k)); P.yaw = y1 + home * span(k, 0, 0.8); c.reach = r0 * (1 - span(k, 0, 0.3)); }, () => { falling = null; letGo(); homeBox(b); b.position.z = gate.pick.dock.floor; b.userData.edge.visible = true; b.userData.takenAt = 1e9; renderer.shadowMap.needsUpdate = true; });
    }));
  });
}

/* ---- what you would hear, also on the screen: a forklift is near, where it is, and whether it is coming at you ---- */
let warned = '', warnDir = ''; const buzzed = new Set();   // one short buzz when it comes near, one double buzz when it turns red
function warn(me, nose) {
  let now = null;
  for (const c of [...crossings, behind]) {
    const b = c.truck; if (b.state !== 'run' || c.done) continue;
    const dx = b.x - me.x, dz = b.z - me.z, dist = Math.hypot(dx, dz), along = -(dx * b.dir.x + dz * b.dir.z); if (dist > 13 || along < -1) continue;   // too far to hear, or already past you
    const soon = along / b.cfg.speed < 3, red = b.hold || (soon && c !== behind && (inFront(b, me, -1, 99, 1.7) || inFront(b, nose, -1, 99, 1.3) || (P.v > 0.5 && P.s > c.lineS - 1.2)));
    if (!now || red > now.red || (red === now.red && dist < now.dist)) now = { id: c.id || 'behind', kind: b.cfg.kind, red, dist, a: wrap(yawTo(dx, dz) - P.yaw), back: b.cfg.reversing };
  }
  const el = $('#alert'), edge = $('#edge'), key = now ? now.id + (now.red ? '!' : '') : '';
  if (key !== warned) { if (now && !buzzed.has(key) && !buzzed.has(now.id + '!')) { buzzed.add(key); navigator.vibrate?.(now.red ? [90, 50, 90] : 70); } if (!now) { el.classList.remove('on'); edge.className = ''; } warned = key; warnDir = now ? warnDir : ''; }
  if (!now) return;
  const half = Math.min(0.6, Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect)), off = Math.abs(now.a), keep = d => warnDir === d ? 0.15 : 0, dir = off < half + keep('mid') ? 'mid' : off > 2.3 - keep('rear') ? 'rear' : now.a > 0 ? 'left' : 'right'; warnDir = dir;
  el.className = `on ${dir}${now.red ? ' red' : ''}`; edge.className = `${dir}${now.red ? ' red' : ''}`; el.querySelector('.dir').style.transform = `rotate(${(-now.a * 57.3).toFixed(0)}deg)`;
  const word = now.back ? t.aBack : { mid: t.aAhead, rear: t.aBehind, left: t.aLeft, right: t.aRight }[dir]; const said = (now.kind || '') + word; if (el.dataset.w !== said) { el.dataset.w = said; el.querySelector('b').textContent = now.kind ? t['a' + now.kind[0].toUpperCase() + now.kind.slice(1)] : t.aTruck; icon(el.querySelectorAll('use')[1], now.kind || 'truck'); el.querySelector('span').textContent = word; }
}

/* ---- one step of the walk ---- */
const here = () => { const p = beside(at(P.s), heading(P.s), P.o); return { x: p.x + (P.off?.x || 0), z: p.z + (P.off?.z || 0) }; };
const pitchTo = l => { const q = beside(at(P.s), heading(P.s), P.o); return Math.atan2(l.y - EYE, Math.hypot(l.x - q.x, l.z - q.z)) * 0.85; };
// for the replay: which box moves and where your hands are
const held = () => { const b = falling || (carry && !carry.held && carry.b); return b ? [boxes.indexOf(b), ...b.position.toArray(), b.rotation.y] : null; };
const holds = () => { if (carry && carry.reach > 0.02) return [...gl.toArray(), ...gr.toArray(), carry.reach]; if (P.off) return null; const l = onCart(-0.2, -0.352), r = onCart(0.2, -0.352); return [l.x, 1.0, l.z, r.x, 1.0, r.z, 1]; };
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
  if (behind.state === 'wait' && gate?.id === PB.at && playT - gate.t0 > 0.3) { behind.state = 'run'; behind.truck.state = 'run'; behind.truck.obj.visible = true; }
  const give = inFront(behind.truck, me, 1.5, 6.5, 1.5) || inFront(behind.truck, nose, 1.5, 6.5, 1.1); if (give && !behind.truck.hold) audio.horn(); behind.truck.hold = give;
  for (const c of [...crossings, behind]) stepTruck(c, dt);
  if (behind.state === 'run') { const b = behind.truck, d = Math.hypot(b.x - me.x, b.z - me.z), gap = Math.max(0, Math.abs(b.z - me.z) - 0.55); if (!P.frozen && Math.abs(b.x - me.x) < 6 && Math.abs(wrap(yawTo(b.x - me.x, b.z - me.z) - P.yaw)) < 0.6) behind.seen = true; if (d < behind.min) { behind.min = d; behind.side = gap; behind.atShelf = gate?.id === PB.at; marks.behind = rec.length; } }
  stepLorry(dt, me); hearBelts(me); hints(); warn(me, nose);
  for (const id of passing) if (results[id] === undefined && P.s > sAt(id) + SPOTS[id].pass) results[id] = 'no';

  recT -= dt; if (recT <= 0) { recT += 0.1; rec.push({ x: me.x, z: me.z, yaw: P.yaw, v: Math.hypot(P.v, P.vo), cart: [q.x, q.z, P.cartYaw], dock: [world.openDoor.position.y, world.dock.gone, world.dock.color], run: world.jam?.on, fix: world.fixes?.(), box: held(), me: holds(), him: carry?.pair && !carry.held && carry.hr > 0.02 ? [...hl.toArray(), ...hr.toArray(), carry.hr] : null, help: world.helper.visible ? [world.helper.position.x, world.helper.position.z, world.helper.rotation.y] : null, trucks: trucks.map(t => t.obj.visible ? [t.x, t.z, t.speed] : null) }); }
  for (const c of trucks) { const dx = c.x - me.x, dz = c.z - me.z, d = Math.hypot(dx, dz), a = wrap(yawTo(dx, dz) - P.yaw); if (c.obj.visible) audio.truck(c.id, d, -Math.sin(a), c.speed, (c.cfg.reversing || c.hoist) && c.state === 'run' && !c.hold, dt); }
}
const passing = site.scored.filter(id => SPOTS[id].pass);
// The forklift behind the shelf is not a scored situation: its driver sees you and gives way, and you cannot walk into its side.
function inFront(b, q, from, to, wide) { if (b.state !== 'run') return false; const f = (q.x - b.x) * b.dir.x + (q.z - b.z) * b.dir.z, l = Math.abs((q.x - b.x) * b.dir.z - (q.z - b.z) * b.dir.x); return l < wide && f > from && f < to; }
function blockedBy(b, s) { const q = beside(at(s + 0.25), heading(s), P.o); const f = b.front + 0.5, r = -b.rear - 0.4; return inFront(b, q, r, f, 1.5) || inFront(b, ahead(q, heading(s), NOSE), r, f, 0.85); }
function arrive(g) {
  gate = g; if (g.type === 'end') { finish(); return; } P.v = 0;
  const y0 = P.yaw, p0 = P.pitch, look = (yaw, pitch) => { const turn = wrap(yaw - y0); P.frozen = true; tween(0.45, k => { P.yaw = y0 + turn * ease(k); P.pitch = lerp(p0, pitch, ease(k)); }, () => { P.yaw = wrap(P.yaw); P.frozen = false; P.look = playT; }); };
  if (g.type === 'film') look(heading(P.s), -0.42);
  if (g.type === 'gear') { g.t0 = playT; const q = here(); look(yawTo(g.look.x - q.x, g.look.z - q.z), pitchTo(g.look)); }
  if (g.type === 'pick') { audio.scan(); g.t0 = playT; const q = here(), l = g.pick.look; look(yawTo(l.x - q.x, l.z - q.z), pitchTo(l)); if (!g.pick.want) for (const b of g.pick.boxes) b.userData.edge.visible = true; }
}
// Did you have the forklift in view while it was still coming? Once is enough, and it does not matter whether you also looked the other way.
function comesIntoView(c, q) {
  const b = c.truck, p = ptAt(c.cfg.at), left = (p.x - b.x) * b.dir.x + (p.z - b.z) * b.dir.z; if (left < 2 || left > 16) return false;   // already in front of you, or too far away
  const half = Math.min(0.6, Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + 0.1); return Math.abs(wrap(yawTo(b.x - q.x, b.z - q.z) - P.yaw)) < half && !behindRack(wp.set(b.x, 1.2, b.z));
}
function stepCrossing(c, q, nose, dt) {
  if (c.state === 'wait' && P.s >= c.atS - c.cfg.lead) { c.state = 'run'; c.truck.state = 'run'; c.truck.obj.visible = true; }
  if (c.state !== 'run' || c.done) return;
  const b = c.truck, front = c.cfg.reversing ? 1.35 : b.front, rear = c.cfg.reversing ? 2.1 : b.rear;
  if (!c.near && Math.abs(P.v) < 0.12 && P.s > c.lineS - 2.6 && P.s < c.lineS + 0.55) c.stop += dt;
  if (!c.near && !P.frozen && b.state === 'run' && (inFront(b, q, -rear, front + 0.9, 1.05) || inFront(b, nose, -rear, front + 0.9, 0.7))) { nearMiss(c); return; }
  if (!c.seen && b.state === 'run' && comesIntoView(c, q)) c.seen = true;
  const d = Math.hypot(q.x - b.x, q.z - b.z); if (!c.near && d < c.min) { c.min = d; marks[c.id] = rec.length; }
  if (P.s > c.atS + 1.6) { c.done = true; P.min = c.atS + 1.6; results[c.id] = c.near ? 'no' : c.stop <= 0.35 ? 'luck' : c.seen ? 'ok' : 'look'; if (results[c.id] === 'look' && !site.scored.includes(c.id)) toast(t.seeT, t.seeX, 'hint'); }
}
const eye = new V3();
function stepTruck(c, dt) {
  const b = c.truck; if (b.state === 'wait') return;
  const left = b.len - b.d, want = b.hold || b.state === 'end' ? 0 : b.cfg.reversing ? Math.min(b.cfg.speed, Math.max(0.25, left * 1.4)) : b.cfg.speed;
  b.speed = b.hold ? 0 : b.speed + clamp(want - b.speed, -6 * dt, (b.cfg.parked ? 6 : 99) * dt); b.d += b.speed * dt; b.obj.userData.roll(b.speed * dt * (b.cfg.reversing ? -1 : 1));
  if (b.d >= b.len) { b.d = b.len; b.state = 'end'; b.speed = 0; if (!b.cfg.reversing && !b.hoist) b.obj.visible = false; }
  const dr = b.obj.userData.driver; if (b.cfg.reversing && b.state === 'end' && !c.done) dr.wave(playT); else if (c.done) dr.rest();
  dr.look(b.cfg.reversing && b.speed > 0.05 ? eye.set(b.x + b.dir.x * 5 - b.dir.z, 1.2, b.z + b.dir.z * 5 + b.dir.x) : Math.hypot(b.x - camera.position.x, b.z - camera.position.z) < 7 ? camera.position : null); dr.tick(dt);   // looks where the truck goes, and at you when you are near
  placeTruck(b);
}
function hints() {
  if (P.frozen) { hint(''); return; }
  if (gate?.type === 'gear') hint(t.gearHint);
  else if (gate?.type === 'film') hint(pc ? t.filmD : t.film);
  else if (gate?.type === 'pick') { const p = gate.pick; if (p.want) hint(playT - (gate.wrongT ?? -9) < 1.8 ? t.wrong : t.order, 'label'); else hint(p.dock && !reported.has('dock') ? t.dockQ : p.jam && !reported.has('jam') ? t.jamQ : p.bags ? t.grabKgBag : p.kg ? t.grabKg : t.grab); }
  else if (!gates[1].done) hint(P.turned < 0.9 && P.s < 0.4 ? `${t.trLook}. ${TD('howLook')}` : TD('trWalk'));
  else { const c = crossings[0]; hint(!c.done && P.s > c.lineS - 4.4 && P.s < c.atS ? t.cross : ''); }
}
function finish() {
  for (const id of site.scored) results[id] ??= 'no'; audio.good(); audio.quiet(); placeDots();
  modal('ok', t.done, t.doneSub, () => { $('#hud').hidden = true; mode = 'replay'; hands.visible = false; replay.start({ rec, marks, results, behind, t, liftAt, liftBad }); }, true, t.watch);
}
const replay = new Replay({ scene, camera, renderer, world, site, trucks, audio, ptAt, boxes, $, icon, onEnd: showEnd });
let doneAt = new Date();
function showEnd() {
  mode = 'end'; const ok = site.scored.filter(id => results[id] === 'ok').length, m = Math.floor(playT / 60), sec = String(Math.floor(playT % 60)).padStart(2, '0');
  $('#eScore').textContent = t.score.replace('{n}', ok).replace('{m}', site.scored.length); $('#eText').textContent = ok === site.scored.length ? t.scoreAll : t.scoreSome; const list = $('#eList'); list.replaceChildren();
  for (const id of site.scored) { const li = document.createElement('li'), good = results[id] === 'ok'; if (good) li.className = 'ok'; li.innerHTML = `<svg><use href="#i-${SPOTS[id].pic}"/></svg><span></span><svg><use href="#i-${good ? 'ok' : 'no'}"/></svg>`; li.querySelector('span').textContent = t['n' + SPOTS[id].key]; list.append(li); }
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', rnd = crypto.getRandomValues(new Uint8Array(4)); $('#eCode small').textContent = t.code; $('#eCode b').textContent = `D${ok}-${[...rnd].map(n => abc[n % abc.length]).join('')}`; $('#eAgain').textContent = t.again; $('#eSend span').textContent = t.send;
  const row = (id, name, value) => { $(id).hidden = !value; $(id + ' dt').textContent = name; $(id + ' dd').textContent = value; };
  $('#cTitle').textContent = t.cert; row('#cWho', t.cWho, $('#whoIn').value.trim().replace(/\s+/g, ' ')); row('#cDate', t.cDate, new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, { dateStyle: 'long', timeStyle: 'short' }).format(doneAt = new Date())); row('#cSite', t.cSite, site.name);
  $('#eTime').textContent = `${t.time} ${m}:${sec} · ${t.checked.replace('{n}', reported.size)}`; own(); $('#end').hidden = false; $('#end').scrollTop = 0;
}
// The employee sends the result with the app they choose themselves. Nothing goes through us and nothing is stored.
// The message is in the first language of the site: the team leader has to be able to read it.
function resultText() {
  const l = site.languages[0], T = textOf(l), ok = site.scored.filter(id => results[id] === 'ok').length, who = $('#whoIn').value.trim().replace(/\s+/g, ' ');
  return { title: [T.cert, who || site.name].join(' - '), text: [T.cert, '', ...(who ? [`${T.cWho}: ${who}`] : []), `${T.cDate}: ${new Intl.DateTimeFormat(l === 'en' ? 'en-GB' : l, { dateStyle: 'long', timeStyle: 'short' }).format(doneAt)}`, `${T.cSite}: ${site.name}`, T.score.replace('{n}', ok).replace('{m}', site.scored.length), '', ...site.scored.map(id => `${results[id] === 'ok' ? '✓' : '✗'} ${T['n' + SPOTS[id].key]}`), '', `Code: ${$('#eCode b').textContent}`].join('\n') };
}
$('#eSend').onclick = async () => {
  audio.tick(); const r = resultText(), mail = () => { location.href = `mailto:?subject=${encodeURIComponent(r.title)}&body=${encodeURIComponent(r.text.replace(/\n/g, '\r\n'))}`; };
  if (!navigator.share) { mail(); return; } try { await navigator.share(r); } catch (e) { if (e.name !== 'AbortError' && e.name !== 'InvalidStateError') mail(); }   // closed the list themselves: nothing to do
};
// For the warehouse manager: whose demo this is and what can be changed. Values between [ ] are not filled in yet and do not become a link.
function own() {
  const c = site.contact; $('#own').hidden = !c; if (!c) return; $('#ownT').textContent = t.ownT; $('#ownT').hidden = !site.demo; $('#ownText').textContent = `${site.demo ? t.ownText + ' ' : ''}${t.ownAsk}`; const list = $('#ownWho'); list.replaceChildren();
  for (const [kind, to] of [['name', ''], ['email', 'mailto:'], ['phone', 'tel:']]) { const v = c[kind]; if (!v) continue; const real = to && v[0] !== '[', el = document.createElement(real ? 'a' : 'span'); el.textContent = v; if (real) el.href = to + (kind === 'phone' ? v.replace(/[^+\d]/g, '') : v); if (kind === 'name') el.className = 'n'; list.append(el); }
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
  world.live(dt, mode === 'play' ? camera.position : null, trucks); if (world.helper.visible && mode !== 'pause') world.helper.userData.tick(dt); if (mode === 'play') play(dt);
  if (mode === 'replay' || mode === 'end') { replay.step(dt, mode === 'end'); return; }
  if (mode === 'menu') { const m = site.menu || { x: 19.6, z: 24.9, yaw: 0.62 }; menuT += dt; camera.position.set(m.x + Math.sin(menuT * 0.12) * 0.5, m.y ?? 1.9, m.z); camera.rotation.set(m.pitch ?? -0.02, m.yaw + Math.sin(menuT * 0.1) * 0.12, 0); return; }
  if (mode !== 'pause') body(dt); const q = here(), ln = P.lean || 0; q.x -= Math.sin(P.yaw) * ln; q.z -= Math.cos(P.yaw) * ln; const sh = P.shake || 0, b = P.bob / 0.72 * Math.PI; if (gate?.type === 'pick' && mode === 'play') for (const o of gate.pick.boxes) if (!o.userData.taken) o.material.emissiveIntensity = o.userData.edge.visible && !P.frozen ? 0.1 + Math.sin(playT * 5) * 0.1 : 0;
  P.stepBack = lerp(P.stepBack || 0, gate?.pick?.want && !P.frozen ? 0.45 : 0, 1 - Math.exp(-dt * 5));
  P.back = { x: (P.back?.x || 0) + ((gate?.type === 'gear' && !carry ? (camera.aspect < 1 ? 1.0 : 0.95) : 0) - (P.back?.x || 0)) * (1 - Math.exp(-dt * 5)) };
  camera.position.set(q.x + P.back.x + (Math.random() - 0.5) * sh, EYE - P.dip + Math.abs(Math.sin(b)) * 0.028 + (Math.random() - 0.5) * sh, q.z + P.stepBack); camera.rotation.set(P.pitch, P.yaw, Math.sin(b) * 0.0035); camera.updateMatrixWorld();
  moveHands(dt); placeDots(); showAim();
}
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const rawDt = (now - last) / 1000, dt = Math.min(rawDt, 0.05); last = now; if (window.demo.manual) return;
  step(dt); renderer.render(scene, camera);
  if (mode === 'play' && !document.hidden) { slow = rawDt > 0.036 ? slow + rawDt : Math.max(0, slow - rawDt * 2); if (slow > 2.5 && ratio > 0.85) { slow = 0; ratio = Math.max(0.8, ratio * 0.78); renderer.setPixelRatio(ratio); resize(); } }   // slower phones: a little less sharp, still smooth
}
// For tests: run the demo without waiting for real time (see tools/).
window.demo = { manual: false, texts: textOf, step(dt, n = 1) { for (let i = 0; i < n; i++) step(dt); renderer.render(scene, camera); }, get P() { return P; }, get mode() { return mode; }, get gate() { return gate; }, get gates() { return gates; }, get results() { return results; }, get rec() { return rec; }, get marks() { return marks; }, get pc() { return pc; }, get locked() { return locked; }, get reported() { return reported; }, get carry() { return carry; }, me: here, rig: () => holds(), get lifts() { return lifts; },
  crossings, behind, world, camera, renderer, scene, replay, dots, hands, cart, boxes, heading, sAt, total, setHold, report, unreport(id) { reported.delete(id); delete results[id]; dots.find(d => d.id === id).state = ''; }, takeBox, tapAt: act, look, begin, showEnd, reset, site, audio, keys };
reset(); texts(); resize(); step(0); await loading(0.97, 6);
await Promise.race([renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 8000))]); renderer.render(scene, camera); await loading(1, 0.15); document.body.classList.remove('loading');
if (params.has('go')) { $('#menu').hidden = true; begin(); }   // skips the menu, for quick tests
requestAnimationFrame(n => { last = n; frame(n); });
