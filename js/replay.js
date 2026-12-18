// The walk again, seen from above, stopping at every moment that mattered.
import * as THREE from 'three';
import { clamp, lerp, wrap } from './kit.js';
import { person, shadowBlob } from './actors.js';

const sector = (r, angle, color, opacity) => {
  const g = new THREE.CircleGeometry(r, 28, Math.PI / 2 - angle / 2, angle), n = g.attributes.position.count, c = new Float32Array(n * 4).fill(1); for (let i = 0; i < n; i++) c[i * 4 + 3] = i ? 0.05 : 1; g.setAttribute('color', new THREE.BufferAttribute(c, 4));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.rotation.set(-Math.PI / 2, 0, 0, 'YXZ'); m.position.y = 0.06; m.renderOrder = 5; return m;
};

const L = new THREE.Vector3(), R = new THREE.Vector3();
export class Replay {
  constructor(o) {
    Object.assign(this, o); const g = this.group = new THREE.Group(); g.visible = false; this.scene.add(g);
    this.me = person(); this.me.traverse(m => { m.castShadow = false; }); g.add(this.me);
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.6, 36), new THREE.MeshBasicMaterial({ color: this.site.accent, transparent: true, depthWrite: false, toneMapped: false })); halo.rotation.x = -Math.PI / 2; halo.position.y = 0.05; halo.renderOrder = 6; this.me.add(halo);
    this.cone = sector(6.5, 1.15, '#2f8cff', 0.75); g.add(this.cone); this.truckCone = sector(6.5, 0.9, '#ff3038', 0.8); g.add(this.truckCone);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), new THREE.MeshBasicMaterial({ color: '#e0333a', transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); this.ring.rotation.x = -Math.PI / 2; this.ring.renderOrder = 9; g.add(this.ring);
    this.dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.1, 12), new THREE.MeshBasicMaterial({ color: this.site.accent, toneMapped: false, depthWrite: false }), 600); this.dots.frustumCulled = false; this.dots.renderOrder = 4; g.add(this.dots);
    this.clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 3.7); this.cam = new THREE.Vector3(); this.look = new THREE.Vector3();
    this.$('#rNext').onclick = () => { this.audio.tick(); this.next(); };
  }
  start({ rec, marks, results, behind, t, liftAt, liftBad }) {
    Object.assign(this, { rec, t, i: 0, held: null, playing: true, clock: 0 }); this.group.visible = true; this.world.top.visible = false; this.world.dock.roofs(false); this.renderer.clippingPlanes = [this.clip]; this.scene.fog.near = 60; this.scene.fog.far = 160; for (const b of this.boxes) { b.material.emissiveIntensity = 0; b.userData.edge.visible = false; }
    const look = id => results[id] === 'look' ? { text: `${t.seeX} ${t.seeT}.`, res: 'info' } : {}, nearest = p => { let best = 0, d = 1e9; rec.forEach((r, i) => { const q = Math.hypot(r.x - p.x, r.z - p.z); if (q < d) { d = q; best = i; } }); return best; }, hz = this.world.hazards, pick = (id, txt) => ({ ok: t[`p${txt}Ok`], luck: t[`p${txt}Luck`], no: t[`p${txt}No`] })[results[id]];
    const truckOf = id => this.trucks.findIndex(k => k.cfg.id === id), stops = [
      { id: 'rack', pic: 'rack', f: nearest(hz.rackAt), focus: hz.rackAt, r: 1.1, text: pick('rack', 'Rack'), res: results.rack }, { id: 'corner', pic: 'corner', f: marks.corner, truck: truckOf('corner'), text: pick('corner', 'Corner'), res: results.corner, ...look('corner') },
      { id: 'lift', pic: 'lift', f: marks.lift, focus: liftAt, r: 0.9, text: results.lift === 'ok' ? t.pLiftOk : t['pLift' + (liftBad || 'Back')], res: results.lift }, { id: 'exit', pic: 'exit', f: nearest(hz.exitAt), focus: hz.exitAt, r: 1.5, text: pick('exit', 'Exit'), res: results.exit }, { id: 'load', pic: 'load', f: nearest(hz.loadAt), focus: hz.loadAt, r: 1.2, text: pick('load', 'Load'), res: results.load }, { id: 'reverse', pic: 'truck', f: marks.reverse, truck: truckOf('reverse'), text: pick('reverse', 'Reverse'), res: results.reverse, ...look('reverse') },
      { id: 'dock', pic: 'dock', f: marks.dock, focus: hz.dockAt, r: 1.6, text: pick('dock', 'Dock'), res: results.dock },
    ];
    if (behind.atShelf && marks.behind) stops.push({ id: 'behind', pic: 'truck', f: marks.behind, truck: this.trucks.indexOf(behind.truck), text: (behind.seen ? t.pBehindOk : t.pBehindNo).replace('{d}', behind.side.toFixed(1).replace('.', document.documentElement.lang === 'en' ? '.' : ',')), res: behind.seen ? 'ok' : 'info' });
    this.stops = stops.filter(s => s.f != null && s.text).map(s => ({ ...s, f: Math.min(s.f, rec.length - 1) })).sort((a, b) => a.f - b.f); this.k = 0;
    this.trail = []; rec.forEach((r, i) => { const l = this.trail.at(-1); if (!l || Math.hypot(r.x - l.x, r.z - l.z) > 0.45) this.trail.push({ x: r.x, z: r.z, i }); }); const o = new THREE.Object3D(); o.rotation.x = -Math.PI / 2; this.trail.slice(0, 600).forEach((p, n) => { o.position.set(p.x, 0.045, p.z); o.updateMatrix(); this.dots.setMatrixAt(n, o.matrix); }); this.dots.instanceMatrix.needsUpdate = true;
    const d = this.$('#rDots'); d.replaceChildren(...this.stops.map(() => document.createElement('i'))); this.$('#replay').hidden = false; this.$('#rNext').textContent = t.next; this.apply(0); this.cam.set(this.me.position.x, 22, this.me.position.z + 6); this.look.copy(this.me.position);
  }
  stop() { this.group.visible = false; this.world.top.visible = true; this.world.dock.roofs(true); this.renderer.clippingPlanes = []; this.scene.fog.near = 26; this.scene.fog.far = 78; this.$('#replay').hidden = true; this.$('#replay .card').classList.remove('on'); }
  apply(i) {
    const a = this.rec[Math.floor(i)], b = this.rec[Math.min(this.rec.length - 1, Math.floor(i) + 1)], k = i % 1, x = lerp(a.x, b.x, k), z = lerp(a.z, b.z, k), dx = b.x - a.x, dz = b.z - a.z, yaw = a.yaw + wrap(b.yaw - a.yaw) * k;
    this.me.position.set(x, 0, z); const push = a.me && !a.box && Math.hypot(a.x - a.cart[0], a.z - a.cart[1]) < 0.05, body = push ? a.cart[2] : a.box || Math.hypot(dx, dz) <= 0.03 ? yaw : Math.atan2(-dx, -dz); this.me.userData.look(L.set(x - Math.sin(yaw) * 4, 1.3, z - Math.cos(yaw) * 4));   // your body behind the cart, your head where you looked
    this.me.rotation.y += wrap(body - this.me.rotation.y) * 0.25; this.cone.position.set(x, 0.06, z); this.cone.rotation.y = yaw;
    this.trucks.forEach((t, n) => { const p = a.trucks[n], q = b.trucks[n]; t.obj.visible = !!p; if (p) t.obj.position.set(q ? lerp(p[0], q[0], k) : p[0], 0, q ? lerp(p[1], q[1], k) : p[1]); if (p) { const u = t.obj.userData.driver; if (t.cfg.reversing && p[2] > 0.05) { u.rest(); u.look(L.set(t.obj.position.x + t.dir.x * 5 - t.dir.z, 1.2, t.obj.position.z + t.dir.z * 5 + t.dir.x)); } else if (t.cfg.reversing && i > 5 && p[2] < 0.05) { u.look(L.set(x, 1.6, z)); u.wave(this.clock); } else u.look(null); } });
    const mix = (p, q, n) => lerp(p[n], q[n], k), hold = (who, p, q) => { if (!p) { who.userData.grab(null, null, 0); return; } q = q || p; who.userData.grab(L.set(mix(p, q, 0), mix(p, q, 1), mix(p, q, 2)), R.set(mix(p, q, 3), mix(p, q, 4), mix(p, q, 5)), mix(p, q, 6)); }; hold(this.me, a.me, b.me);
    const h = this.world.helper, p = a.help; h.visible = !!p; if (p) { const q = b.help || p; h.position.set(lerp(p[0], q[0], k), 0, lerp(p[1], q[1], k)); h.rotation.y = p[2] + wrap(q[2] - p[2]) * k; hold(h, a.him, b.him); }
    const cart = this.world.cart, c = a.cart, d = b.cart; cart.position.set(lerp(c[0], d[0], k), 0, lerp(c[1], d[1], k)); cart.rotation.y = c[2] + wrap(d[2] - c[2]) * k;
    for (const m of this.boxes) {   // on the shelf, in your hands, or on the cart
      const u = m.userData, n = a.box?.[0] === this.boxes.indexOf(m) ? a.box : null, on = !n && i >= u.placedAt; m.visible = true; if (on) { if (m.parent !== cart) cart.add(m); m.position.copy(u.slot.p); m.rotation.set(0, u.slot.y, 0); continue; }
      if (m.parent === cart) this.world.group.add(m); if (n) { const q = b.box?.[0] === n[0] ? b.box : n; m.position.set(mix(n, q, 1), mix(n, q, 2), mix(n, q, 3)); m.rotation.set(0, n[4] + wrap(q[4] - n[4]) * k, 0); } else { m.position.copy(u.home.p); m.rotation.set(0, u.home.y, 0); }
    }
    this.world.openDoor.position.y = mix(a.dock, b.dock, 0); this.world.dock.set(mix(a.dock, b.dock, 1), a.dock[2]); this.dots.count = Math.max(1, this.trail.filter(p => p.i <= i).length);
  }
  hold(s) {
    this.held = s; const state = s.res === 'ok' ? 'ok' : s.res === 'info' ? 'info' : 'no'; this.$('#rDots').children[this.k].className = state; this.$('#rText').textContent = s.text; this.icon(this.$('#rPic'), s.pic); this.$('#replay .pic').className = 'pic' + (state === 'no' ? ' bad' : state === 'info' ? ' warn' : ''); this.$('#replay .card').classList.add('on'); state === 'ok' ? this.audio.good() : this.audio.wrong();
  }
  next() { if (!this.held) return; this.held = null; this.k++; this.$('#replay .card').classList.remove('on'); if (this.k >= this.stops.length) { this.playing = false; this.$('#replay').hidden = true; this.onEnd(); } }
  step(dt, idle) {
    this.clock += dt; this.me.userData.tick(dt); this.world.helper.userData.tick(dt); for (const t of this.trucks) t.obj.userData.driver.tick(dt); const s = this.stops[this.k], portrait = this.camera.aspect < 1;
    if (this.playing && !this.held && s) {
      const left = s.f - this.i, speed = 10 * (s.truck != null && left < 22 ? 1.4 : clamp(left / 12, 2, 7.5)); this.i = Math.min(s.f, this.i + speed * dt); this.apply(this.i); if (this.i >= s.f) this.hold(s);
    }
    const h = this.held, near = s && s.f - this.i < 25, tr = near && s?.truck >= 0 && s.truck != null ? this.trucks[s.truck] : null; this.truckCone.visible = !!tr?.obj.visible && tr.cfg.load !== false && !idle; this.ring.visible = !!(h?.focus) && !idle; this.cone.visible = !idle;
    if (tr) { this.truckCone.position.set(tr.obj.position.x, 0.07, tr.obj.position.z); this.truckCone.rotation.y = tr.yaw + (tr.cfg.reversing ? Math.PI : 0); }
    if (h?.focus) { this.ring.position.set(h.focus.x, h.id === 'load' ? h.focus.y : 0.1, h.focus.z); this.ring.scale.setScalar(h.r * (1 + Math.sin(this.clock * 6) * 0.08)); this.ring.material.color.set(h.res === 'ok' ? '#17a35b' : '#e0333a'); }
    const f = h?.focus || (tr && Math.hypot(tr.obj.position.x - this.me.position.x, tr.obj.position.z - this.me.position.z) < 9 ? tr.obj.position : null), tx = f ? (f.x + this.me.position.x) / 2 : this.me.position.x, tz = f ? (f.z + this.me.position.z) / 2 : this.me.position.z, height = idle ? 30 : h ? (portrait ? 12.5 : 9.5) : (portrait ? 17 : 13), down = h ? (portrait ? 1.9 : 1.3) : 0, e = 1 - Math.exp(-dt * 3.2);
    const cx = idle ? this.site.size.x / 2 : tx, cz = idle ? this.site.size.z / 2 : tz; this.look.lerp(new THREE.Vector3(cx, 0, cz + down), e); this.cam.lerp(new THREE.Vector3(cx, height, cz + down + height * (h?.id === 'dock' ? 0.015 : 0.2)), e); this.camera.position.copy(this.cam); this.camera.up.set(0, 1, 0); this.camera.lookAt(this.look);
  }
}
