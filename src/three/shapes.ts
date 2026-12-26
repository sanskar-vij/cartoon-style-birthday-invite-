import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Normalizes a geometry so every merged piece shares matching (position, normal, color)
 * attributes with crisp shading.
 */
function tintGeometry(
  source: THREE.BufferGeometry,
  colorAt: (x: number, y: number, z: number) => THREE.Color,
): THREE.BufferGeometry {
  const geo = source.index ? source.toNonIndexed() : source.clone()
  geo.deleteAttribute('uv')
  if (!geo.getAttribute('normal')) geo.computeVertexNormals()
  const pos = geo.getAttribute('position')
  const colors = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const c = colorAt(pos.getX(i), pos.getY(i), pos.getZ(i))
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geo
}

const trunkCache = new Map<string, THREE.BufferGeometry>()

/**
 * Sculpted curved 3D palm trunk with flared root buttresses and 13 overlapping
 * conical bark collars (1 single draw call per tree).
 */
export function palmTrunkGeometry(lean: number): THREE.BufferGeometry {
  const key = lean.toFixed(2)
  const cached = trunkCache.get(key)
  if (cached) return cached

  const H = 3.55
  const RINGS = 13
  const parts: THREE.BufferGeometry[] = []
  const cDark = new THREE.Color('#8A562E')
  const cMid = new THREE.Color('#B57A45')
  const cLight = new THREE.Color('#D39A62')
  const tmp = new THREE.Color()

  const curveAt = (v: number) => new THREE.Vector3(lean * v * v, v * H, 0)
  const tangentAt = (v: number) => new THREE.Vector3(2 * lean * v, H, 0).normalize()
  const up = new THREE.Vector3(0, 1, 0)

  // Overlapping tapered palm bark collars along the curved spine
  for (let i = 0; i < RINGS; i++) {
    const v0 = i / RINGS
    const v1 = (i + 1) / RINGS
    const vm = (v0 + v1) * 0.5
    const segH = (H / RINGS) * 1.18
    const baseR = THREE.MathUtils.lerp(0.24, 0.115, vm) + 0.11 * Math.pow(1 - vm, 4)
    const rBot = baseR * 0.88
    const rTop = baseR * 1.08

    const cyl = new THREE.CylinderGeometry(rTop, rBot, segH, 12, 1)
    const pos = curveAt(vm)
    const tan = tangentAt(vm)
    const quat = new THREE.Quaternion().setFromUnitVectors(up, tan)
    const mat = new THREE.Matrix4().compose(pos, quat, new THREE.Vector3(1, 1, 1))
    cyl.applyMatrix4(mat)

    parts.push(
      tintGeometry(cyl, (_x, y) => {
        const local = THREE.MathUtils.clamp((y - (vm * H - segH * 0.5)) / segH, 0, 1)
        return tmp.copy(cDark).lerp(local > 0.65 ? cLight : cMid, local)
      }),
    )
    cyl.dispose()
  }

  // Flared root buttresses grounding the palm into the meadow
  for (let r = 0; r < 5; r++) {
    const a = (r / 5) * Math.PI * 2 + 0.3
    const root = new THREE.CylinderGeometry(0.06, 0.14, 0.45, 7)
    root.translate(0, 0.16, 0)
    root.rotateZ(0.42)
    root.rotateY(a)
    root.translate(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12)
    parts.push(tintGeometry(root, (_x, y) => tmp.copy(cDark).lerp(cMid, THREE.MathUtils.clamp(y / 0.4, 0, 1))))
    root.dispose()
  }

  const merged = mergeGeometries(parts, false)
  parts.forEach((p) => p.dispose())
  trunkCache.set(key, merged)
  return merged
}

/**
 * Sculpted 3D arching feathery palm frond: curved tapered central spine +
 * 13 pairs of V-angled 3D leaflets curving outward and drooping at the tips.
 */
