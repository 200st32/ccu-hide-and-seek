// Turns the CC0 "superhero" base body into a university student. Everything made here is original geometry, built when the model
// loads: the body is slimmed and its muscles smoothed away, clothes are cut from that smooth shape (so they bend with the same
// skin weights), and a backpack and a flashlight are added. All positions below are in the bind pose: T-pose, metres, y up,
// the character looks along +z, its right hand is at −x.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V3 = THREE.Vector3, Qt = THREE.Quaternion;
// how far each body part is pulled in toward its bone (0..1)
const SLIM = {spine_01:.14, spine_02:.18, spine_03:.24, clavicle_l:.28, clavicle_r:.28, upperarm_l:.40, upperarm_r:.40, lowerarm_l:.30, lowerarm_r:.30, neck_01:.24, thigh_l:.14, thigh_r:.14, calf_l:.16, calf_r:.16};
const AXIS_END = {spine_01:'spine_02', spine_02:'spine_03', spine_03:'neck_01', neck_01:'Head', clavicle_l:'upperarm_l', clavicle_r:'upperarm_r', upperarm_l:'lowerarm_l', upperarm_r:'lowerarm_r',
  lowerarm_l:'hand_l', lowerarm_r:'hand_r', thigh_l:'calf_l', thigh_r:'calf_r', calf_l:'foot_l', calf_r:'foot_r'};
const SHOULDERS = {m:0.87, f:0.95}, HEAD = 1.05, SPREAD = {m:0, f:0.13};           // shoulder width, head size (× the base mesh), arms held out from the body (rad)

// ---------- looks ----------
const TOPS = [0x2f4a6d, 0x8f2f3a, 0x2f6b4a, 0xe9e6de, 0x2b2d31, 0x8a8f96, 0xc99a3a, 0x5b4a7d, 0xb7c9d6, 0xd9a5a5, 0x6f7f5a, 0xc8672f];
const JEANS = [0x33486b, 0x24304a, 0x20242b, 0x6d86a5, 0x4a5a70], SHOES = [0xe8e6e0, 0x25272b, 0x7a2c34, 0x3c5270, 0xb9b3a5], PACKS = [0x20252d, 0x34506e, 0x5a5f55, 0x7b3b34, 0x2f5a52, 0x8a6f4a];
export function randomLook(rng = Math.random){
  const one = a => a[Math.floor(rng()*a.length)], top = one(TOPS);
  return {hoodie:rng() < 0.5, top, trim:one(TOPS.filter(c => c !== top)), stripe:rng() < 0.4, jeans:one(JEANS), shoes:one(SHOES), pack:one(PACKS)};
}

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a)/(b - a))); return t*t*(3 - 2*t); };
const shade = (c, k) => new THREE.Color(c).multiplyScalar(k);

