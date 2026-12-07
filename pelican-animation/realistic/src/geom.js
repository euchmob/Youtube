// Geometry builders: lofts, tubes with variable radius, and an SDF mesher (surface nets).
import * as THREE from 'three';

const _up = new THREE.Vector3(0, 1, 0);

// Build a surface from rings (array of arrays of Vector3, equal length).
// closed: rings wrap around (seam vertices duplicated and their normals welded).
export function loftGeometry(rings, { closed = true, capStart = false, capEnd = false, flip = false, orient = true } = {}) {
  const m = rings.length, n = rings[0].length;
  const cols = closed ? n + 1 : n;
  const pos = [], uv = [], idx = [];
  for (let j = 0; j < m; j++) {
    for (let i = 0; i < cols; i++) {
      const p = rings[j][i % n];
      pos.push(p.x, p.y, p.z);
      uv.push(i / (cols - 1), j / (m - 1));
    }
  }
  for (let j = 0; j < m - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const addCap = (j, reverse) => {
    const ring = rings[j];
    const c = new THREE.Vector3();
    ring.forEach((p) => c.add(p));
    c.divideScalar(ring.length);
    const ci = pos.length / 3;
    pos.push(c.x, c.y, c.z); uv.push(0.5, j / (m - 1));
    for (let i = 0; i < n - (closed ? 0 : 1); i++) {
      const a = j * cols + i, b = j * cols + ((i + 1) % (closed ? cols : n));
      if (reverse) idx.push(ci, a, b); else idx.push(ci, b, a);
    }
  };
  if (capStart) addCap(0, false);
  if (capEnd) addCap(m - 1, true);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  if (orient) orientOutward(g, flip);
  g.computeVertexNormals();
  if (closed) weldSeamNormals(g, m, cols);
  return g;
}

function weldSeamNormals(g, m, cols) {
  const nrm = g.attributes.normal;
  for (let j = 0; j < m; j++) {
    const a = j * cols, b = j * cols + cols - 1;
    const x = nrm.getX(a) + nrm.getX(b), y = nrm.getY(a) + nrm.getY(b), z = nrm.getZ(a) + nrm.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    nrm.setXYZ(a, x / l, y / l, z / l);
    nrm.setXYZ(b, x / l, y / l, z / l);
  }
}

// Make the normal at vertex `vi` point along `dir` (flip winding otherwise).
export function ensureNormalDir(g, vi, dir) {
  const n = g.attributes.normal;
  const d = n.getX(vi) * dir.x + n.getY(vi) * dir.y + n.getZ(vi) * dir.z;
  if (d < 0) {
    const ix = g.index.array;
    for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
    g.computeVertexNormals();
  }
  return g;
}

// Flip triangle winding if the signed volume is negative (so normals face outward).
export function orientOutward(g, invert = false) {
  const p = g.attributes.position, ix = g.index.array;
  let vol = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < ix.length; i += 3) {
    a.fromBufferAttribute(p, ix[i]); b.fromBufferAttribute(p, ix[i + 1]); c.fromBufferAttribute(p, ix[i + 2]);
    vol += a.dot(b.clone().cross(c));
  }
  if ((vol < 0) !== invert) {
    for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  }
}

// Rings along a curve with an explicit reference "up" so flattened sections don't twist.
// radius(t) -> number, shape(t) -> [scaleUp, scaleSide]
export function tubeRings(points, { segments = 48, radial = 16, radius = () => 0.05, shape = () => [1, 1], up = _up, curveType = 'centripetal' } = {}) {
  const curve = typeof points.getPointAt === 'function' ? points : new THREE.CatmullRomCurve3(points, false, curveType);
  const rings = [];
  const T = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3();
  for (let j = 0; j <= segments; j++) {
    const t = j / segments;
    const P = curve.getPointAt(t);
    curve.getTangentAt(t, T);
    S.crossVectors(T, up);
    if (S.lengthSq() < 1e-6) S.set(0, 0, 1);
    S.normalize();
    U.crossVectors(S, T).normalize();
    const r = radius(t);
    const [su, ss] = shape(t);
    const ring = [];
    for (let i = 0; i < radial; i++) {
      const a = (i / radial) * Math.PI * 2;
      ring.push(P.clone()
        .addScaledVector(U, Math.cos(a) * r * su)
        .addScaledVector(S, Math.sin(a) * r * ss));
    }
    rings.push(ring);
  }
  return rings;
}

export function variableTube(points, opts = {}) {
  return loftGeometry(tubeRings(points, opts), { closed: true, capStart: opts.capStart ?? true, capEnd: opts.capEnd ?? true });
}

// A cylinder mesh between two points.
export function cylinderBetween(a, b, r1, r2, material, radial = 12) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r2, r1, len, radial, 1, false);
  const m = new THREE.Mesh(g, material);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(_up, dir.normalize());
  return m;
}

// Same as cylinderBetween but returns a transformed geometry (for merging).
export function cylinderGeomBetween(a, b, r1, r2, radial = 12, open = false) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r2, r1, len, radial, 1, open);
  const q = new THREE.Quaternion().setFromUnitVectors(_up, dir.clone().normalize());
  const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}

// ---------------------------------------------------------------------------
// Signed distance helpers
export const sd = {
  sphere(px, py, pz, cx, cy, cz, r) {
    return Math.hypot(px - cx, py - cy, pz - cz) - r;
  },
  // approximate ellipsoid (iq)
  ellipsoid(px, py, pz, rx, ry, rz) {
    const k0 = Math.hypot(px / rx, py / ry, pz / rz);
    const k1 = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
    return k1 === 0 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
  },
  // round cone / capsule with varying radius between a (ra) and b (rb)
  roundCone(px, py, pz, ax, ay, az, bx, by, bz, ra, rb) {
    const bax = bx - ax, bay = by - ay, baz = bz - az;
    const pax = px - ax, pay = py - ay, paz = pz - az;
    const h = Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz)));
    const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
    return Math.hypot(dx, dy, dz) - (ra + (rb - ra) * h);
  },
};
export function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
export function smax(a, b, k) { return -smin(-a, -b, k); }