export function palmFrondGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const L = 2.05

  const spinePoint = (t: number) =>
    new THREE.Vector3(0, 0.46 * Math.sin(t * 2.15) - 0.88 * t * t, t * L)

  // Tapered central rib made of curved segments
  const spineSegs = 10
  const up = new THREE.Vector3(0, 1, 0)
  const cStem = new THREE.Color('#4BA83E')
  const cBase = new THREE.Color('#278B3D')
  const cMid = new THREE.Color('#44C455')
  const cTip = new THREE.Color('#80E462')
  const tmp = new THREE.Color()

  for (let i = 0; i < spineSegs; i++) {
    const t0 = i / spineSegs
    const t1 = (i + 1) / spineSegs
    const p0 = spinePoint(t0)
    const p1 = spinePoint(t1)
    const dir = new THREE.Vector3().subVectors(p1, p0)
    const len = dir.length()
    const r0 = THREE.MathUtils.lerp(0.042, 0.01, t0)
    const r1 = THREE.MathUtils.lerp(0.042, 0.01, t1)
    const seg = new THREE.CylinderGeometry(r1, r0, len * 1.06, 6)
    const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.normalize())
    const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5)
    seg.applyMatrix4(new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1)))
    parts.push(tintGeometry(seg, () => tmp.copy(cStem)))
    seg.dispose()
  }

  // Feathery 3D V-folded leaflets along left & right sides
  const leafletPositions: number[] = []
  const leafletColors: number[] = []

  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, ca: THREE.Color, cb: THREE.Color, cc: THREE.Color) => {
    leafletPositions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
    leafletColors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b)
  }

  const PAIRS = 13
  for (let i = 0; i < PAIRS; i++) {
    const t = 0.12 + (i / (PAIRS - 1)) * 0.84
    const root = spinePoint(t)
    const env = Math.sin(Math.pow((t - 0.05) / 0.96, 0.8) * Math.PI)
    const span = 0.24 + env * 0.42
    const w = 0.075 + env * 0.045
    const droop = 0.16 + env * 0.22 + t * 0.12
    const sweep = 0.16 + t * 0.12

    for (const side of [-1, 1]) {
      const b0 = new THREE.Vector3(root.x + side * 0.015, root.y, root.z - w * 0.42)
      const b1 = new THREE.Vector3(root.x + side * 0.015, root.y, root.z + w * 0.42)
      // Mid-rib of leaflet arches slightly upward before drooping down
      const m0 = new THREE.Vector3(root.x + side * span * 0.48, root.y + 0.055, root.z + sweep * 0.4 - w * 0.25)
      const m1 = new THREE.Vector3(root.x + side * span * 0.48, root.y + 0.025, root.z + sweep * 0.4 + w * 0.28)
      const tip = new THREE.Vector3(root.x + side * span, root.y - droop, root.z + sweep)

      const colBase = tmp.copy(cBase).clone()
      const colMid = new THREE.Color().copy(cMid)
      const colTip = new THREE.Color().copy(cTip)

      if (side === 1) {
        pushTri(b0, m0, m1, colBase, colMid, colMid)
        pushTri(b0, m1, b1, colBase, colMid, colBase)
        pushTri(m0, tip, m1, colMid, colTip, colMid)
      } else {
        pushTri(b0, m1, m0, colBase, colMid, colMid)
        pushTri(b0, b1, m1, colBase, colBase, colMid)
        pushTri(m0, m1, tip, colMid, colMid, colTip)
      }
    }
  }

  // Terminal tip blade
  const tipRoot = spinePoint(0.96)
  const tipEnd = spinePoint(1.06)
  tipEnd.y -= 0.12
  const tipL = new THREE.Vector3(-0.06, tipRoot.y, tipRoot.z + 0.03)
  const tipR = new THREE.Vector3(0.06, tipRoot.y, tipRoot.z + 0.03)
  pushTri(tipL, tipEnd, tipR, cMid, cTip, cMid)

  const leafGeo = new THREE.BufferGeometry()
  leafGeo.setAttribute('position', new THREE.Float32BufferAttribute(leafletPositions, 3))
  leafGeo.setAttribute('color', new THREE.Float32BufferAttribute(leafletColors, 3))
  leafGeo.computeVertexNormals()
  parts.push(leafGeo)

  const merged = mergeGeometries(parts, false)
  parts.forEach((p) => p.dispose())
  return merged
}

/**
 * Sculpted branching 3D trunk with flared root base + Y-forked limbs for park canopy trees.
 */