// ---------- mesh tools: a mesh = {p:[V3], n:[V3], w:[[bone, weight]…], t:[a, b, c, …]} with one vertex per position ----------
function weld(mesh){
  const g = mesh.geometry, P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight, idx = g.index.array, key = new Map(), of = [], M = {p:[], n:[], w:[], t:[]};
  for (let i = 0; i < P.count; i++){
    const v = new V3().fromBufferAttribute(P, i), k = [v.x, v.y, v.z].map(a => Math.round(a*2e4)).join(); let j = key.get(k);
    if (j === undefined){ j = M.p.push(v) - 1; key.set(k, j); const w = []; for (let c = 0; c < 4; c++){ const a = W.getComponent(i, c); if (a > 0) w.push([I.getComponent(i, c), a]); } M.w.push(w); }
    of.push(j);
  }
  for (let i = 0; i < idx.length; i += 3){ const [a, b, c] = [of[idx[i]], of[idx[i + 1]], of[idx[i + 2]]]; if (a !== b && b !== c && a !== c) M.t.push(a, b, c); }
  const nb = M.p.map(() => new Set()); for (let i = 0; i < M.t.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]){ nb[M.t[i + a]].add(M.t[i + b]); nb[M.t[i + b]].add(M.t[i + a]); }
  M.nb = nb.map(s => [...s]); M.of = of; return M;
}
function normals(M){
  M.n = M.p.map(() => new V3()); const a = new V3(), b = new V3();
  for (let i = 0; i < M.t.length; i += 3){ const [i0, i1, i2] = [M.t[i], M.t[i + 1], M.t[i + 2]]; a.subVectors(M.p[i1], M.p[i0]); b.subVectors(M.p[i2], M.p[i0]); a.cross(b); M.n[i0].add(a); M.n[i1].add(a); M.n[i2].add(a); }
  M.n.forEach(n => n.normalize()); return M;
}
function relax(M, times, keep = () => 1){                   // average with the neighbours: folds and muscles disappear
  for (let k = 0; k < times; k++){ const q = M.p.map((v, i) => { const r = 0.6*keep(v), s = new V3(); if (!M.nb[i].length || r <= 0) return v; for (const j of M.nb[i]) s.add(M.p[j]); return v.clone().lerp(s.divideScalar(M.nb[i].length), r); }); M.p = q; }
  return M;
}
const cloneM = M => ({...M, p:M.p.map(v => v.clone())});
const push = (M, f) => { normals(M); M.p.forEach((v, i) => v.addScaledVector(M.n[i], typeof f === 'function' ? f(v) : f)); return normals(M); };
// the part of a mesh where f(v) ≥ 0, with a clean cut edge
function cut(M, f){
  const s = M.p.map(f), O = {p:[], n:[], w:[], t:[]}, own = new Map(), edge = new Map();
  const vert = i => { if (!own.has(i)){ own.set(i, O.p.push(M.p[i].clone()) - 1); O.n.push(M.n[i].clone()); O.w.push(M.w[i]); } return own.get(i); };
  const mid = (a, b) => { const k = a < b ? a + ',' + b : b + ',' + a; if (!edge.has(k)){ const t = s[a]/(s[a] - s[b]), w = new Map(); for (const [q, v] of M.w[a]) w.set(q, v*(1 - t)); for (const [q, v] of M.w[b]) w.set(q, (w.get(q) ?? 0) + v*t);
    edge.set(k, O.p.push(M.p[a].clone().lerp(M.p[b], t)) - 1); O.n.push(M.n[a].clone().lerp(M.n[b], t).normalize()); O.w.push([...w]); } return edge.get(k); };
  for (let i = 0; i < M.t.length; i += 3){
    const T = [M.t[i], M.t[i + 1], M.t[i + 2]], poly = [];
    for (let k = 0; k < 3; k++){ const a = T[k], b = T[(k + 1) % 3]; if (s[a] >= 0) poly.push(vert(a)); if ((s[a] >= 0) !== (s[b] >= 0)) poly.push(mid(a, b)); }
    for (let k = 2; k < poly.length; k++) O.t.push(poly[0], poly[k - 1], poly[k]);
  }
  return O;
}
function geometry(M, color){                                // → BufferGeometry with vertex colours and skin weights
  const g = new THREE.BufferGeometry(), n = M.p.length, pos = new Float32Array(n*3), nor = new Float32Array(n*3), col = new Float32Array(n*3), si = new Uint16Array(n*4), sw = new Float32Array(n*4);
  for (let i = 0; i < n; i++){
    M.p[i].toArray(pos, i*3); M.n[i].toArray(nor, i*3); (typeof color === 'function' ? color(M.p[i]) : color).toArray(col, i*3);
    const w = [...M.w[i]].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = w.reduce((a, b) => a + b[1], 0) || 1; w.forEach(([b, v], k) => { si[i*4 + k] = b; sw[i*4 + k] = v/sum; });
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(M.t); return g;
}
function fromGeo(g, w){                                     // plain three.js geometry → mesh; w = weights, or a function of the position
  const P = g.attributes.position, N = g.attributes.normal, M = {p:[], n:[], w:[], t:g.index ? [...g.index.array] : [...Array(P.count).keys()]};
  for (let i = 0; i < P.count; i++){ const v = new V3().fromBufferAttribute(P, i); M.p.push(v); M.n.push(new V3().fromBufferAttribute(N, i)); M.w.push(typeof w === 'function' ? w(v) : w); }
  return M;
}
function pillow(w, h, d, r, seg = 12){                       // box with round edges
  const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg), P = g.attributes.position, v = new V3(), c = new V3(), half = [w/2 - r, h/2 - r, d/2 - r];
  for (let i = 0; i < P.count; i++){ v.fromBufferAttribute(P, i); c.set(...['x', 'y', 'z'].map((a, k) => Math.max(-half[k], Math.min(half[k], v[a])))); v.sub(c); if (v.lengthSq() > 1e-9){ v.normalize(); g.attributes.normal.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r); } v.add(c); P.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
const blend = (ws, ks) => { const m = new Map(); ws.forEach((w, i) => { for (const [b, v] of w) m.set(b, (m.get(b) ?? 0) + v*ks[i]); }); return [...m]; };
// first hit of a ray coming from outside: from `o` + far·dir towards `o`
function hit(M, o, dir){
  const a = new V3(), e1 = new V3(), e2 = new V3(), h = new V3(), s = new V3(), q = new V3(), D = dir.clone().negate(), O = o.clone().addScaledVector(dir, 1); let best = null;
  for (let i = 0; i < M.t.length; i += 3){
    a.copy(M.p[M.t[i]]); e1.subVectors(M.p[M.t[i + 1]], a); e2.subVectors(M.p[M.t[i + 2]], a); h.crossVectors(D, e2); const det = e1.dot(h); if (Math.abs(det) < 1e-10) continue;
    s.subVectors(O, a); const u = s.dot(h)/det; if (u < 0 || u > 1) continue; q.crossVectors(s, e1); const v = D.dot(q)/det; if (v < 0 || u + v > 1) continue;
    const t = e2.dot(q)/det; if (t > 0 && t < 1 && (!best || t < best.t)) best = {t, p:O.clone().addScaledVector(D, t), n:M.n[M.t[i]].clone().multiplyScalar(1 - u - v).addScaledVector(M.n[M.t[i + 1]], u).addScaledVector(M.n[M.t[i + 2]], v).normalize(), w:blend([M.w[M.t[i]], M.w[M.t[i + 1]], M.w[M.t[i + 2]]], [1 - u - v, u, v])};
  }
  return best;
}

// ---------- dressing ----------
// root: loaded body scene (bind pose); returns {torch, tip, lens, hold(…)} for the flashlight and the arm that carries it
export function dress(root, sex, look){
  let body = null; root.traverse(o => { if (o.isSkinnedMesh && /Superhero/.test(o.material.name)) body = o; });
  const sk = body.skeleton, id = Object.fromEntries(sk.bones.map((b, i) => [b.name, i])), J = {}, bindQ = {};
  for (const [n, i] of Object.entries(id)){ const m = sk.boneInverses[i].clone().invert(), p = new V3(), q = new Qt(), s = new V3(); m.premultiply(new THREE.Matrix4().copy(body.bindMatrix).invert()); m.decompose(p, q, s); J[n] = p; bindQ[n] = q; }
  const f = sex === 'f', wrist = -J.hand_r.x, B = weld(body);
  // 1. slim body
  B.p = B.p.map((v, i) => { const d = new V3(); for (const [b, w] of B.w[i]){ const n = sk.bones[b].name, k = SLIM[n]; if (!k) continue; const a = J[n], ab = J[AXIS_END[n]].clone().sub(a), t = Math.max(0, Math.min(1, v.clone().sub(a).dot(ab)/ab.lengthSq())); d.addScaledVector(a.clone().addScaledVector(ab, t).sub(v), w*k); } return v.clone().add(d); });
  const shape = relax(cloneM(B), 5, v => v.y > J.neck_01.y - 0.02 && Math.abs(v.x) < 0.14 ? 0 : Math.abs(v.x) > wrist - 0.02 ? 0 : 1);        // skin that stays visible: arms and calves without muscle relief
  B.p = shape.p; normals(B);

  // 2. clothes: strongly smoothed copies, filled out so that they hang instead of clinging
  const chestY = J.spine_03.y, fill = (M, y0, y1, a, b, zc) => M.p.forEach(v => { if (Math.abs(v.x) > 0.24 || v.y < y0) return; const k = 1 - smooth(y1 - 0.12, y1, v.y); if (k <= 0) return;
    const dx = v.x, dz = v.z - zc, r = Math.hypot(dx, dz) || 1e-6, want = 1/Math.hypot(dx/r/a, dz/r/b); if (r < want){ const m = 1 + (want/r - 1)*k; v.x = dx*m; v.z = zc + dz*m; } });
  const tube = (M, a, b, r0, r1, on) => { const ab = b.clone().sub(a), L = ab.lengthSq(), c = new V3(); M.p.forEach(v => { if (!on(v)) return; const t = Math.max(0, Math.min(1, v.clone().sub(a).dot(ab)/L)); c.copy(a).addScaledVector(ab, t); const d = v.clone().sub(c), r = d.length() || 1e-6, want = r0 + (r1 - r0)*t; if (r < want) v.copy(c).addScaledVector(d, want/r); }); };
  const parts = [], add = (M, c) => parts.push(geometry(M, c instanceof THREE.Color || typeof c === 'function' ? c : new THREE.Color(c)));
  const hem = J.pelvis.y - (look.hoodie ? 0.045 : 0.065), sleeve = look.hoodie ? wrist - 0.022 : -J.lowerarm_r.x - 0.03;
  const neck = v => J.neck_01.y + (f ? -0.012 : 0.010) - 0.36*(v.z - J.neck_01.z) + 1.1*Math.max(0, Math.abs(v.x) - 0.07) - v.y;
  // sleeves follow the forearm, not the hand; trouser legs follow the shin, not the foot
  const stiff = (M, from, to) => { M.w = M.w.map(w => blend([w.map(([b, v]) => [from(sk.bones[b].name) ? to(sk.bones[b].name) : b, v])], [1])); return M; }, tail = n => n.slice(-2);
  const top = relax(cloneM(B), 16, v => 1 - 0.75*smooth(J.neck_01.y - 0.05, J.neck_01.y, v.y));
  stiff(top, n => /^(hand|index|middle|ring|pinky|thumb)_/.test(n), n => id['lowerarm' + tail(n)]);
  top.w = top.w.map(w => blend([w, w.map(([b, v]) => [/^thigh/.test(sk.bones[b].name) ? id.pelvis : b, v])], [0.35, 0.65]));       // the hem hangs from the hips more than it follows the thighs
  fill(top, hem - 0.1, chestY + (f ? 0.10 : 0.03), f ? 0.155 : 0.172, f ? 0.113 : 0.122, f ? -0.012 : -0.012);
  const sleeves = () => { for (const s of ['l', 'r']){ const sg = s === 'l' ? 1 : -1, arm = v => v.x*sg > Math.abs(J['upperarm_' + s].x) + 0.02;
    tube(top, J['upperarm_' + s], J['lowerarm_' + s], 0.058, look.hoodie ? 0.052 : 0.060, v => arm(v) && Math.abs(v.x) <= Math.abs(J['lowerarm_' + s].x)); if (look.hoodie) tube(top, J['lowerarm_' + s], J['hand_' + s], 0.052, 0.046, v => arm(v) && Math.abs(v.x) > Math.abs(J['lowerarm_' + s].x)); } }; sleeves();
  relax(top, 3, v => Math.abs(v.x) < sleeve && v.y > hem && neck(v) > 0.03 ? 1 : 0); sleeves();
  const thick = look.hoodie ? 0.017 : 0.010, elbow = -J.lowerarm_r.x;
  push(top, v => thick + 0.0035*Math.sin(v.y*62 + v.x*31)*(1 - smooth(hem + 0.02, hem + 0.2, v.y)) + 0.004*Math.sin(Math.abs(v.x)*95 + v.y*20)*Math.exp(-(((Math.abs(v.x) - elbow)/0.08)**2))*(look.hoodie ? 1 : 0));   // a few folds at the waist and elbows
  top.p.forEach((v, i) => { const d = v.clone().sub(B.p[i]).dot(B.n[i]); if (d < 0.008) v.addScaledVector(B.n[i], 0.008 - d); }); normals(top);           // never under the skin (collar bones, shoulders)
  const onTop = v => Math.min(v.y - hem, sleeve - Math.abs(v.x), neck(v)), shirt = cut(top, onTop), topC = new THREE.Color(look.top), rib = shade(look.top, 0.78);
  const chest = v => v.z > 0 && Math.abs(v.x) < 0.2;
  add(shirt, topC);
  const over = (M, d) => { const O = {...M, p:M.p.map((v, i) => v.clone().addScaledVector(M.n[i], d))}; return O; };
  add(over(cut(top, v => Math.min(onTop(v) + 0.004, 0.016 - neck(v))), 0.004), rib);                                                       // collar
  if (look.stripe && !look.hoodie) add(over(cut(top, v => Math.min(onTop(v), v.y - chestY + 0.075, chestY - v.y, Math.abs(J.upperarm_r.x) - 0.005 - Math.abs(v.x))), 0.002), new THREE.Color(look.trim));
  if (look.hoodie){
    add(over(cut(top, v => Math.min(onTop(v), hem + 0.045 - v.y)), 0.0035), rib); add(over(cut(top, v => Math.min(onTop(v), Math.abs(v.x) - sleeve + 0.045)), 0.0035), rib);   // waistband, cuffs
    add(over(cut(top, v => chest(v) ? Math.min(v.y - hem - 0.05, hem + 0.2 - v.y, 0.125 - Math.max(0, v.y - hem - 0.1)*0.6 - Math.abs(v.x)) : -1), 0.009), shade(look.top, 0.9));     // pocket
    // hood lying on the back: a soft roll round the neck, thick and sagging behind, thin where it runs into the collar in front
    const NU = 36, NV = 12, hood = {p:[], n:[], w:[], t:[]}, hc = new V3(0, J.neck_01.y + 0.006, J.neck_01.z + 0.012);
    for (let a = 0; a <= NU; a++){ const u = a/NU*2 - 1, ang = u*2.75, back = 0.5 + 0.5*Math.cos(ang), r = 0.007 + 0.030*Math.sqrt(Math.max(0, 1 - Math.abs(u)**4))*(0.55 + 0.45*back), R = 0.082 + 0.018*back;
      const c = new V3(Math.sin(ang)*R*0.98, 0.012 - 0.052*back**2 - 0.030*(1 - back), -Math.cos(ang)*R*0.95).add(hc), out = new V3(Math.sin(ang), 0, -Math.cos(ang));
      for (let b = 0; b < NV; b++){ const q = b/NV*2*Math.PI, n = out.clone().multiplyScalar(Math.cos(q)).add(new V3(0, Math.sin(q)*(1 + 0.25*back), 0)); hood.p.push(c.clone().addScaledVector(n, r)); hood.n.push(n.normalize()); hood.w.push([[id.spine_03, 0.75], [id.neck_01, 0.25]]);
        if (a) { const o = (a - 1)*NV, b2 = (b + 1) % NV; hood.t.push(o + b, o + b2, o + NV + b, o + b2, o + NV + b2, o + NV + b); } } }
    add(hood, topC);
    for (const s of [-1, 1]){ const h = hit(top, new V3(s*0.032, J.neck_01.y - 0.09, 0), new V3(0, 0, 1)); if (h) add(fromGeo(new THREE.CylinderGeometry(0.0035, 0.0035, 0.13, 6).translate(h.p.x, h.p.y - 0.02, h.p.z + 0.004), h.w), new THREE.Color(0xe8e6e0)); }
  }
  // straight-leg jeans
  const waist = J.pelvis.y + 0.05, cuff = 0.07, legs = stiff(relax(cloneM(B), 14), n => /^(foot|ball)/.test(n), n => id['calf' + (n.includes('_l') && !n.endsWith('_r') ? '_l' : '_r')]);
  const trousers = () => { for (const s of ['l', 'r']){ const sg = s === 'l' ? 1 : -1, side = v => v.x*sg > 0; tube(legs, J['thigh_' + s], J['calf_' + s], 0.06, 0.074, v => side(v) && v.y < J.thigh_r.y - 0.1 && v.y >= J.calf_r.y); const K = [J.calf_r.y + 0.02, 0.32, 0.13].map(y => { const c = new V3(); let n = 0; B.p.forEach(v => { if (side(v) && Math.abs(v.x) < 0.3 && Math.abs(v.y - y) < 0.03){ c.add(v); n++; } }); return c.divideScalar(n).setY(y); });   // middle of the real shin
    tube(legs, K[0], K[1], 0.073, 0.070, v => side(v) && v.y < J.calf_r.y && v.y >= 0.32); tube(legs, K[1], K[2], 0.070, 0.068, v => side(v) && v.y < 0.32); } }; trousers();
  relax(legs, 3, v => v.y > cuff + 0.02 ? 1 : 0); trousers(); push(legs, v => 0.009 + 0.003*Math.sin(v.y*70 + v.x*30)*Math.exp(-(((v.y - 0.13)/0.09)**2)));
  const onLeg = v => Math.abs(v.x) > 0.3 ? -1 : Math.min(waist - v.y, v.y - cuff, v.y < 0.13 ? J.foot_r.z + 0.08 - v.z : 1); add(cut(legs, onLeg), v => new THREE.Color(look.jeans).multiplyScalar(1 + 0.22*Math.exp(-(((v.y - 0.7)/0.16)**2))*smooth(-0.02, 0.05, v.z)));   // a little worn on the thighs
  // sneakers: lofted from heel to toe (upper, sole, toe cap, laces)
  const fb = new THREE.Box3(); B.p.forEach(v => { if (v.x > 0 && v.x < 0.3 && v.y < 0.07) fb.expandByPoint(v); });
  const zh = fb.min.z - 0.012, zt = fb.max.z + 0.014, hw = f ? 0.044 : 0.049, line = (pts, u) => { let k = 1; while (k < pts.length - 1 && u > pts[k][0]) k++; const [a, b] = [pts[k - 1], pts[k]]; return a[1] + (b[1] - a[1])*smooth(a[0], b[0], u); };
  const wide = [[0, .74], [.3, .78], [.7, 1], [1, .92]], high = [[0, .098], [.32, .108], [.62, .080], [1, .070]], ground = -0.010;
  const loft = (sg, u0, u1, y0, y1, grow, NU = 26, NV = 20) => { const M = {p:[], n:[], w:[], t:[]}, foot = id[sg > 0 ? 'foot_l' : 'foot_r'], ball = id[sg > 0 ? 'ball_l' : 'ball_r'], cx = sg*fb.getCenter(new V3()).x;
    for (let a = 0; a <= NU; a++){ const u = u0 + (u1 - u0)*a/NU, end = Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 0.80)/0.20)**4))*Math.sqrt(Math.max(0, 1 - Math.max(0, (0.12 - u)/0.12)**2.4)), z = zh - grow + (zt - zh + 2*grow)*u, W = (hw*line(wide, u) + grow)*Math.max(0.02, end), top = 0.03 + (line(high, u) - 0.03 + grow)*Math.max(0.05, end**0.45);
      const b = smooth(J.ball_r.z - 0.03, J.ball_r.z + 0.02, z);
      for (let q = 0; q <= NV; q++){ const t = q/NV*2*Math.PI, c = Math.cos(t), k = Math.sin(t), y = k > 0 ? 0.03 + (top - 0.03)*k**0.9 : 0.03 - (0.03 - ground)*(-k)**0.45; M.p.push(new V3(cx + W*Math.sign(c)*Math.abs(c)**0.75, Math.max(y0, Math.min(y1, y)), z)); M.w.push([[foot, 1 - b], [ball, b]].filter(w => w[1] > 0)); }
      if (a) for (let q = 0; q < NV; q++){ const o = (a - 1)*(NV + 1) + q; M.t.push(o, o + 1, o + NV + 1, o + 1, o + NV + 2, o + NV + 1); } }
    return normals(M); };
  const light = new THREE.Color(look.shoes).getHSL({}).l > 0.6;
  for (const sg of [-1, 1]){
    add(loft(sg, 0, 1, ground, 1, 0), new THREE.Color(look.shoes)); add(loft(sg, 0, 1, ground, 0.018, 0.005), new THREE.Color(light ? 0xa9a498 : 0xf1efe9)); add(loft(sg, 0.8, 1, ground, 1, 0.0025), shade(look.shoes, 0.8));
    for (let k = 0; k < 4; k++){ const u = 0.44 + k*0.08, z = zh + (zt - zh)*u; add(fromGeo(new THREE.CapsuleGeometry(0.0035, 0.036, 3, 6).rotateZ(Math.PI/2).translate(sg*fb.getCenter(new V3()).x, line(high, u) + 0.001, z), [[id[sg > 0 ? 'foot_l' : 'foot_r'], 1]]), new THREE.Color(light ? 0x8d9299 : 0xf4f2ec)); }
  }

  // 3. backpack: rigid on the upper back, straps that follow the shirt
  const spine = v => { const a = smooth(chestY - 0.06, chestY + 0.10, v.y), b = smooth(chestY - 0.24, chestY - 0.08, v.y); return [[id.spine_03, a], [id.spine_02, (1 - a)*b], [id.spine_01, (1 - a)*(1 - b)]].filter(w => w[1] > 0); }; let zb = 0; top.p.forEach(v => { if (Math.abs(v.x) < 0.13 && v.y > chestY - 0.2 && v.y < chestY + 0.13) zb = Math.min(zb, v.z); });
  const pk = {w:f ? 0.25 : 0.29, h:0.40, d:0.13}, pc = new V3(0, chestY - 0.035, zb - pk.d/2 - 0.012), packC = new THREE.Color(look.pack);
  add(fromGeo(pillow(pk.w, pk.h, pk.d, 0.045).translate(pc.x, pc.y, pc.z), spine), packC);
  add(fromGeo(pillow(pk.w*0.8, pk.h*0.42, 0.05, 0.02).translate(0, pc.y - 0.075, pc.z - pk.d/2 - 0.012), spine), shade(look.pack, 0.85));
  add(fromGeo(new THREE.BoxGeometry(pk.w*0.68, 0.007, 0.006).translate(0, pc.y + 0.004, pc.z - pk.d/2 - 0.036), spine), new THREE.Color(0xb8bcc0));                       // zip
  add(fromGeo(new THREE.TorusGeometry(0.032, 0.007, 8, 14, Math.PI).translate(0, pc.y + pk.h/2 - 0.004, pc.z + 0.03), spine), shade(look.pack, 0.7));                   // handle
  for (const s of [-1, 1]){
    const x = s*(f ? 0.108 : 0.122), path = [];
    for (let a = 200; a >= 25; a -= 12){ const r = a*Math.PI/180; path.push(hit(top, new V3(x, chestY + 0.07, -0.02), new V3(0, Math.sin(r), Math.cos(r)))); }         // over the shoulder, back → front
    for (let k = 0; k <= 12; k++){ const u = k/12, psi = (0.5 + 1.95*u*u)*s, y = chestY + 0.075 - 0.27*Math.sqrt(u); path.push(hit(top, new V3(0, y, -0.01), new V3(Math.sin(psi), 0, Math.cos(psi)))); }   // down the chest, under the arm, back to the pack
    const P = path.filter(Boolean), M = {p:[], n:[], w:[], t:[]};
    for (let k = 0; k < 8; k++) for (let i = 1; i < P.length - 1; i++){ P[i].p.lerp(P[i - 1].p.clone().add(P[i + 1].p).multiplyScalar(0.5), 0.4); P[i].n.lerp(P[i - 1].n.clone().add(P[i + 1].n), 0.3).normalize(); }
    P.forEach(h => h.p.addScaledVector(h.n, 0.004));
    P.forEach((h, i) => { const t = P[Math.min(P.length - 1, i + 1)].p.clone().sub(P[Math.max(0, i - 1)].p).normalize(), c = t.clone().cross(h.n).normalize(), n = c.clone().cross(t).normalize(); if (n.dot(h.n) < 0) n.negate();
      const w = 0.021 - 0.007*smooth(0.55, 0.8, i/P.length); for (const [a, b] of [[-1, 0.001], [-0.82, 0.016], [0.82, 0.016], [1, 0.001]]){ M.p.push(h.p.clone().addScaledVector(c, a*w).addScaledVector(n, b)); M.n.push(n.clone().addScaledVector(c, a*(Math.abs(a) > 0.9 ? 1 : 0.2)).normalize()); M.w.push(h.w); }
      if (i) for (let q = 0; q < 3; q++){ const o = (i - 1)*4 + q; M.t.push(o, o + 1, o + 4, o + 1, o + 5, o + 4); } });
    add(M, shade(look.pack, 0.8));
  }

  // 4. one mesh for all clothes; from the body only the skin that shows is kept (so nothing can poke through)
  const cloth = new THREE.SkinnedMesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({vertexColors:true, roughness:0.88, side:THREE.DoubleSide}));
  cloth.bind(sk, body.bindMatrix); cloth.castShadow = true; cloth.receiveShadow = true; cloth.frustumCulled = false; cloth.name = 'clothes'; body.parent.add(cloth);
  const g = body.geometry = body.geometry.clone(), P = g.attributes.position, hidden = B.p.map(v => onTop(v) > 0.03 || (Math.abs(v.x) < 0.3 && v.y < waist - 0.02 && v.y > cuff + 0.03) || (Math.abs(v.x) < 0.3 && v.y < 0.1)), ix = g.index.array, keep = [];
  const pos = new Float32Array(P.count*3), nor = new Float32Array(P.count*3); for (let i = 0; i < P.count; i++){ B.p[B.of[i]].toArray(pos, i*3); B.n[B.of[i]].toArray(nor, i*3); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.deleteAttribute('tangent');
  for (let i = 0; i < ix.length; i += 3) if (![0, 1, 2].every(k => hidden[B.of[ix[i + k]]])) keep.push(ix[i], ix[i + 1], ix[i + 2]);
  g.setIndex(keep); body.material.normalScale?.multiplyScalar(0.3); body.material.color.setRGB(1.28, 1.36, 1.5);
  root.traverse(o => { if (!o.isSkinnedMesh || !/Hair/.test(o.material.name) || o.name === 'clothes') return;                              // eyebrows: thinner, softer
    const q = o.geometry = o.geometry.clone(), e = q.attributes.position; q.computeBoundingBox(); const y = (q.boundingBox.min.y + q.boundingBox.max.y)/2; if (q.boundingBox.max.y - q.boundingBox.min.y < 0.06) for (let i = 0; i < e.count; i++) e.setY(i, y + 0.002 + (e.getY(i) - y)*0.6 + 0.0035*(1 - Math.abs(e.getX(i))/0.036)); }); body.receiveShadow = true;

  // 5. proportions (the clips' position tracks are removed by the page, so these stay)
  const bone = n => sk.bones[id[n]]; for (const s of ['l', 'r']) bone('upperarm_' + s).position.multiplyScalar(SHOULDERS[sex]); bone('Head').scale.setScalar(HEAD);

  // 6. flashlight in the right fist: lies diagonally across the palm, towards the thumb side
  const dir = new V3(-0.80, -0.06, 0.60).normalize(), at = J.hand_r.clone().lerp(J.middle_01_r, 0.92).add(new V3(0, -0.030, 0)), torch = new THREE.Group(), metal = new THREE.MeshStandardMaterial({color:0x24272c, roughness:.4, metalness:.6});
  const lathe = new THREE.LatheGeometry([[0, -0.075], [0.0135, -0.075], [0.0145, -0.07], [0.0145, 0.045], [0.022, 0.065], [0.0235, 0.095], [0.020, 0.095], [0.019, 0.088], [0, 0.088]].map(([r, y]) => new THREE.Vector2(r, y)), 20);
  const shell = new THREE.Mesh(lathe, metal), lens = new THREE.Mesh(new THREE.CircleGeometry(0.019, 20).rotateX(-Math.PI/2).translate(0, 0.0895, 0), new THREE.MeshBasicMaterial({color:0x333333})), tip = new THREE.Object3D(); tip.position.y = 0.1; shell.castShadow = true;
  torch.add(shell, lens, tip); const inv = bindQ.hand_r.clone().invert(); torch.position.copy(at.clone().sub(J.hand_r).applyQuaternion(inv)); torch.quaternion.copy(inv).multiply(new Qt().setFromUnitVectors(new V3(0, 1, 0), dir)); bone('hand_r').add(torch);
  const curl = []; for (const n of ['index', 'middle', 'ring', 'pinky']) [58, 72, 45].forEach((d, k) => curl.push([`${n}_0${k + 1}_r`, k ? `${n}_0${k}_r` : 'hand_r', new V3(0, 0, 1), d])); curl.push(['thumb_01_r', 'hand_r', new V3(-0.3, 0.2, 1), 26], ['thumb_02_r', 'thumb_01_r', new V3(0, 1, 0), 18], ['thumb_03_r', 'thumb_02_r', new V3(0, 1, 0), 22]);
  const fist = curl.map(([n, p, ax, d]) => [bone(n), bindQ[p].clone().invert().multiply(new Qt().setFromAxisAngle(ax.normalize(), d*Math.PI/180)).multiply(bindQ[n])]);
  const frame = (t, up) => { const z = t.clone().normalize(), x = up.clone().cross(z).normalize(), y = z.clone().cross(x); return new Qt().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
  const palm = new V3(0, -1, 0), gripBind = frame(dir, palm).invert().multiply(bindQ.hand_r), U = bone('upperarm_r'), UL = bone('upperarm_l'), F = bone('lowerarm_r'), H = bone('hand_r'), qa = new Qt(), qb = new Qt(), va = new V3(), vb = new V3();
  const setWorld = (b, q, k) => { b.parent.getWorldQuaternion(qa); b.quaternion.slerp(qa.invert().multiply(q), k); b.updateWorldMatrix(false, true); };
  const point = (b, c, want, k) => { b.getWorldPosition(va); c.getWorldPosition(vb); vb.sub(va).normalize(); b.getWorldQuaternion(qb); setWorld(b, new Qt().setFromUnitVectors(vb, want).multiply(qb), k); };
  // after the animation has been applied: close the fist; with raise > 0 lift the arm and point the flashlight along `beam`.
  // fwd = where the body faces; both are world directions.
  function hold(raise, beam, fwd){
    for (const [b, q] of fist) b.quaternion.copy(q);
    if (SPREAD[sex]){ root.updateWorldMatrix(true, true); for (const [b, sg] of [[U, 1], [UL, -1]]){ b.getWorldQuaternion(qb); setWorld(b, new Qt().setFromAxisAngle(fwd, -sg*SPREAD[sex]).multiply(qb), 1); } }   // elbows clear of the backpack
    if (raise < 0.001) return;
    const upv = new V3(0, 1, 0), right = fwd.clone().cross(upv).normalize(), aim = beam.clone(), side = aim.dot(right), ahead = Math.max(aim.dot(fwd), 0.35*Math.abs(side)), flat = fwd.clone().multiplyScalar(Math.max(ahead, 0.25)).addScaledVector(right, Math.max(-0.55, side)); flat.setLength(Math.sqrt(1 - Math.min(0.9, aim.y*aim.y))); aim.set(flat.x, aim.y, flat.z).normalize();   // the arm can't point behind the body
    root.updateWorldMatrix(true, true);
    point(U, F, new V3().addScaledVector(upv, -0.80).addScaledVector(fwd, 0.42).addScaledVector(right, 0.36).normalize(), raise);
    point(F, H, new V3().copy(aim).multiplyScalar(0.94).addScaledVector(upv, 0.22).addScaledVector(right, 0.06).normalize(), raise);
    setWorld(H, frame(aim, right.clone().negate().addScaledVector(upv, -0.45)).multiply(gripBind), raise);
  }
  return {torch, tip, lens, hold, cloth, pack:{centre:pc, size:pk}, bones:{spine:bone('spine_03'), hand:H}, bind:{J, bindQ, inverses:sk.boneInverses, id}};
}

// For the self-test: does anything cut through anything in the current pose? Returns how deep (m): arms / hands / flashlight in the
// backpack, backpack in the back, flashlight in the body. 0 = no contact.
export function clipping(d){
  const {cloth, torch, pack, bind} = d, sk = cloth.skeleton, g = cloth.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, v = new V3(), q = new V3(), out = {arms:0, back:0, torch:0};
  cloth.updateWorldMatrix(true, false); const toLocal = ['spine_03', 'spine_02', 'spine_01'].map(n => new THREE.Matrix4().multiplyMatrices(sk.bones[bind.id[n]].matrixWorld, sk.boneInverses[bind.id[n]]).multiply(cloth.bindMatrix).invert());
  const h = pack.size, c = pack.centre, scale = cloth.getWorldScale(new V3()).x;
  const inPack = w => { let deep = 0; toLocal.forEach((m, k) => { q.copy(w).applyMatrix4(m).sub(c); const y0 = [0.05, -0.12, -0.2][k], y1 = [0.2, 0.05, -0.12][k]; if (q.y < y0 || q.y > y1) return; deep = Math.max(deep, Math.min(h.w/2 - Math.abs(q.x), h.d/2 - Math.abs(q.z))); }); return deep; };
  const names = sk.bones.map(b => b.name), rod = [-0.07, -0.03, 0.01, 0.05, 0.09].map(y => torch.localToWorld(new V3(0, y, 0)));
  for (const w of rod) out.arms = Math.max(out.arms, inPack(w));
  for (let i = 0; i < P.count; i++){
    let top = 0, bw = -1; for (let k = 0; k < 4; k++) if (SW.getComponent(i, k) > bw){ bw = SW.getComponent(i, k); top = SI.getComponent(i, k); }
    const n = names[top], bz = P.getZ(i); if (bz < c.z + h.d/2 - 0.01 && Math.abs(P.getX(i)) < h.w/2 + 0.02 && P.getY(i) > c.y - h.h/2 - 0.02) continue;   // the pack itself
    v.fromBufferAttribute(P, i); cloth.applyBoneTransform(i, v); cloth.localToWorld(v);
    if (/arm_|hand/.test(n)){ out.arms = Math.max(out.arms, inPack(v)); if (/_r$/.test(n)) continue; } else if (bz < -0.05 && Math.abs(P.getX(i)) < 0.1) out.back = Math.max(out.back, inPack(v));
    for (const w of rod) out.torch = Math.max(out.torch, 0.023 - w.distanceTo(v)/scale);
  }
  return out;
}
