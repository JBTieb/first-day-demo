// Clothes at the entrance: what hangs there, what is required, and the blue signs above it.
import * as THREE from 'three';
import { Builder } from './kit.js';
import * as T from './textures.js';
import { gear as makeGear } from './actors.js';

export function clothes(group, M, G, plane) {
  const basicMap = map => new THREE.MeshBasicMaterial({ map });
  const gear = { look: new THREE.Vector3(G.x + 0.2, 1.1, G.z), items: [], ticks: {} }; {
    const b = new Builder(), need = [...G.hang, ...G.floor].filter(i => i.ok).map(i => i.id), hit = (it, w, h, d, x, y, z, obj, name) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()); m.visible = false; m.position.set(x, y, z); Object.assign(m.userData, { item: it.id, ok: !!it.ok, obj, home: obj.position.clone() }); group.add(m); gear.items.push(m); };
    b.rbox(M.wood, 0.03, 0.12, 1.7, 0.01, G.x + 0.035, 1.78, G.z); b.rbox(M.wood, 0.42, 0.05, 1.7, 0.015, G.x + 0.24, 0.45, G.z); for (const s of [-0.78, 0.78]) b.box(M.dark, 0.36, 0.43, 0.04, G.x + 0.22, 0.215, G.z + s);
    G.hang.forEach((it, i) => { const z = G.z + 0.56 - i * 0.56, o = makeGear(it.id); b.cyl(M.steel, 0.01, 0.01, 0.14, G.x + 0.1, 1.77, z, 0, 0, Math.PI / 2 + 0.25); o.position.set(G.x + 0.14, 1.77, z); o.rotation.y = Math.PI / 2; group.add(o); const small = ['phones', 'muffs', 'gloves'].includes(it.id); if (!small) { const h = makeGear(it.id, true); h.position.copy(o.position); h.rotation.y = Math.PI / 2; group.add(h); } hit(it, 0.25, small ? 0.34 : 0.78, small ? 0.34 : 0.5, G.x + 0.16, it.id === 'gloves' ? 1.59 : small ? 1.67 : 1.36, z, o); });
    G.floor.forEach((it, i) => { const z = G.z + 0.36 - i * 0.72, o = makeGear(it.id); o.position.set(G.x + 0.26, 0.475, z); o.rotation.y = -0.35; group.add(o); hit(it, 0.42, 0.34, 0.5, G.x + 0.28, 0.62, z, o); });
    const w = 0.34; need.forEach((id, i) => { const z = G.z + ((need.length - 1) / 2 - i) * (w + 0.03); plane(w, w, basicMap(T.gearSign([id])), G.x + 0.02, 2.1, z, Math.PI / 2); const t = plane(0.15, 0.15, new THREE.MeshBasicMaterial({ map: T.sign('✓', { bg: '#17a35b', fg: '#fff', size: 200 }) }), G.x + 0.03, 2.0, z - 0.12, Math.PI / 2); t.visible = false; gear.ticks[id] = t; });
    group.add(b.build());
  }
  return gear;
}