export function parkTrunkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const cDark = new THREE.Color('#704428')
  const cLight = new THREE.Color('#A86F44')
  const tmp = new THREE.Color()

  // Main trunk
  const main = new THREE.CylinderGeometry(0.17, 0.28, 1.85, 10)
  main.translate(0, 0.9, 0)
  parts.push(tintGeometry(main, (_x, y) => tmp.copy(cDark).lerp(cLight, THREE.MathUtils.clamp(y / 1.9, 0, 1))))
  main.dispose()

  // 4 organic root flares
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4
    const root = new THREE.CylinderGeometry(0.06, 0.15, 0.5, 7)
    root.translate(0, 0.18, 0)
    root.rotateZ(0.5)
    root.rotateY(a)
    root.translate(Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15)
    parts.push(tintGeometry(root, () => cDark))
    root.dispose()
  }

  // 3 branching limbs reaching into the canopy clusters
  const limbs: [number, number, number][] = [
    [0.52, 0.2, 0],
    [-0.48, 0.18, 2.2],
    [0.44, 0.16, 4.3],
  ]
  for (const [tilt, twist, yaw] of limbs) {
    const limb = new THREE.CylinderGeometry(0.085, 0.14, 1.1, 8)
    limb.translate(0, 0.5, 0)
    limb.rotateZ(tilt)
    limb.rotateX(twist)
    limb.rotateY(yaw)
    limb.translate(0, 1.55, 0)
    parts.push(tintGeometry(limb, () => cLight))
    limb.dispose()
  }

  const merged = mergeGeometries(parts, false)
  parts.forEach((p) => p.dispose())
  return merged
}

/**
 * Multi-lobed sculpted 3D foliage canopy (merged subdivided icosahedrons with
 * sunlit top shading and shaded underside depth).
 */
export function parkCanopyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const cShade = new THREE.Color('#278B3F')
  const cMid = new THREE.Color('#47C455')
  const cSun = new THREE.Color('#80E462')
  const tmp = new THREE.Color()

  const lobes: [number, number, number, number][] = [
    [0, 2.75, 0, 1.05],
    [-0.78, 2.38, 0.25, 0.78],
    [0.82, 2.42, 0.18, 0.76],
    [0.12, 2.35, -0.76, 0.74],
    [-0.18, 2.4, 0.72, 0.72],
    [-0.42, 3.12, -0.22, 0.68],
    [0.48, 3.05, 0.24, 0.64],
  ]

  for (const [lx, ly, lz, r] of lobes) {
    const puff = new THREE.IcosahedronGeometry(r, 2)
    puff.scale(1.06, 0.86, 1.06)
    puff.translate(lx, ly, lz)
    parts.push(
      tintGeometry(puff, (_x, y) => {
        const h = THREE.MathUtils.clamp((y - 1.7) / 2.1, 0, 1)
        return h < 0.5 ? tmp.copy(cShade).lerp(cMid, h * 2) : tmp.copy(cMid).lerp(cSun, (h - 0.5) * 2)
      }),
    )
    puff.dispose()
  }

  const merged = mergeGeometries(parts, false)
  parts.forEach((p) => p.dispose())
  return merged
}

/** Genuine pear/teardrop 3D latex balloon profile via LatheGeometry (normalized height -1..1). */
export function balloonGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -1.04),
    new THREE.Vector2(0.11, -1.03),
    new THREE.Vector2(0.06, -0.96),
    new THREE.Vector2(0.18, -0.84),
    new THREE.Vector2(0.45, -0.62),
    new THREE.Vector2(0.74, -0.28),
    new THREE.Vector2(0.88, 0.08),
    new THREE.Vector2(0.87, 0.42),
    new THREE.Vector2(0.72, 0.72),
    new THREE.Vector2(0.42, 0.93),
    new THREE.Vector2(0.0, 1.0),
  ]
  const geo = new THREE.LatheGeometry(pts, 24)
  geo.computeVertexNormals()
  return geo
}

/** 3-blade curved 3D grass clump for Flora InstancedMesh (1 draw call). */
export function grassClumpGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.ConeGeometry(0.28, 1.1, 4)
    blade.translate(0, 0.55, 0)
    blade.rotateZ(0.28)
    blade.rotateY((i / 3) * Math.PI * 2)
    blade.translate(Math.cos((i / 3) * Math.PI * 2) * 0.14, 0, Math.sin((i / 3) * Math.PI * 2) * 0.14)
    const g = blade.index ? blade.toNonIndexed() : blade
    g.deleteAttribute('uv')
    parts.push(g)
    if (g !== blade) blade.dispose()
  }
  const merged = mergeGeometries(parts, false)
  parts.forEach((p) => p.dispose())
  return merged
}

/** 5-petal cupped 3D daisy blossom for Flora InstancedMesh (1 draw call). */
export function flowerGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    const petal = new THREE.SphereGeometry(0.42, 8, 6)
    petal.scale(0.65, 0.24, 1.15)
    petal.rotateX(-0.18)
    petal.translate(0, 0.08, 0.58)
    petal.rotateY(a)
    const g = petal.index ? petal.toNonIndexed() : petal
    g.deleteAttribute('uv')
    parts.push(g)
    if (g !== petal) petal.dispose()
  }
  const merged = mergeGeometries(parts, false)
  parts.forEach((p) => p.dispose())
  return merged
}
