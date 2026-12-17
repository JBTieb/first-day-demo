// Small geometry kit: collects boxes and cylinders and bakes them into one mesh per material (few draw calls on phones).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o });

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);

export class Builder {
  constructor() { this.parts = new Map(); }
  add(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(m4.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one));
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
    return this;
  }
  box(mat, w, h, d, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz); }
  rbox(mat, w, h, d, r, x, y, z, rx, ry, rz) { return this.add(new RoundedBoxGeometry(w, h, d, 2, r), mat, x, y, z, rx, ry, rz); }
  cyl(mat, r0, r1, h, x, y, z, rx, ry, rz, seg = 14) { return this.add(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z, rx, ry, rz); }
  ball(mat, r, x, y, z, seg = 14) { return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), mat, x, y, z); }
  caps(mat, r, len, x, y, z, rx, ry, rz) { return this.add(new THREE.CapsuleGeometry(r, len, 3, 10), mat, x, y, z, rx, ry, rz); }
  build({ cast = true, receive = true } = {}) {
    const group = new THREE.Group();
    for (const [mat, list] of this.parts) {
      const n = list.reduce((s, g) => s + g.attributes.position.count, 0);
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
      let o = 0;
      for (const g of list) {
        pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2);
        o += g.attributes.position.count; g.dispose();
      }
      const s = mat.userData.worldUV;   // textures that should repeat per metre instead of per box
      if (s) for (let i = 0; i < n; i++) {
        const ax = Math.abs(nor[i * 3]), ay = Math.abs(nor[i * 3 + 1]), az = Math.abs(nor[i * 3 + 2]);
        const X = pos[i * 3], Y = pos[i * 3 + 1], Z = pos[i * 3 + 2];
        uv[i * 2] = (ax > ay && ax > az ? Z : X) / s; uv[i * 2 + 1] = (ay > ax && ay > az ? Z : Y) / s;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = cast; mesh.receiveShadow = receive;
      group.add(mesh);
    }
    this.parts.clear();
    return group;
  }
}

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const yawTo = (dx, dz) => Math.atan2(-dx, -dz);   // the yaw at which an object (or camera) faces direction dx,dz

// A flat picture on the floor, seen from above; `up` points to -z before yaw.
export function floorDecal(tex, w, d, x, z, yaw = 0, o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false, ...(o.mat || {}) }));
  m.rotation.set(-Math.PI / 2, yaw, 0, 'YXZ');
  m.position.set(x, o.y ?? 0.006, z); m.receiveShadow = true; m.renderOrder = 1;
  return m;
}

// Arm or leg with a bend in the middle: places two bones (both hang down their own -y) so that the end lands on `to`.
// `pole` is the direction the elbow or knee points. Returns how far the target is out of reach.
const kt = new THREE.Vector3(), ks = new THREE.Vector3(), kk = new THREE.Vector3(), ke = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
export function twoBone(upper, lower, from, to, pole, l1, l2, joint, end) {
  kt.copy(to).sub(from); const far = kt.length(), d = clamp(far, 0.08, l1 + l2 - 0.002); kt.normalize(); const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  ks.copy(pole).addScaledVector(kt, -pole.dot(kt)).normalize(); kk.copy(kt).multiplyScalar(Math.cos(a)).addScaledVector(ks, Math.sin(a)); upper.position.copy(from); upper.quaternion.setFromUnitVectors(DOWN, kk);
  kk.multiplyScalar(l1).add(from); ke.copy(kt).multiplyScalar(d).add(from); lower.position.copy(kk); lower.quaternion.setFromUnitVectors(DOWN, ks.copy(ke).sub(kk).normalize()); joint?.copy(kk); end?.copy(ke); return Math.max(0, far - (l1 + l2));
}