// Naive surface nets: smooth mesh from an SDF. Normals from the SDF gradient.
export function surfaceNets(sdf, min, max, h) {
  const nx = Math.ceil((max.x - min.x) / h) + 1;
  const ny = Math.ceil((max.y - min.y) / h) + 1;
  const nz = Math.ceil((max.z - min.z) / h) + 1;
  const field = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) {
    const z = min.z + k * h;
    for (let j = 0; j < ny; j++) {
      const y = min.y + j * h;
      let o = nx * (j + ny * k);
      for (let i = 0; i < nx; i++) field[o++] = sdf(min.x + i * h, y, z);
    }
  }
  const F = (i, j, k) => field[i + nx * (j + ny * k)];
  const cx = nx - 1, cy = ny - 1;
  const cellVert = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const cellIndex = (i, j, k) => i + cx * (j + cy * k);
  const pos = [];
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let neg = 0;
    for (let c = 0; c < 8; c++) {
      v[c] = F(i + corners[c][0], j + corners[c][1], k + corners[c][2]);
      if (v[c] < 0) neg++;
    }
    if (neg === 0 || neg === 8) continue;
    let sx = 0, sy = 0, sz = 0, cnt = 0;
    for (const [e0, e1] of edges) {
      const a = v[e0], b = v[e1];
      if ((a < 0) === (b < 0)) continue;
      const t = a / (a - b);
      const c0 = corners[e0], c1 = corners[e1];
      sx += c0[0] + (c1[0] - c0[0]) * t;
      sy += c0[1] + (c1[1] - c0[1]) * t;
      sz += c0[2] + (c1[2] - c0[2]) * t;
      cnt++;
    }
    cellVert[cellIndex(i, j, k)] = pos.length / 3;
    pos.push(min.x + (i + sx / cnt) * h, min.y + (j + sy / cnt) * h, min.z + (k + sz / cnt) * h);
  }
  const idx = [];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, d, c, a, c, b); else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v0 = F(i, j, k) < 0;
    // x edge
    if (i < nx - 1 && v0 !== (F(i + 1, j, k) < 0)) {
      quad(cellVert[cellIndex(i, j - 1, k - 1)], cellVert[cellIndex(i, j, k - 1)], cellVert[cellIndex(i, j, k)], cellVert[cellIndex(i, j - 1, k)], !v0);
    }
    if (j < ny - 1 && v0 !== (F(i, j + 1, k) < 0)) {
      quad(cellVert[cellIndex(i - 1, j, k - 1)], cellVert[cellIndex(i - 1, j, k)], cellVert[cellIndex(i, j, k)], cellVert[cellIndex(i, j, k - 1)], !v0);
    }
    if (k < nz - 1 && v0 !== (F(i, j, k + 1) < 0)) {
      quad(cellVert[cellIndex(i - 1, j - 1, k)], cellVert[cellIndex(i, j - 1, k)], cellVert[cellIndex(i, j, k)], cellVert[cellIndex(i - 1, j, k)], !v0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  orientOutward(g);
  // normals from gradient
  const nrm = new Float32Array(pos.length);
  const e = h * 0.5;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    let gx = sdf(x + e, y, z) - sdf(x - e, y, z);
    let gy = sdf(x, y + e, z) - sdf(x, y - e, z);
    let gz = sdf(x, y, z + e) - sdf(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    nrm[i] = gx / l; nrm[i + 1] = gy / l; nrm[i + 2] = gz / l;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  return g;
}

// Feather blade: tapered curved strip with a rounded tip. Root at origin, grows along +x,
// width along z, gently cupped (y). Returns BufferGeometry.
export function featherGeometry(length, width, { bend = 0.15, cup = 0.15, segs = 10, tipRound = 0.35, twist = 0 } = {}) {
  const pos = [], idx = [], uv = [];
  const cols = 5;
  for (let j = 0; j <= segs; j++) {
    const t = j / segs;
    // width profile: narrow at root, full in middle, rounded tip
    let w = width * Math.min(1, 0.35 + t * 2.2);
    if (t > 1 - tipRound) {
      const k = (t - (1 - tipRound)) / tipRound;
      w *= Math.sqrt(Math.max(0, 1 - k * k));
    }
    const x = t * length;
    const yb = -bend * length * t * t; // droop
    const tw = twist * t;
    for (let i = 0; i < cols; i++) {
      const s = i / (cols - 1) - 0.5; // -0.5..0.5
      const z = s * w;
      const y = yb + cup * w * (1 - 4 * s * s) * 0.5;
      // twist around the rachis
      const zz = z * Math.cos(tw) - (y - yb) * Math.sin(tw);
      const yy = yb + z * Math.sin(tw) + (y - yb) * Math.cos(tw);
      pos.push(x, yy, zz);
      uv.push(i / (cols - 1), t);
    }
  }
  for (let j = 0; j < segs; j++) for (let i = 0; i < cols - 1; i++) {
    const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Apply a transform (position, quaternion/euler, scale) to a geometry clone.
export function transformed(geom, position, rotation, scale = 1) {
  const g = geom.clone();
  const q = rotation.isQuaternion ? rotation : new THREE.Quaternion().setFromEuler(rotation);
  const s = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : scale;
  g.applyMatrix4(new THREE.Matrix4().compose(position, q, s));
  return g;
}
